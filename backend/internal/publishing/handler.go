// Package publishing owns social authorization and durable, user-confirmed posts.
package publishing

import (
	"context"
	"crypto/cipher"
	"database/sql"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/julienschmidt/httprouter"
	"github.com/lib/pq"
	"sneepcut/backend-go/internal/identity"
	"sneepcut/backend-go/internal/locale"
)

type Media interface {
	SignedURL(context.Context, string) (string, error)
	KeyFromReference(string) (string, error)
}
type Config struct {
	ProviderConfig
	EncryptionKey string
	Enabled       bool
	// MetaEngagementApproved asks every user for statistics and comments. Until
	// Meta approves those permissions only administrators and the listed test
	// accounts (by email) can grant them.
	MetaEngagementApproved bool
	MetaEngagementTesters  []string
}
type Handler struct {
	db     *sql.DB
	auth   *identity.Handler
	media  Media
	cfg    Config
	vault  cipher.AEAD
	client *ProviderClient
	// history caches how earlier posts performed, for the recommended times.
	history *historyCache
}

func New(db *sql.DB, auth *identity.Handler, media Media, cfg Config) (*Handler, error) {
	h := &Handler{db: db, auth: auth, media: media, cfg: cfg, client: NewProviderClient(cfg.ProviderConfig), history: newHistoryCache()}
	if cfg.EncryptionKey != "" {
		var e error
		h.vault, e = newCipher(cfg.EncryptionKey)
		if e != nil {
			return nil, e
		}
	}
	return h, nil
}
func (h *Handler) configured(provider string) bool {
	return h.cfg.Enabled && h.vault != nil && publicHTTPS(h.cfg.AppURL) && h.client.Configured(provider)
}
func (h *Handler) Register(r *httprouter.Router) {
	r.Handler("GET", "/api/publishing", h.auth.Require(h.overview))
	r.Handler("POST", "/api/publishing/connect/:provider", h.auth.RequireMember(h.auth.Limit(h.connect, "social:connect", 20, time.Hour)))
	r.HandlerFunc("GET", "/api/publishing/callback/:provider", h.callback)
	r.Handler("DELETE", "/api/publishing/accounts/:id", h.auth.RequireMember(h.disconnect))
	r.Handler("POST", "/api/publishing/projects", h.auth.RequireMember(h.auth.Limit(h.createProject, "publishing-projects", 60, time.Hour)))
	r.Handler("PATCH", "/api/publishing/projects/:id", h.auth.RequireMember(h.auth.Limit(h.renameProject, "publishing-projects", 60, time.Hour)))
	r.Handler("DELETE", "/api/publishing/projects/:id", h.auth.RequireMember(h.auth.Limit(h.deleteProject, "publishing-projects", 60, time.Hour)))
	r.Handler("PUT", "/api/publishing/projects/:id/accounts/:accountId", h.auth.RequireMember(h.auth.Limit(h.chooseAccount, "publishing-projects", 60, time.Hour)))
	r.Handler("GET", "/api/publishing/accounts/:id/options", h.auth.RequireMember(h.options))
	r.Handler("GET", "/api/publishing/accounts/:id/music", h.auth.RequireMember(h.auth.Limit(h.searchMusic, "social:music", 300, time.Hour)))
	r.Handler("GET", "/api/publishing/best-times", h.auth.RequireMember(h.auth.Limit(h.bestTimes, "social:best-times", 120, time.Hour)))
	r.Handler("GET", "/api/publishing/comments", h.auth.RequireMember(h.auth.Limit(h.listComments, "social:comments", 240, time.Hour)))
	r.Handler("POST", "/api/publishing/accounts/:id/comments/:commentId/replies", h.auth.RequireMember(h.auth.Limit(h.replyToComment, "social:comment-actions", 120, time.Hour)))
	r.Handler("PATCH", "/api/publishing/accounts/:id/comments/:commentId", h.auth.RequireMember(h.auth.Limit(h.hideComment, "social:comment-actions", 120, time.Hour)))
	r.Handler("DELETE", "/api/publishing/accounts/:id/comments/:commentId", h.auth.RequireMember(h.auth.Limit(h.deleteComment, "social:comment-actions", 120, time.Hour)))
	r.Handler("POST", "/api/publishing/posts", h.auth.RequireMember(h.auth.Limit(h.createPosts, "social:posts", 50, time.Hour)))
}
func respond(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Cache-Control", "private, no-store")
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
func fail(w http.ResponseWriter, status int, s string) {
	respond(w, status, map[string]string{"error": s})
}
func decode(w http.ResponseWriter, r *http.Request, v any) bool {
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 20000))
	d.DisallowUnknownFields()
	if d.Decode(v) != nil || d.Decode(&struct{}{}) != io.EOF {
		fail(w, 400, "Invalid request.")
		return false
	}
	return true
}
func param(r *http.Request, key string) string {
	return httprouter.ParamsFromContext(r.Context()).ByName(key)
}

