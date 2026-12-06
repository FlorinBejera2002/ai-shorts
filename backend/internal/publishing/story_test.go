package publishing

import (
	"context"
	"fmt"
	"net/http"
	"strings"
	"testing"

	"sneepcut/backend-go/internal/media"
)

func TestInstagramStorySendsOnlyStoryFields(t *testing.T) {
	for _, item := range []PublishMedia{
		{Type: "image", URL: "https://media.example/photo.jpg", AltText: "ignored", UserTags: []InstagramUserTag{{Username: "feed", X: .1, Y: .2}}, Crop: &media.InstagramCrop{AspectRatio: "4:5", X: .5, Y: .5, Zoom: 1}},
		{Type: "video", URL: "https://media.example/clip.mp4"},
	} {
		t.Run(item.Type, func(t *testing.T) {
			calls := 0
			client := mockProvider(t, func(w http.ResponseWriter, r *http.Request) {
				_ = r.ParseForm()
				calls++
				urlField := map[string]string{"image": "image_url", "video": "video_url"}[item.Type]
				if r.URL.Path != "/v23.0/123/media" || len(r.Form) != 3 || r.Form.Get("media_type") != "STORIES" || r.Form.Get(urlField) != item.URL || r.Form.Get("user_tags") != `[{"username":"alice"},{"username":"bob.b"}]` {
					t.Errorf("unexpected story container: %s %v", r.URL.Path, r.Form)
				}
				fmt.Fprint(w, `{"id":"456"}`)
			})
			job, status, err := client.PublishMedia(context.Background(), "instagram", "123", Credentials{}, []PublishMedia{item}, "Not sent", TikTokOptions{}, InstagramOptions{Format: StoryFormat, Mentions: []string{"alice", "bob.b"}})
			if err != nil || job != "123:456" || status != "processing" || calls != 1 {
				t.Fatalf("story container: %s %s %v calls%d", job, status, err, calls)
			}
		})
	}
}

func TestFacebookPhotoStoryPublishesUnpublishedPhoto(t *testing.T) {
	paths := []string{}
	client := mockProvider(t, func(w http.ResponseWriter, r *http.Request) {
		_ = r.ParseForm()
		paths = append(paths, r.URL.Path)
		switch r.URL.Path {
		case "/v23.0/123/photos":
			if r.Form.Get("published") != "false" || r.Form.Get("url") != "https://media.example/photo.jpg" {
				t.Errorf("photo upload: %v", r.Form)
			}
			fmt.Fprint(w, `{"id":"77"}`)
		case "/v23.0/123/photo_stories":
			if r.Form.Get("photo_id") != "77" {
				t.Errorf("photo story: %v", r.Form)
			}
			fmt.Fprint(w, `{"success":true,"post_id":"88"}`)
		}
	})
	id, status, err := client.PublishMedia(context.Background(), "facebook", "123", Credentials{}, []PublishMedia{{Type: "image", URL: "https://media.example/photo.jpg"}}, "Not sent", TikTokOptions{}, InstagramOptions{}, FacebookOptions{Format: StoryFormat})
	if err != nil || id != "88" || status != "published" || len(paths) != 2 {
		t.Fatalf("photo story: %s %s %v %v", id, status, err, paths)
	}
}

