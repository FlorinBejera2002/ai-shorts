package publishing

import (
	"context"
	"database/sql"
	"errors"
	"log/slog"
	"net/url"
	"slices"
	"strings"
	"time"

	"github.com/lib/pq"
)

const (
	statsInterval = 20 * time.Second
	statsBatch    = 10
	statsLifetime = 90 * 24 * time.Hour
	// Instagram reports story figures only during the story's 24 hours.
	storyLifetime = 24 * time.Hour
)

// PostStats holds the figures a network reported. Nil means not reported.
type PostStats struct {
	Views    *int64 `json:"views,omitempty"`
	Reach    *int64 `json:"reach,omitempty"`
	Likes    *int64 `json:"likes,omitempty"`
	Comments *int64 `json:"comments,omitempty"`
	Shares   *int64 `json:"shares,omitempty"`
	Saves    *int64 `json:"saves,omitempty"`
}

func (s PostStats) empty() bool { return s == PostStats{} }

// remotePost identifies a published post on its network.
type remotePost struct {
	provider, id string
	// video is set for Facebook Reels, which have their own fields and metrics.
	video, story bool
}

// newRemotePost reads the stored reference, which for Facebook Reels still has
// the form page:video:caption.
func newRemotePost(provider, reference string, story bool) (remotePost, error) {
	post := remotePost{provider: provider, id: reference, story: story}
	if provider == "facebook" {
		if parts := strings.SplitN(reference, ":", 3); len(parts) > 1 {
			post.id = parts[1]
		}
		post.video = !strings.Contains(post.id, "_")
	}
	if !metaObjectID.MatchString(post.id) {
		return post, errors.New("invalid provider post ID")
	}
	return post, nil
}

type graphSummary struct {
	Summary *struct {
		Total int64 `json:"total_count"`
	}
}

func (s graphSummary) total() *int64 {
	if s.Summary == nil {
		return nil
	}
	return &s.Summary.Total
}

// Stats reads the figures the connection may see. Likes and comments come with
// publishing access; the rest needs the insights permission.
func (p *ProviderClient) Stats(ctx context.Context, post remotePost, scopes []string, c Credentials) (PostStats, error) {
	stats := PostStats{}
	var err error
	switch {
	case post.provider == "instagram" && !post.story:
		var media struct {
			Likes    *int64 `json:"like_count"`
			Comments *int64 `json:"comments_count"`
		}
		err = p.request(ctx, "GET", p.graph(post.provider, post.id)+"?fields=like_count,comments_count", c.AccessToken, nil, nil, &media)
		stats.Likes, stats.Comments = media.Likes, media.Comments
	case post.provider == "facebook":
		fields := []string{"reactions.limit(0).summary(total_count)", "shares"}
		if post.video {
			fields = []string{"likes.limit(0).summary(true)"}
		}
		if slices.Contains(scopes, scopeComments) {
			fields = append(fields, "comments.limit(0).summary(true)")
		}
		var object struct {
			Reactions, Likes, Comments graphSummary
			Shares                     *struct{ Count int64 }
		}
		err = p.request(ctx, "GET", p.graph(post.provider, post.id)+"?"+url.Values{"fields": {strings.Join(fields, ",")}}.Encode(), c.AccessToken, nil, nil, &object)
		stats.Likes, stats.Comments = object.Reactions.total(), object.Comments.total()
		if post.video {
			stats.Likes = object.Likes.total()
		}
		if object.Shares != nil {
			stats.Shares = &object.Shares.Count
		}
	}
	if !slices.Contains(scopes, scopeInsights) {
		return stats, err
	}
	insightsErr := p.insights(ctx, post, c, &stats)
	// One readable source is enough to update the figures.
	if stats.empty() {
		return stats, errors.Join(err, insightsErr)
	}
	return stats, nil
}

func (p *ProviderClient) insights(ctx context.Context, post remotePost, c Credentials, stats *PostStats) error {
	edge := "/insights"
	targets := map[string]**int64{"views": &stats.Views, "reach": &stats.Reach, "likes": &stats.Likes, "comments": &stats.Comments, "shares": &stats.Shares, "saved": &stats.Saves}
	switch {
	case post.story:
		targets = map[string]**int64{"views": &stats.Views, "reach": &stats.Reach, "replies": &stats.Comments, "shares": &stats.Shares}
	case post.video:
		edge = "/video_insights"
		targets = map[string]**int64{"fb_reels_total_plays": &stats.Views, "post_impressions_unique": &stats.Reach}
	case post.provider == "facebook":
		targets = map[string]**int64{"post_media_view": &stats.Views, "post_total_media_view_unique": &stats.Reach}
	}
	metrics := make([]string, 0, len(targets))
	for name := range targets {
		metrics = append(metrics, name)
	}
	slices.Sort(metrics)
	var response struct {
		Data []struct {
			Name   string
			Values []struct{ Value any }
		}
	}
	endpoint := p.graph(post.provider, post.id) + edge + "?" + url.Values{"metric": {strings.Join(metrics, ",")}}.Encode()
	if err := p.request(ctx, "GET", endpoint, c.AccessToken, nil, nil, &response); err != nil {
		return err
	}
	for _, metric := range response.Data {
		target, known := targets[metric.Name]
		if !known || len(metric.Values) == 0 {
			continue
		}
		if value, ok := metric.Values[0].Value.(float64); ok {
			count := int64(value)
			*target = &count
		}
	}
	return nil
}