// SupportedProvider reports whether the product supports this publishing destination.
func SupportedProvider(p string) bool {
	return p == "instagram" || p == "facebook" || p == "tiktok" || p == "youtube"
}
func providerScopes(p string) []string {
	switch p {
	case "instagram":
		return []string{"profile", "publish_content"}
	case "facebook":
		return []string{"pages_read", "pages_publish"}
	case "tiktok":
		return []string{"profile", "video_publish"}
	case "youtube":
		return []string{"channel_read", "video_publish"}
	default:
		return []string{}
	}
}

func publishingReturnURL(appURL, uiLocale, key, value string) string {
	prefix := locale.PathPrefix(uiLocale)
	return strings.TrimRight(appURL, "/") + prefix + "/dashboard/publish?" + key + "=" + value
}

func (h *Handler) overview(w http.ResponseWriter, r *http.Request) {
	providers := []map[string]any{}
	providerNames := map[string]string{"instagram": "Instagram", "facebook": "Facebook", "tiktok": "TikTok", "youtube": "YouTube"}
	for _, p := range []string{"instagram", "facebook", "tiktok", "youtube"} {
		configured := h.configured(p)
		entry := map[string]any{"id": p, "name": providerNames[p], "configured": configured, "supportsPublishing": configured}
		if p == "youtube" {
			entry["youtubeAuditApproved"] = h.cfg.YouTubeAuditApproved
		}
		if !configured {
			entry["reason"] = "Developer setup and a public HTTPS address are required."
		}
		providers = append(providers, entry)
	}
	user := identity.Current(r).User
	accounts, clips, posts, e := h.list(r.Context(), user.ID)
	var projects []Project
	var access Access
	if e == nil {
		projects, access, e = h.projects(r.Context(), user.ID, user.Plan, user.AccessRole)
	}
	if e != nil {
		fail(w, 503, "Publishing is temporarily unavailable. Apply the latest database migration.")
		return
	}
	respond(w, 200, map[string]any{"providers": providers, "projects": projects, "access": access, "engagement": h.cfg.engagementAvailable(user.AccessRole, user.Email), "accounts": accounts, "clips": clips, "posts": posts})
}
func (h *Handler) connect(w http.ResponseWriter, r *http.Request) {
	p := param(r, "provider")
	if !SupportedProvider(p) {
		fail(w, 404, "Unknown provider.")
		return
	}
	if !h.configured(p) {
		fail(w, 503, "This provider requires developer setup.")
		return
	}
	var input struct {
		Locale         string `json:"locale"`
		ProjectID      string `json:"projectId"`
		YouTubeConsent bool   `json:"youtubeConsent"`
		// Purpose "instagram_music" adds the audio library to connected accounts.
		Purpose string `json:"purpose"`
	}
	if !decode(w, r, &input) {
		return
	}
	if p == "youtube" && !input.YouTubeConsent {
		fail(w, 400, "Accept the privacy policy and YouTube Terms before connecting.")
		return
	}
	if input.Purpose != "" && (input.Purpose != purposeMusic || p != "facebook") {
		fail(w, 400, "Invalid request.")
		return
	}
	input.Locale = locale.Normalize(input.Locale)
	state, browser, verifier := randomToken(), randomToken(), randomToken()
	user := identity.Current(r).User
	if e := h.usableProject(r.Context(), h.db, user.ID, input.ProjectID); e != nil {
		projectFailure(w, e)
		return
	}
	requested := input.Purpose
	if requested == "" && h.cfg.engagementAvailable(user.AccessRole, user.Email) {
		requested = purposeEngagement
	}
	target, e := h.client.Authorize(p, state, verifier, requested)
	if e != nil {
		fail(w, 503, "Provider unavailable.")
		return
	}
	_, e = h.db.ExecContext(r.Context(), `INSERT INTO social_oauth_states(state_hash,user_id,provider,browser_hash,verifier,locale,session_version,project_id,purpose,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,now()+interval '10 minutes')`, digest(state), user.ID, p, digest(browser), verifier, input.Locale, user.SessionVersion, input.ProjectID, input.Purpose)
	if e != nil {
		fail(w, 503, "Could not start connection.")
		return
	}
	http.SetCookie(w, &http.Cookie{Name: "social_oauth_" + p, Value: browser, Path: "/api/publishing/callback/" + p, HttpOnly: true, Secure: true, SameSite: http.SameSiteLaxMode, MaxAge: 600})
	respond(w, 200, map[string]string{"url": target})
}
func (h *Handler) callback(w http.ResponseWriter, r *http.Request) {
	p := param(r, "provider")
	uiLocale := locale.English
	redirect := func(key, value string) {
		http.Redirect(w, r, publishingReturnURL(h.cfg.AppURL, uiLocale, key, value), http.StatusSeeOther)
	}
	if !SupportedProvider(p) || !h.configured(p) {
		redirect("connectionError", "unavailable")
		return
	}
	cookie, e := r.Cookie("social_oauth_" + p)
	if e != nil || len(r.URL.Query().Get("state")) > 100 {
		redirect("connectionError", "invalid_state")
		return
	}
	http.SetCookie(w, &http.Cookie{Name: "social_oauth_" + p, Value: "", Path: "/api/publishing/callback/" + p, HttpOnly: true, Secure: true, SameSite: http.SameSiteLaxMode, MaxAge: -1})
	var user, verifier, project, purpose string
	var version int
	e = h.db.QueryRowContext(r.Context(), `DELETE FROM social_oauth_states WHERE state_hash=$1 AND provider=$2 AND browser_hash=$3 AND expires_at>now() RETURNING user_id,verifier,locale,session_version,COALESCE(project_id::text,''),purpose`, digest(r.URL.Query().Get("state")), p, digest(cookie.Value)).Scan(&user, &verifier, &uiLocale, &version, &project, &purpose)
	if e != nil {
		redirect("connectionError", "invalid_state")
		return
	}
	if r.URL.Query().Get("error") != "" || r.URL.Query().Get("code") == "" {
		redirect("connectionError", "denied")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 60*time.Second)
	defer cancel()
	tx, e := h.db.BeginTx(ctx, nil)
	if e != nil {
		redirect("connectionError", "unavailable")
		return
	}
	defer tx.Rollback()
	var active bool
	e = tx.QueryRowContext(ctx, `SELECT session_version=$2 AND NOT EXISTS(SELECT 1 FROM account_deletion_requests d WHERE d.user_id=u.id) FROM users u WHERE id=$1 FOR UPDATE`, user, version).Scan(&active)
	if e != nil || !active {
		redirect("connectionError", "session_expired")
		return
	}
	if purpose == purposeMusic {
		if code := h.connectMusic(ctx, tx, user, r.URL.Query().Get("code")); code != "" {
			redirect("connectionError", code)
			return
		}
		if tx.Commit() != nil {
			redirect("connectionError", "unavailable")
			return
		}
		redirect("connected", p)
		return
	}
	accounts, e := h.client.Exchange(ctx, p, r.URL.Query().Get("code"), verifier)
	if e != nil || len(accounts) == 0 {
		redirect("connectionError", "authorization_failed")
		return
	}
	if h.usableProject(ctx, tx, user, project) != nil {
		redirect("connectionError", "project_unavailable")
		return
	}
	connected := make([]string, 0, len(accounts))
	for _, a := range accounts {
		encrypted, err := seal(h.vault, a.Credentials, user+":"+p+":"+a.ID)
		if err != nil {
			redirect("connectionError", "unavailable")
			return
		}
		var expiresAt any
		if !a.Credentials.ExpiresAt.IsZero() {
			expiresAt = a.Credentials.ExpiresAt
		}
		_, e = tx.ExecContext(ctx, `INSERT INTO social_accounts(id,user_id,provider,remote_id,name,username,avatar_url,credentials,scopes,token_expires_at) VALUES(gen_random_uuid(),$1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(user_id,provider,remote_id) DO UPDATE SET name=excluded.name,username=excluded.username,avatar_url=excluded.avatar_url,credentials=excluded.credentials,scopes=excluded.scopes,token_expires_at=excluded.token_expires_at,status='connected',updated_at=now()`, user, p, a.ID, a.Name, a.Username, a.AvatarURL, encrypted, pq.Array(append(providerScopes(p), a.EngagementScopes...)), expiresAt)
		if e != nil {
			redirect("connectionError", "unavailable")
			return
		}
		if p == "youtube" {
			_, e = tx.ExecContext(ctx, `UPDATE social_accounts SET youtube_verified_at=now(),youtube_check_after=now()+interval '1 day',youtube_consent_at=now() WHERE user_id=$1 AND provider='youtube' AND remote_id=$2`, user, a.ID)
			if e != nil {
				redirect("connectionError", "unavailable")
				return
			}
		}
		connected = append(connected, a.ID)
	}
	// Refreshed credentials are kept even when the account belongs to another project.
	placeErr := placeConnectedAccount(ctx, tx, user, project, p, connected)
	if placeErr != nil && !errors.Is(placeErr, errAccountInOtherProject) {
		redirect("connectionError", "unavailable")
		return
	}
	if tx.Commit() != nil {
		redirect("connectionError", "unavailable")
		return
	}
	if placeErr != nil {
		redirect("connectionError", "account_in_other_project")
		return
	}
	redirect("connected", p)
}

