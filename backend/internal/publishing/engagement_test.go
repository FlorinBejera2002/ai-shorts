package publishing

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"testing"
	"time"
)

func TestMetaScopesRequestOnlyApprovedPermissionsByDefault(t *testing.T) {
	client := mockProvider(t, nil)
	for _, sample := range []struct{ provider, purpose, want string }{
		{"instagram", "", "instagram_business_basic,instagram_business_content_publish"},
		{"facebook", "", "pages_show_list,pages_read_engagement,pages_manage_posts"},
		{"instagram", purposeEngagement, "instagram_business_basic,instagram_business_content_publish,instagram_business_manage_insights,instagram_business_manage_comments"},
		{"facebook", purposeEngagement, "pages_show_list,pages_read_engagement,pages_manage_posts,read_insights,pages_read_user_content,pages_manage_engagement"},
		{"facebook", purposeMusic, "pages_show_list,pages_read_engagement,instagram_basic,instagram_content_publish"},
	} {
		target, err := client.Authorize(sample.provider, "state", "", sample.purpose)
		if err != nil {
			t.Fatal(err)
		}
		parsed, _ := url.Parse(target)
		if got := parsed.Query().Get("scope"); got != sample.want {
			t.Errorf("%s %q asks for %s", sample.provider, sample.purpose, got)
		}
	}
}

func TestEngagementIsLimitedToTestersUntilApproval(t *testing.T) {
	config := Config{MetaEngagementTesters: []string{"reviewer@example.invalid"}}
	for _, sample := range []struct {
		role, email string
		want        bool
	}{{"admin", "a@example.invalid", true}, {"member", "Reviewer@example.invalid", true}, {"member", "a@example.invalid", false}, {"member", "", false}} {
		if got := config.engagementAvailable(sample.role, sample.email); got != sample.want {
			t.Errorf("engagementAvailable(%q, %q) = %v", sample.role, sample.email, got)
		}
	}
	if !(Config{MetaEngagementApproved: true}).engagementAvailable("member", "a@example.invalid") {
		t.Error("approval must open the features to everyone")
	}
}

func TestExchangeRecordsOnlyGrantedFeatures(t *testing.T) {
	permissions := `["instagram_business_basic","instagram_business_manage_insights"]`
	client := mockProvider(t, func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == "POST" && strings.HasSuffix(r.URL.Path, "/oauth/access_token"):
			fmt.Fprintf(w, `{"access_token":"short","permissions":%s}`, permissions)
		case strings.HasSuffix(r.URL.Path, "/me/permissions"):
			fmt.Fprint(w, `{"data":[{"permission":"read_insights","status":"declined"},{"permission":"pages_read_user_content","status":"granted"},{"permission":"pages_manage_engagement","status":"granted"}]}`)
		case strings.HasSuffix(r.URL.Path, "/me/accounts"):
			fmt.Fprint(w, `{"data":[{"id":"7","name":"Page","access_token":"page","tasks":["MANAGE"]}]}`)
		case strings.HasSuffix(r.URL.Path, "/me"):
			fmt.Fprint(w, `{"id":"1","user_id":"2","username":"ana","profile_picture_url":"https://img"}`)
		default:
			fmt.Fprint(w, `{"access_token":"long","expires_in":100}`)
		}
	})
	for _, sample := range []struct {
		provider, permissions string
		want                  []string
	}{
		{"instagram", permissions, []string{scopeInsights}},
		{"instagram", `"instagram_business_basic,instagram_business_manage_comments"`, []string{scopeComments}},
		{"instagram", `null`, []string{}},
		{"facebook", `null`, []string{scopeComments}},
	} {
		permissions = sample.permissions
		accounts, err := client.Exchange(context.Background(), sample.provider, "code", "")
		if err != nil || len(accounts) != 1 || !slices.Equal(accounts[0].EngagementScopes, sample.want) {
			t.Errorf("%s %s: %v %+v", sample.provider, sample.permissions, err, accounts)
		}
	}
}

func value(number *int64) int64 {
	if number == nil {
		return -1
	}
	return *number
}