// nextStatsSync spaces the reads out as a post ages. Nil ends them.
func nextStatsSync(published, now time.Time, story bool) *time.Time {
	age := now.Sub(published)
	wait := 24 * time.Hour
	switch {
	case story && age >= storyLifetime, age >= statsLifetime:
		return nil
	case story:
		// The last read happens just before the figures disappear.
		wait = min(time.Hour, max(storyLifetime-10*time.Minute-age, 10*time.Minute))
	case age < 2*24*time.Hour:
		wait = 3 * time.Hour
	case age < 14*24*time.Hour:
		wait = 12 * time.Hour
	}
	next := now.Add(wait)
	return &next
}

// startStats refreshes figures apart from publishing, so a slow network never
// delays a scheduled post.
func (h *Handler) startStats(ctx context.Context) func() {
	done := make(chan struct{})
	go func() {
		defer close(done)
		if !h.cfg.Enabled {
			return
		}
		ticker := time.NewTicker(statsInterval)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				if err := h.syncStats(ctx); err != nil && ctx.Err() == nil {
					slog.Error("post statistics refresh failed", "error", err)
				}
			}
		}
	}()
	return func() { <-done }
}

type statsJob struct {
	postID, reference string
	story             bool
	published         time.Time
	account           Account
}

func (h *Handler) syncStats(ctx context.Context) error {
	rows, err := h.db.QueryContext(ctx, `SELECT p.id,p.remote_id,COALESCE(p.options->>'format','')='story',p.updated_at,a.id,a.user_id,a.provider,a.remote_id,a.scopes
		FROM social_posts p JOIN social_accounts a ON a.id=p.account_id AND a.user_id=p.user_id
		LEFT JOIN social_post_stats s ON s.post_id=p.id
		WHERE p.status='published' AND p.provider IN ('instagram','facebook') AND p.remote_id<>''
		AND a.status='connected' AND COALESCE(a.token_expires_at>now(),true)
		AND ((s.post_id IS NULL AND p.updated_at<now()-interval '10 minutes' AND p.updated_at>now()-interval '90 days') OR s.next_sync_at<=now())
		AND NOT (p.provider='facebook' AND COALESCE(p.options->>'format','')='story')
		ORDER BY s.next_sync_at NULLS FIRST,p.updated_at DESC LIMIT $1`, statsBatch)
	if err != nil {
		return err
	}
	jobs := []statsJob{}
	for rows.Next() {
		var job statsJob
		if err = rows.Scan(&job.postID, &job.reference, &job.story, &job.published, &job.account.ID, &job.account.UserID, &job.account.Provider, &job.account.RemoteID, &job.account.Scopes); err != nil {
			rows.Close()
			return err
		}
		jobs = append(jobs, job)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return err
	}
	for _, job := range jobs {
		if err = h.syncPostStats(ctx, job); err != nil {
			return err
		}
	}
	return nil
}

// syncPostStats claims the post before reading it, so two servers never read
// the same one. Figures the network no longer reports keep their last value.
func (h *Handler) syncPostStats(ctx context.Context, job statsJob) error {
	next := nextStatsSync(job.published, time.Now(), job.story)
	claim, err := h.db.ExecContext(ctx, `INSERT INTO social_post_stats(post_id,user_id,next_sync_at) VALUES($1,$2,$3)
		ON CONFLICT(post_id) DO UPDATE SET next_sync_at=excluded.next_sync_at WHERE social_post_stats.next_sync_at<=now()`, job.postID, job.account.UserID, next)
	var violation *pq.Error
	if errors.As(err, &violation) && violation.Code == "23503" {
		return nil // The post was deleted meanwhile.
	}
	if err != nil {
		return err
	}
	if claimed, _ := claim.RowsAffected(); claimed == 0 {
		return nil
	}
	post, err := newRemotePost(job.account.Provider, job.reference, job.story)
	if err != nil {
		return nil
	}
	readCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	credentials, err := h.liveCredentials(readCtx, job.account)
	if errors.Is(err, sql.ErrNoRows) {
		return nil
	}
	var stats PostStats
	if err == nil {
		stats, err = h.client.Stats(readCtx, post, job.account.Scopes, credentials)
	}
	if err != nil {
		slog.Warn("post statistics unavailable", "provider", job.account.Provider, "post_id", job.postID)
	}
	if stats.empty() {
		return nil
	}
	_, err = h.db.ExecContext(ctx, `UPDATE social_post_stats SET views=COALESCE($2,views),reach=COALESCE($3,reach),likes=COALESCE($4,likes),comments=COALESCE($5,comments),shares=COALESCE($6,shares),saves=COALESCE($7,saves),synced_at=now() WHERE post_id=$1`,
		job.postID, stats.Views, stats.Reach, stats.Likes, stats.Comments, stats.Shares, stats.Saves)
	return err
}
