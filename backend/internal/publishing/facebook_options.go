package publishing

import (
	"errors"
	"net/url"
	"regexp"
	"strings"
	"unicode/utf8"
)

type FacebookOptions struct {
	// Format is empty for a feed post or Reel and "story" for a story.
	Format        string `json:"format,omitempty"`
	PlaceID       string `json:"placeId,omitempty"`
	ReelTitle     string `json:"reelTitle,omitempty"`
	IsAIGenerated bool   `json:"isAiGenerated,omitempty"`
}

var facebookPlaceID = regexp.MustCompile(`^[0-9]{1,64}$`)

func ValidateFacebookOptions(options FacebookOptions) error {
	if err := validateFormat(options.Format); err != nil {
		return err
	}
	if options.PlaceID != "" && !facebookPlaceID.MatchString(options.PlaceID) {
		return errors.New("Facebook location must be a numeric Place ID")
	}
	// This is an application limit, not a claimed Meta API character limit.
	if utf8.RuneCountInString(options.ReelTitle) > 255 || strings.IndexFunc(options.ReelTitle, func(r rune) bool { return r < 32 || r == 127 }) >= 0 {
		return errors.New("Facebook Reel title must be at most 255 characters")
	}
	return nil
}

func ValidateFacebookSettings(items []PublishMedia, options FacebookOptions) error {
	if err := ValidateFacebookOptions(options); err != nil {
		return err
	}
	if options.Format == StoryFormat {
		if err := validateStoryItems(items); err != nil {
			return err
		}
		if options.PlaceID != "" || options.ReelTitle != "" {
			return errors.New("Facebook stories do not support a location or title")
		}
		if options.IsAIGenerated && items[0].Type != "video" {
			return errors.New("The Facebook AI disclosure is available only for video stories")
		}
		return nil
	}
	if err := ValidateFacebookMedia(items); err != nil {
		return err
	}
	reel := len(items) == 1 && items[0].Type == "video"
	if !reel && (options.ReelTitle != "" || options.IsAIGenerated) {
		return errors.New("Facebook title and AI disclosure are available only for a single Reel")
	}
	return nil
}

func facebookReelFields(form url.Values, options FacebookOptions) {
	if options.PlaceID != "" {
		form.Set("place", options.PlaceID)
	}
	if options.ReelTitle != "" {
		form.Set("title", options.ReelTitle)
	}
	if options.IsAIGenerated {
		form.Set("is_ai_generated", "true")
	}
}