func TestStatsCombineBasicFieldsWithInsights(t *testing.T) {
	client := mockProvider(t, func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/v23.0/10":
			fmt.Fprint(w, `{"like_count":5,"comments_count":0}`)
		case "/v23.0/10/insights":
			if r.URL.Query().Get("metric") != "comments,likes,reach,saved,shares,views" {
				t.Errorf("metrics: %s", r.URL.Query().Get("metric"))
			}
			fmt.Fprint(w, `{"data":[{"name":"views","values":[{"value":120}]},{"name":"saved","values":[{"value":3}]},{"name":"reach","values":[]}]}`)
		case "/v23.0/11/insights":
			if r.URL.Query().Get("metric") != "reach,replies,shares,views" {
				t.Errorf("story metrics: %s", r.URL.Query().Get("metric"))
			}
			fmt.Fprint(w, `{"data":[{"name":"replies","values":[{"value":2}]}]}`)
		case "/v23.0/7_8":
			if strings.Contains(r.URL.Query().Get("fields"), "comments") {
				t.Error("comments need their own permission")
			}
			fmt.Fprint(w, `{"reactions":{"summary":{"total_count":9}},"shares":{"count":4}}`)
		case "/v23.0/55":
			fmt.Fprint(w, `{"likes":{"summary":{"total_count":6}},"comments":{"summary":{"total_count":1}}}`)
		case "/v23.0/55/video_insights":
			w.WriteHeader(http.StatusBadRequest)
			fmt.Fprint(w, `{"error":{"code":100}}`)
		default:
			t.Errorf("unexpected request: %s", r.URL.Path)
		}
	})
	read := func(provider, reference string, story bool, scopes ...string) PostStats {
		post, err := newRemotePost(provider, reference, story)
		if err != nil {
			t.Fatal(err)
		}
		stats, err := client.Stats(context.Background(), post, scopes, Credentials{})
		if err != nil {
			t.Fatal(err)
		}
		return stats
	}
	basic := read("instagram", "10", false)
	if value(basic.Likes) != 5 || value(basic.Comments) != 0 || basic.Views != nil {
		t.Errorf("basic: %+v", basic)
	}
	full := read("instagram", "10", false, scopeInsights)
	if value(full.Views) != 120 || value(full.Saves) != 3 || value(full.Likes) != 5 || full.Reach != nil {
		t.Errorf("full: %+v", full)
	}
	if story := read("instagram", "11", true, scopeInsights); value(story.Comments) != 2 || story.Views != nil {
		t.Errorf("story: %+v", story)
	}
	if post := read("facebook", "7_8", false); value(post.Likes) != 9 || value(post.Shares) != 4 {
		t.Errorf("Facebook post: %+v", post)
	}
	// Unavailable insights keep the figures that could be read.
	if reel := read("facebook", "7:55:caption%3A+1", false, scopeInsights, scopeComments); value(reel.Likes) != 6 || value(reel.Comments) != 1 {
		t.Errorf("Facebook Reel: %+v", reel)
	}
	if _, err := newRemotePost("instagram", "../me", false); err == nil {
		t.Error("accepted an invalid reference")
	}
}

func TestNextStatsSyncSlowsDownAndEnds(t *testing.T) {
	now := time.Now()
	for _, sample := range []struct {
		age, want time.Duration
		story     bool
	}{
		{time.Hour, 3 * time.Hour, false},
		{3 * 24 * time.Hour, 12 * time.Hour, false},
		{30 * 24 * time.Hour, 24 * time.Hour, false},
		{91 * 24 * time.Hour, 0, false},
		{time.Hour, time.Hour, true},
		{23*time.Hour + 10*time.Minute, 40 * time.Minute, true},
		{25 * time.Hour, 0, true},
	} {
		next := nextStatsSync(now.Add(-sample.age), now, sample.story)
		if next == nil != (sample.want == 0) || next != nil && next.Sub(now) != sample.want {
			t.Errorf("age %s story %t: %v", sample.age, sample.story, next)
		}
	}
}

