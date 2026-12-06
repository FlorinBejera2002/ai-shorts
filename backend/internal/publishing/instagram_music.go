package publishing

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"sneepcut/backend-go/internal/identity"
)

// The audio library exists only behind Facebook Login, so Reels with music are
// created, polled and published through graph.facebook.com.
const (
	instagramMusicHost = "facebook"
	// instagramMusicJob marks the third part of an Instagram job reference.
	instagramMusicJob = "music"
	maxMusicQuery     = 100
	// Meta's long-lived user tokens last 60 days when no expiry is reported.
	musicTokenLifetime = 60 * 24 * time.Hour
)

var instagramAudioID = regexp.MustCompile(`^[0-9]{1,64}$`)

// InstagramMusic is the chosen track. Title and artist are kept for display.
type InstagramMusic struct {
	ID          string `json:"id"`
	Title       string `json:"title"`
	Artist      string `json:"artist,omitempty"`
	Volume      int    `json:"volume"`
	VideoVolume int    `json:"videoVolume"`
}

// MusicTrack is one search result. PreviewURL is empty when Meta offers no sample.
type MusicTrack struct {
	ID         string `json:"id"`
	Title      string `json:"title"`
	Artist     string `json:"artist"`
	DurationMs int64  `json:"durationMs"`
	CoverURL   string `json:"coverUrl,omitempty"`
	PreviewURL string `json:"previewUrl,omitempty"`
}

func (m InstagramMusic) validate() error {
	if !instagramAudioID.MatchString(m.ID) || utf8.RuneCountInString(m.Title) > 300 || utf8.RuneCountInString(m.Artist) > 300 {
		return errors.New("Choose a track from the Instagram library")
	}
	if m.Volume < 1 || m.Volume > 100 || m.VideoVolume < 1 || m.VideoVolume > 100 {
		return errors.New("Instagram music and video volume must be between 1 and 100")
	}
	return nil
}

func instagramMusicFields(form url.Values, music InstagramMusic) {
	encoded, _ := json.Marshal(map[string]any{"audio_id": music.ID, "audio_volume": music.Volume, "video_volume": music.VideoVolume})
	form.Set("audio_configuration", string(encoded))
}

// instagramJobHost picks the API that owns an Instagram job.
func instagramJobHost(parts []string) string {
	if len(parts) == 3 && parts[2] == instagramMusicJob {
		return instagramMusicHost
	}
	return "instagram"
}

// SearchMusic returns matching tracks, or the trending ones without a query.
func (p *ProviderClient) SearchMusic(ctx context.Context, account, query string, c Credentials) ([]MusicTrack, error) {
	q := url.Values{"audio_type": {"music"}, "user_id": {account}}
	if query != "" {
		q.Set("search_query", query)
	}
	var response struct {
		Audio []struct {
			ID       string `json:"audio_id"`
			Title    string `json:"title"`
			Artist   string `json:"display_artist"`
			Duration int64  `json:"duration_in_ms"`
			Cover    string `json:"cover_artwork_thumbnail_uri"`
			Download string `json:"download_url"`
		} `json:"audio"`
	}
	if err := p.request(ctx, "GET", p.graph(instagramMusicHost, "ig_audio")+"?"+q.Encode(), c.AccessToken, nil, nil, &response); err != nil {
		return nil, err
	}
	tracks := make([]MusicTrack, 0, len(response.Audio))
	for _, item := range response.Audio {
		if instagramAudioID.MatchString(item.ID) {
			tracks = append(tracks, MusicTrack{ID: item.ID, Title: item.Title, Artist: item.Artist, DurationMs: item.Duration, CoverURL: item.Cover, PreviewURL: item.Download})
		}
	}
	return tracks, nil
}

// musicAccounts signs in with Facebook and returns the Instagram accounts linked
// to the user's Pages together with the token that covers them.
func (p *ProviderClient) musicAccounts(ctx context.Context, code string) ([]string, Credentials, error) {
	token, err := p.exchangeToken(ctx, "facebook", code, "")
	if err != nil {
		return nil, Credentials{}, err
	}
	credentials := token.credentials()
	var pages struct {
		Data []struct {
			Instagram struct{ ID string } `json:"instagram_business_account"`
		}
	}
	endpoint := p.graph("facebook", "me/accounts") + "?" + url.Values{"fields": {"instagram_business_account{id}"}, "limit": {"100"}}.Encode()
	if err = p.request(ctx, "GET", endpoint, credentials.AccessToken, nil, nil, &pages); err != nil {
		return nil, credentials, err
	}
	accounts := []string{}
	for _, page := range pages.Data {
		if page.Instagram.ID != "" {
			accounts = append(accounts, page.Instagram.ID)
		}
	}
	return accounts, credentials, nil
}

func musicOwner(a Account) string { return a.UserID + ":instagram-music:" + a.RemoteID }

// connectMusic stores the library token on every connected Instagram account
// the Facebook user manages. It returns an error code for the return address.
func (h *Handler) connectMusic(ctx context.Context, tx *sql.Tx, user, code string) string {
	remote, credentials, err := h.client.musicAccounts(ctx, code)
	if err != nil {
		return "authorization_failed"
	}
	expires := credentials.ExpiresAt
	if expires.IsZero() {
		expires = time.Now().Add(musicTokenLifetime)
	}
	matched := false
	for _, id := range remote {
		sealed, err := seal(h.vault, credentials, musicOwner(Account{UserID: user, RemoteID: id}))
		if err != nil {
			return "unavailable"
		}
		result, err := tx.ExecContext(ctx, `UPDATE social_accounts SET music_credentials=$3,music_expires_at=$4,updated_at=now() WHERE user_id=$1 AND provider='instagram' AND remote_id=$2 AND status='connected'`, user, id, sealed, expires)
		if err != nil {
			return "unavailable"
		}
		count, _ := result.RowsAffected()
		matched = matched || count > 0
	}
	if !matched {
		return "music_account_missing"
	}
	return ""
}

type rowQuerier interface {
	QueryRowContext(context.Context, string, ...any) *sql.Row
}

func (h *Handler) musicCredentials(ctx context.Context, db rowQuerier, a Account) (Credentials, error) {
	var credentials Credentials
	var sealed string
	err := db.QueryRowContext(ctx, `SELECT music_credentials FROM social_accounts WHERE id=$1 AND user_id=$2 AND status='connected' AND music_credentials<>'' AND music_expires_at>now()`, a.ID, a.UserID).Scan(&sealed)
	if err != nil {
		return credentials, err
	}
	if h.vault == nil {
		return credentials, errInvalid
	}
	return credentials, unseal(h.vault, sealed, musicOwner(a), &credentials)
}

func (h *Handler) searchMusic(w http.ResponseWriter, r *http.Request) {
	query := strings.TrimSpace(r.URL.Query().Get("q"))
	if utf8.RuneCountInString(query) > maxMusicQuery {
		fail(w, 400, "Use a shorter search.")
		return
	}
	account, err := h.account(r.Context(), identity.Current(r).User.ID, param(r, "id"))
	if err != nil || account.Provider != "instagram" {
		fail(w, 404, "Account not found.")
		return
	}
	credentials, err := h.musicCredentials(r.Context(), h.db, account)
	if err != nil {
		fail(w, 409, "Connect Instagram music first.")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
	defer cancel()
	tracks, err := h.client.SearchMusic(ctx, account.RemoteID, query, credentials)
	if err != nil {
		fail(w, 502, "Instagram music is unavailable. Try again.")
		return
	}
	respond(w, 200, map[string]any{"tracks": tracks})
}
