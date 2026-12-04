package publishing

import (
	"cmp"
	"context"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"sync"
	"time"
	_ "time/tzdata" // Keeps time zones available in minimal images.

	"sneepcut/backend-go/internal/data"
	"sneepcut/backend-go/internal/identity"
)

const (
	historyMaxAge   = 180 * 24 * time.Hour
	historyCacheTTL = 6 * time.Hour
	// historyRetryTTL keeps a failing account from being read on every visit.
	historyRetryTTL  = 10 * time.Minute
	historyCacheSize = 1000
	minHistoryPosts  = 10
	recommendedTimes = 3
)

// historyPost is an earlier post with its likes, comments and shares combined.
type historyPost struct {
	at     time.Time
	result float64
}

type historyCache struct {
	mu      sync.Mutex
	entries map[string]historyEntry
}
type historyEntry struct {
	posts   []historyPost
	expires time.Time
}

func newHistoryCache() *historyCache { return &historyCache{entries: map[string]historyEntry{}} }

func (c *historyCache) get(id string, now time.Time) ([]historyPost, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	entry, found := c.entries[id]
	return entry.posts, found && entry.expires.After(now)
}

func (c *historyCache) put(id string, posts []historyPost, expires time.Time) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if len(c.entries) >= historyCacheSize {
		clear(c.entries)
	}
	c.entries[id] = historyEntry{posts, expires}
}

// History reads the account's recent posts, including those made outside Sneep
// Cut. It uses only the permissions publishing already has.
func (p *ProviderClient) History(ctx context.Context, provider, account string, c Credentials) ([]historyPost, error) {
	edge, fields := "/media", "timestamp,like_count,comments_count"
	if provider == "facebook" {
		edge, fields = "/published_posts", "created_time,shares,reactions.limit(0).summary(total_count)"
	}
	var response struct {
		Data []struct {
			Timestamp string
			Created   string `json:"created_time"`
			Likes     int64  `json:"like_count"`
			Comments  int64  `json:"comments_count"`
			Shares    struct{ Count int64 }
			Reactions graphSummary
		}
	}
	endpoint := p.graph(provider, url.PathEscape(account)+edge) + "?" + url.Values{"fields": {fields}, "limit": {"60"}}.Encode()
	if err := p.request(ctx, "GET", endpoint, c.AccessToken, nil, nil, &response); err != nil {
		return nil, err
	}
	posts := []historyPost{}
	for _, item := range response.Data {
		at, ok := metaTime(item.Timestamp + item.Created)
		if !ok {
			continue
		}
		// A comment or a share takes more interest than a like.
		engagement := item.Likes + 2*item.Comments + 2*item.Shares.Count
		if reactions := item.Reactions.total(); reactions != nil {
			engagement += *reactions
		}
		posts = append(posts, historyPost{at, float64(engagement)})
	}
	return posts, nil
}

// relativeResults keeps settled posts and compares each with the account's
// average, so large and small accounts weigh the same. One viral post counts at
// most four times the average.
func relativeResults(posts []historyPost, now time.Time) []historyPost {
	kept := []historyPost{}
	total := 0.0
	for _, post := range posts {
		if age := now.Sub(post.at); age > 24*time.Hour && age < historyMaxAge {
			kept = append(kept, post)
			total += post.result
		}
	}
	for i := range kept {
		kept[i].result = min(4, (kept[i].result+1)/(total/float64(len(kept))+1))
	}
	return kept
}

// tally collects results for one hour or weekday. Few posts pull the average
// towards 1, the ordinary result.
type tally struct{ score, weight float64 }

func (t *tally) add(result, weight float64) {
	t.score += result * weight
	t.weight += weight
}
func (t tally) average(prior float64) float64 { return (t.score + prior) / (t.weight + prior) }

// recommendTimes picks moments in the following week, best first. Hours and
// weekdays are scored separately because an account rarely has enough posts for
// every combination.
func recommendTimes(posts []historyPost, now time.Time, location *time.Location) []time.Time {
	if len(posts) < minHistoryPosts {
		return nil
	}
	var hours [24]tally
	var published [24]int
	var days [7]tally
	for _, post := range posts {
		local := post.at.In(location)
		hour := local.Hour()
		published[hour]++
		hours[hour].add(post.result, 1)
		hours[(hour+1)%24].add(post.result, .5)
		hours[(hour+23)%24].add(post.result, .5)
		days[local.Weekday()].add(post.result, 1)
	}
	// Compare only hours the account has really used; one hour proves nothing.
	used := []int{}
	for hour, count := range published {
		if count >= 2 {
			used = append(used, hour)
		}
	}
	if len(used) < 2 {
		return nil
	}
	best := slices.MaxFunc(used, func(a, b int) int { return cmp.Compare(hours[a].average(3), hours[b].average(3)) })
	times := []time.Time{}
	today := now.In(location)
	for day := range 8 {
		at := time.Date(today.Year(), today.Month(), today.Day()+day, best, 0, 0, 0, location)
		if at.After(now.Add(30*time.Minute)) && at.Before(now.Add(7*24*time.Hour)) {
			times = append(times, at)
		}
	}
	slices.SortStableFunc(times, func(a, b time.Time) int {
		return cmp.Compare(days[b.Weekday()].average(4), days[a.Weekday()].average(4))
	})
	return times[:min(recommendedTimes, len(times))]
}

func (h *Handler) accountHistory(ctx context.Context, a Account) []historyPost {
	now := time.Now()
	if posts, found := h.history.get(a.ID, now); found {
		return posts
	}
	var posts []historyPost
	expires := now.Add(historyRetryTTL)
	if credentials, err := h.liveCredentials(ctx, a); err == nil {
		if posts, err = h.client.History(ctx, a.Provider, a.RemoteID, credentials); err == nil {
			expires = now.Add(historyCacheTTL)
		}
	}
	// A visitor who left must not hide the suggestion from the next visit.
	if ctx.Err() == nil {
		h.history.put(a.ID, posts, expires)
	}
	return posts
}

func (h *Handler) bestTimes(w http.ResponseWriter, r *http.Request) {
	location, err := time.LoadLocation(r.URL.Query().Get("timeZone"))
	ids := strings.Split(r.URL.Query().Get("accountIds"), ",")
	if err != nil || len(ids) > 10 || slices.ContainsFunc(ids, func(id string) bool { return !data.ValidUUID(id) }) {
		fail(w, 400, "Invalid request.")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
	defer cancel()
	now := time.Now()
	history := []historyPost{}
	for _, id := range ids {
		account, err := h.account(ctx, identity.Current(r).User.ID, id)
		if err != nil || (account.Provider != "instagram" && account.Provider != "facebook") || !h.configured(account.Provider) {
			continue
		}
		history = append(history, relativeResults(h.accountHistory(ctx, account), now)...)
	}
	times := []map[string]string{}
	for _, at := range recommendTimes(history, now, location) {
		times = append(times, map[string]string{"date": at.Format("2006-01-02"), "time": at.Format("15:04")})
	}
	respond(w, 200, map[string]any{"times": times})
}