func TestRecommendTimesPrefersStrongHoursAndDays(t *testing.T) {
	bucharest, err := time.LoadLocation("Europe/Bucharest")
	if err != nil {
		t.Fatal(err)
	}
	now := time.Date(2026, 12, 4, 12, 0, 0, 0, time.UTC) // Friday
	posts := []historyPost{}
	for week := 1; week <= 6; week++ {
		thursday := time.Date(2026, 12, 3-7*week, 19, 0, 0, 0, bucharest)
		posts = append(posts, historyPost{thursday, 200}, historyPost{thursday.AddDate(0, 0, 2).Add(-10 * time.Hour), 20})
	}
	times := recommendTimes(relativeResults(posts, now), now, bucharest)
	if len(times) != recommendedTimes || times[0].Format("2006-01-02 15:04") != "2026-12-10 19:00" {
		t.Fatalf("times: %v", times)
	}
	if got := recommendTimes(posts[:4], now, bucharest); got != nil {
		t.Errorf("suggested from too few posts: %v", got)
	}
	oneHour := []historyPost{}
	for day := 2; day < 20; day++ {
		oneHour = append(oneHour, historyPost{time.Date(2026, 12, 4-day, 3, 0, 0, 0, time.UTC), 1})
	}
	// Posting always at the same hour still tells nothing about a better one.
	if got := recommendTimes(oneHour, now, time.UTC); got != nil {
		t.Errorf("single hour: %v", got)
	}
}

func TestCommentsAreReadAndManagedPerNetwork(t *testing.T) {
	requests := []string{}
	client := mockProvider(t, func(w http.ResponseWriter, r *http.Request) {
		_ = r.ParseForm()
		requests = append(requests, r.Method+" "+r.URL.Path+" "+r.PostForm.Encode())
		switch r.URL.Path {
		case "/v23.0/2/media":
			fmt.Fprint(w, `{"data":[{"id":"1","caption":"Empty"},{"id":"3","caption":"Reel","permalink":"https://ig/p","timestamp":"2026-12-01T10:00:00+0000","media_type":"VIDEO","media_url":"https://video","comments":{"data":[
				{"id":"30","text":"Old","username":"mia","timestamp":"2026-12-01T11:00:00+0000"},
				{"id":"31","text":"New","username":"leo","timestamp":"2026-12-02T11:00:00+0000","hidden":true,"replies":{"data":[{"id":"32","text":"Thanks","username":"Ana","timestamp":"2026-12-02T12:00:00+0000"}]}}]}}]}`)
		case "/v23.0/55":
			fmt.Fprint(w, `{"id":"55","description":"Page reel","permalink_url":"/reel/55/","comments":{"data":[{"id":"55_1","message":"Hi","from":{"id":"7","name":"Page"},"created_time":"2026-12-01T10:00:00+0000"}]}}`)
		default:
			fmt.Fprint(w, `{"id":"90","success":true}`)
		}
	})
	ctx := context.Background()
	threads, err := client.RecentComments(ctx, Account{ID: "a", Provider: "instagram", RemoteID: "2", Username: "ana"}, Credentials{})
	if err != nil || len(threads) != 1 {
		t.Fatalf("threads: %v %+v", err, threads)
	}
	latest := threads[0].Comments[0]
	if latest.ID != "31" || !latest.Hidden || latest.Own || len(latest.Replies) != 1 || !latest.Replies[0].Own || threads[0].ImageURL != "" {
		t.Errorf("thread: %+v", threads[0])
	}
	post, _ := newRemotePost("facebook", "7:55:x", false)
	thread, err := client.PostComments(ctx, Account{Provider: "facebook", RemoteID: "7"}, post, Credentials{})
	if err != nil || thread.URL != "https://www.facebook.com/reel/55/" || len(thread.Comments) != 1 || !thread.Comments[0].Own {
		t.Errorf("Facebook thread: %v %+v", err, thread)
	}
	requests = nil
	for _, provider := range []string{"instagram", "facebook"} {
		if id, err := client.ReplyToComment(ctx, provider, "31", "Hello", Credentials{}); err != nil || id != "90" {
			t.Errorf("reply: %s %v", id, err)
		}
		if err := client.HideComment(ctx, provider, "31", true, Credentials{}); err != nil {
			t.Error(err)
		}
		if err := client.DeleteComment(ctx, provider, "31", Credentials{}); err != nil {
			t.Error(err)
		}
	}
	want := []string{
		"POST /v23.0/31/replies message=Hello", "POST /v23.0/31 hide=true", "DELETE /v23.0/31 ",
		"POST /v23.0/31/comments message=Hello", "POST /v23.0/31 is_hidden=true", "DELETE /v23.0/31 ",
	}
	if !slices.Equal(requests, want) {
		t.Errorf("requests: %q", requests)
	}
}