func TestFacebookPhotoStoryFailureStates(t *testing.T) {
	for _, sample := range []struct{ failing, status string }{{"/photos", "failed"}, {"/photo_stories", "unknown"}} {
		client := mockProvider(t, func(w http.ResponseWriter, r *http.Request) {
			if strings.HasSuffix(r.URL.Path, sample.failing) {
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			fmt.Fprint(w, `{"id":"77"}`)
		})
		_, status, err := client.PublishMedia(context.Background(), "facebook", "123", Credentials{}, []PublishMedia{{Type: "image", URL: "https://media.example/photo.jpg"}}, "", TikTokOptions{}, InstagramOptions{}, FacebookOptions{Format: StoryFormat})
		if err == nil || status != sample.status {
			t.Fatalf("%s failure reported %s %v", sample.failing, status, err)
		}
	}
}

func TestFacebookVideoStoryLifecycle(t *testing.T) {
	finished := false
	client := mockProvider(t, func(w http.ResponseWriter, r *http.Request) {
		_ = r.ParseForm()
		switch r.URL.Path {
		case "/v23.0/123/video_stories":
			if r.Form.Get("upload_phase") == "start" {
				fmt.Fprint(w, `{"video_id":"456","upload_url":"https://rupload.facebook.com/video-upload/v23.0/456"}`)
				return
			}
			if len(r.Form) != 3 || r.Form.Get("upload_phase") != "finish" || r.Form.Get("video_id") != "456" || r.Form.Get("is_ai_generated") != "true" {
				t.Errorf("story finish: %v", r.Form)
			}
			finished = true
			fmt.Fprint(w, `{"success":true,"post_id":"999"}`)
		case "/video-upload/v23.0/456":
			fmt.Fprint(w, `{"success":true}`)
		case "/v23.0/456":
			if finished {
				fmt.Fprint(w, `{"status":{"publishing_phase":{"status":"complete"}}}`)
			} else {
				fmt.Fprint(w, `{"status":{"uploading_phase":{"status":"complete"}}}`)
			}
		default:
			t.Errorf("unexpected request %s", r.URL.Path)
		}
	})
	ctx := context.Background()
	options := FacebookOptions{Format: StoryFormat, IsAIGenerated: true}
	job, status, err := client.PublishMedia(ctx, "facebook", "123", Credentials{}, []PublishMedia{{Type: "video", URL: "https://media.example/clip.mp4"}}, "story", TikTokOptions{}, InstagramOptions{}, options)
	if err != nil || status != "processing" {
		t.Fatal(status, err)
	}
	if status, _, err = client.Poll(ctx, "facebook", job, Credentials{}); err != nil || status != "ready" {
		t.Fatal(status, err)
	}
	if id, link, err := client.Finalize(ctx, "facebook", job, Credentials{}, options); err != nil || id != "456" || link != "" {
		t.Fatal(id, link, err)
	}
	if status, link, err := client.Poll(ctx, "facebook", job, Credentials{}); err != nil || status != "published" || link != "" {
		t.Fatal(status, link, err)
	}
}

func TestStorySettingsRejectFeedFeatures(t *testing.T) {
	photo, video := PublishMedia{Type: "image"}, PublishMedia{Type: "video"}
	for _, sample := range []struct {
		items   []PublishMedia
		options InstagramOptions
	}{
		{[]PublishMedia{photo, photo}, InstagramOptions{Format: StoryFormat}},
		{nil, InstagramOptions{Format: StoryFormat}},
		{[]PublishMedia{photo}, InstagramOptions{Format: "carousel"}},
		{[]PublishMedia{photo}, InstagramOptions{Mentions: []string{"alice"}}},
		{[]PublishMedia{photo}, InstagramOptions{Format: StoryFormat, Mentions: []string{"alice", "Alice"}}},
		{[]PublishMedia{photo}, InstagramOptions{Format: StoryFormat, Mentions: []string{"@alice"}}},
		{[]PublishMedia{photo}, InstagramOptions{Format: StoryFormat, LocationID: "123"}},
		{[]PublishMedia{video}, InstagramOptions{Format: StoryFormat, AudioName: "Song"}},
	} {
		if err := ValidateInstagramMedia(sample.items, sample.options); err == nil {
			t.Errorf("accepted Instagram story %+v", sample)
		}
	}
	for _, sample := range []struct {
		items   []PublishMedia
		options FacebookOptions
	}{
		{[]PublishMedia{photo, photo}, FacebookOptions{Format: StoryFormat}},
		{[]PublishMedia{photo}, FacebookOptions{Format: "reel"}},
		{[]PublishMedia{photo}, FacebookOptions{Format: StoryFormat, IsAIGenerated: true}},
		{[]PublishMedia{video}, FacebookOptions{Format: StoryFormat, PlaceID: "123"}},
		{[]PublishMedia{video}, FacebookOptions{Format: StoryFormat, ReelTitle: "Title"}},
	} {
		if err := ValidateFacebookSettings(sample.items, sample.options); err == nil {
			t.Errorf("accepted Facebook story %+v", sample)
		}
	}
}

type storyPhotoStorage struct{ crops []*media.InstagramCrop }

func (s *storyPhotoStorage) KeyFromReference(value string) (string, error) { return value, nil }
func (s *storyPhotoStorage) SignedURL(context.Context, string) (string, error) {
	return "https://media.example/photo.jpg", nil
}
func (s *storyPhotoStorage) PrepareInstagramImage(_ context.Context, reference string, crop *media.InstagramCrop) (string, error) {
	s.crops = append(s.crops, crop)
	return reference, nil
}
func (s *storyPhotoStorage) ValidateInstagramFeedImage(context.Context, string) error {
	return fmt.Errorf("a 9:16 photo is outside the feed ratios")
}

func TestInstagramStoryUsesTheWholeVerticalPhoto(t *testing.T) {
	storage := &storyPhotoStorage{}
	attachments := []MediaAttachment{{Type: "image", Reference: "publishing/user/photo.jpg", Name: "photo", Crop: &media.InstagramCrop{AspectRatio: "1:1", X: .5, Y: .5, Zoom: 1}}}
	if err := PrepareInstagramAttachments(context.Background(), storage, "user", attachments, InstagramOptions{Format: StoryFormat}); err != nil {
		t.Fatal(err)
	}
	if len(storage.crops) != 1 || storage.crops[0] != nil {
		t.Fatalf("story photo was cropped: %+v", storage.crops)
	}
	attachments[0].Crop = nil
	if err := PrepareInstagramAttachments(context.Background(), storage, "user", attachments, InstagramOptions{}); err == nil {
		t.Fatal("feed photos must keep the ratio check")
	}
}
