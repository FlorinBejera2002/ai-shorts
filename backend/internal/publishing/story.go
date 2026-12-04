package publishing

import (
	"context"
	"encoding/json"
	"errors"
	"net/url"
	"strings"
)

// StoryFormat publishes to Instagram or Facebook Stories instead of the feed.
const StoryFormat = "story"

// maxStoryMentions matches Instagram's limit for tagged accounts on one item.
const maxStoryMentions = 20

// facebookStoryJob marks the third part of a Facebook job reference. Captions
// are query-escaped there, so they can never contain the trailing colon.
const facebookStoryJob = "story:"

type storyVideoValidator interface {
	ValidateStoryVideo(ctx context.Context, provider, reference string) error
}

func validateFormat(format string) error {
	if format != "" && format != StoryFormat {
		return errors.New("Choose a post or a story")
	}
	return nil
}

func validateStoryItems(items []PublishMedia) error {
	if len(items) != 1 {
		return errors.New("A story uses exactly one photo or video")
	}
	if items[0].Type != "image" && items[0].Type != "video" {
		return errors.New("Choose a photo or a video for the story")
	}
	return nil
}

func validateStoryMentions(mentions []string) error {
	if len(mentions) > maxStoryMentions {
		return errors.New("Choose up to 20 Instagram story mentions")
	}
	seen := map[string]bool{}
	for _, username := range mentions {
		if !instagramUsername.MatchString(username) || seen[strings.ToLower(username)] {
			return errors.New("Choose unique Instagram usernames without @ for story mentions")
		}
		seen[strings.ToLower(username)] = true
	}
	return nil
}

// StoryAttachments drops feed-only photo settings: a story uses the whole photo.
func StoryAttachments(attachments []MediaAttachment) []MediaAttachment {
	result := make([]MediaAttachment, len(attachments))
	for i, item := range attachments {
		result[i] = MediaAttachment{Type: item.Type, Reference: item.Reference, Name: item.Name}
	}
	return result
}

// ValidateStoryVideo checks the stored video against the story limits. Storage
// fakes without inspection support leave the final decision to the platform.
func ValidateStoryVideo(ctx context.Context, storage Media, provider, reference string) error {
	if validator, ok := storage.(storyVideoValidator); ok {
		return validator.ValidateStoryVideo(ctx, provider, reference)
	}
	return nil
}

func instagramStoryFields(item PublishMedia, options InstagramOptions) url.Values {
	form := url.Values{"media_type": {"STORIES"}}
	if item.Type == "image" {
		form.Set("image_url", item.URL)
	} else {
		form.Set("video_url", item.URL)
	}
	if len(options.Mentions) > 0 {
		tags := make([]map[string]string, len(options.Mentions))
		for i, username := range options.Mentions {
			tags[i] = map[string]string{"username": username}
		}
		encoded, _ := json.Marshal(tags)
		form.Set("user_tags", string(encoded))
	}
	return form
}

// publishFacebookPhotoStory uploads an unpublished Page photo, then publishes it
// as a story. Only the second request can make anything public.
func (p *ProviderClient) publishFacebookPhotoStory(ctx context.Context, account string, c Credentials, photoURL string) (string, string, error) {
	var photo struct{ ID string }
	form := url.Values{"url": {photoURL}, "published": {"false"}}
	if err := p.request(ctx, "POST", p.graph("facebook", url.PathEscape(account)+"/photos"), c.AccessToken, form, nil, &photo); err != nil || photo.ID == "" {
		return "", "failed", errors.New("Facebook could not load the story photo. Nothing was published")
	}
	var story struct {
		Success bool
		PostID  string `json:"post_id"`
	}
	if err := p.request(ctx, "POST", p.graph("facebook", url.PathEscape(account)+"/photo_stories"), c.AccessToken, url.Values{"photo_id": {photo.ID}}, nil, &story); err != nil {
		return "", "unknown", err
	}
	if !story.Success {
		return "", "unknown", errors.New("Facebook did not confirm the story")
	}
	return story.PostID, "published", nil
}

func (p *ProviderClient) finishFacebookVideoStory(ctx context.Context, account, videoID string, c Credentials, options FacebookOptions) (string, string, error) {
	form := url.Values{"upload_phase": {"finish"}, "video_id": {videoID}}
	if options.IsAIGenerated {
		form.Set("is_ai_generated", "true")
	}
	var r struct{ Success bool }
	if err := p.request(ctx, "POST", p.graph("facebook", url.PathEscape(account)+"/video_stories"), c.AccessToken, form, nil, &r); err != nil {
		return "", "", err
	}
	if !r.Success {
		return "", "", errors.New("Facebook did not confirm the story")
	}
	return videoID, "", nil
}