func TestInstagramMusicPublishesThroughFacebookLogin(t *testing.T) {
	hosts := []string{}
	client := mockProvider(t, func(w http.ResponseWriter, r *http.Request) {
		_ = r.ParseForm()
		hosts = append(hosts, r.Header.Get("X-Test-Host")+r.URL.Path)
		switch r.URL.Path {
		case "/v23.0/ig_audio":
			if r.URL.Query().Get("search_query") != "summer" || r.URL.Query().Get("user_id") != "2" {
				t.Errorf("search: %s", r.URL.RawQuery)
			}
			fmt.Fprint(w, `{"audio":[{"audio_id":"900","title":"Song","display_artist":"Band","duration_in_ms":1000,"cover_artwork_thumbnail_uri":null},{"audio_id":"bad id"}]}`)
		case "/v23.0/2/media":
			var audio map[string]any
			if json.Unmarshal([]byte(r.Form.Get("audio_configuration")), &audio) != nil || audio["audio_id"] != "900" || audio["audio_volume"] != 80.0 || audio["video_volume"] != 20.0 {
				t.Errorf("audio: %s", r.Form.Get("audio_configuration"))
			}
			fmt.Fprint(w, `{"id":"44"}`)
		case "/v23.0/44":
			fmt.Fprint(w, `{"status_code":"FINISHED"}`)
		default:
			fmt.Fprint(w, `{"id":"45","permalink":"https://ig/reel"}`)
		}
	})
	client.httpClient.Transport = hostRecorder{client.httpClient.Transport}
	ctx := context.Background()
	tracks, err := client.SearchMusic(ctx, "2", "summer", Credentials{})
	if err != nil || len(tracks) != 1 || tracks[0].Artist != "Band" {
		t.Fatalf("tracks: %v %+v", err, tracks)
	}
	options := InstagramOptions{Music: &InstagramMusic{ID: "900", Title: "Song", Volume: 80, VideoVolume: 20}}
	job, status, err := client.PublishMedia(ctx, "instagram", "2", Credentials{}, []PublishMedia{{Type: "video", URL: "https://media.example/v.mp4"}}, "Caption", TikTokOptions{}, options)
	if err != nil || job != "2:44:music" || status != "processing" {
		t.Fatalf("job: %s %s %v", job, status, err)
	}
	if status, _, err = client.Poll(ctx, "instagram", job, Credentials{}); err != nil || status != "ready" {
		t.Fatalf("poll: %s %v", status, err)
	}
	if id, link, err := client.Finalize(ctx, "instagram", job, Credentials{}); err != nil || id != "45" || link != "https://ig/reel" {
		t.Fatalf("finalize: %s %s %v", id, link, err)
	}
	for _, request := range hosts {
		if !strings.HasPrefix(request, "graph.facebook.com/") {
			t.Errorf("wrong API: %s", request)
		}
	}
}

// hostRecorder keeps the requested host visible after the test server redirect.
type hostRecorder struct{ next http.RoundTripper }

func (h hostRecorder) RoundTrip(r *http.Request) (*http.Response, error) {
	copied := r.Clone(r.Context())
	copied.Header.Set("X-Test-Host", r.URL.Host)
	return h.next.RoundTrip(copied)
}

func TestInstagramMusicIsLimitedToReels(t *testing.T) {
	music := &InstagramMusic{ID: "900", Title: "Song", Volume: 100, VideoVolume: 100}
	video := []PublishMedia{{Type: "video", URL: "https://media.example/v.mp4"}}
	image := []PublishMedia{{Type: "image", URL: "https://media.example/p.jpg"}}
	if err := ValidateInstagramMedia(video, InstagramOptions{Music: music}); err != nil {
		t.Error(err)
	}
	for name, sample := range map[string]struct {
		media   []PublishMedia
		options InstagramOptions
	}{
		"photo":      {image, InstagramOptions{Music: music}},
		"story":      {video, InstagramOptions{Format: StoryFormat, Music: music}},
		"audio name": {video, InstagramOptions{Music: music, AudioName: "Mine"}},
		"volume":     {video, InstagramOptions{Music: &InstagramMusic{ID: "900", Volume: 0, VideoVolume: 50}}},
		"track":      {video, InstagramOptions{Music: &InstagramMusic{ID: "x/y", Volume: 50, VideoVolume: 50}}},
	} {
		if ValidateInstagramMedia(sample.media, sample.options) == nil {
			t.Errorf("accepted %s", name)
		}
	}
}