// engagementAvailable reports whether connecting a Meta account may ask for
// statistics and comments.
func (c Config) engagementAvailable(role, email string) bool {
	return c.MetaEngagementApproved || role == "admin" || slices.ContainsFunc(c.MetaEngagementTesters, func(tester string) bool { return strings.EqualFold(tester, email) })
}
func (h *Handler) options(w http.ResponseWriter, r *http.Request) {
	options, status, err := h.creatorOptions(r.Context(), identity.Current(r).User.ID, param(r, "id"))
	if err != nil {
		fail(w, status, err.Error())
		return
	}
	respond(w, 200, options)
}

// creatorOptions is shared by the authenticated endpoint and the agent. It
// resolves ownership before touching OAuth credentials or the provider.
func (h *Handler) creatorOptions(ctx context.Context, user, id string) (CreatorOptions, int, error) {
	a, e := h.account(ctx, user, id)
	if e != nil {
		return CreatorOptions{}, 404, errors.New("Account not found.")
	}
	if a.Provider != "tiktok" {
		return CreatorOptions{}, 400, errors.New("Options are only available for TikTok.")
	}
	if !h.configured(a.Provider) {
		return CreatorOptions{}, 503, errors.New("Provider unavailable.")
	}
	creds, e := h.liveCredentials(ctx, a)
	if e != nil {
		return CreatorOptions{}, 409, errors.New("Reconnect this account.")
	}
	ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	options, e := h.client.Options(ctx, creds)
	if e != nil {
		status, message := tiktokOptionsFailure(e)
		return CreatorOptions{}, status, errors.New(message)
	}
	return options, 200, nil
}

func tiktokOptionsFailure(err error) (int, string) {
	if errors.Is(err, errTikTokCreatorTemporarilyUnavailable) {
		return http.StatusTooManyRequests, "TikTok is temporarily limiting creator checks. Try again later."
	}
	return http.StatusConflict, "Could not load TikTok settings. Reconnect and try again."
}
func (h *Handler) disconnect(w http.ResponseWriter, r *http.Request) {
	result, err := h.disconnectAccount(r.Context(), identity.Current(r).User.ID, param(r, "id"), nil)
	if errors.Is(err, sql.ErrNoRows) {
		fail(w, 404, "Account not found.")
		return
	}
	if err != nil {
		fail(w, 503, "Could not disconnect.")
		return
	}
	respond(w, 200, result)
}

var errInvalid = errors.New("invalid publishing request")
