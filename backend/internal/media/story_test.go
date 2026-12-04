package media

import (
	"bytes"
	"context"
	"encoding/json"
	"image"
	"image/jpeg"
	"strings"
	"testing"
)

func TestStoryVideoLimits(t *testing.T) {
	for _, tc := range []struct {
		name, provider, duration string
		size                     int64
		valid                    bool
	}{
		{"shortest", "instagram", "3", 1024, true},
		{"encoder rounding", "instagram", "60.04", 1024, true},
		{"too short", "instagram", "2.9", 1024, false},
		{"too long", "facebook", "61", 1024, false},
		{"unknown duration", "facebook", "N/A", 1024, false},
		{"large for Instagram", "instagram", "30", maxInstagramStoryVideoBytes + 1, false},
		{"large for Facebook", "facebook", "30", maxInstagramStoryVideoBytes + 1, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s, _, storage, _ := uploadService(t)
			payload, _ := json.Marshal(map[string]any{"streams": []any{map[string]any{"codec_name": "h264"}}, "format": map[string]string{"duration": tc.duration}})
			stubPublishingProbe(t, s, string(payload))
			key := "publishing/" + testUserID + "/video.mp4"
			storage.data = map[string][]byte{key: {1}}
			storage.sizes = map[string]int64{key: tc.size}
			err := s.ValidateStoryVideo(context.Background(), tc.provider, key)
			if (err == nil) != tc.valid {
				t.Fatalf("err=%v", err)
			}
		})
	}
}

func TestStoryMediaURLRequiresOwnership(t *testing.T) {
	s, _, storage, _ := uploadService(t)
	s.cfg.AppURL, s.cfg.SigningSecret = "https://app.example", "signing-secret"
	owned := "publishing/" + testUserID + "/photo.png"
	foreign := "publishing/11111111-1111-4111-8111-111111111111/photo.png"
	var photo bytes.Buffer
	if err := jpeg.Encode(&photo, image.NewRGBA(image.Rect(0, 0, 9, 16)), nil); err != nil {
		t.Fatal(err)
	}
	storage.data = map[string][]byte{owned: {1}, instagramImageKey(owned): photo.Bytes(), foreign: {1}, instagramImageKey(foreign): photo.Bytes()}
	address, err := s.StoryMediaURL(context.Background(), testUserID, "", owned)
	if err != nil || !strings.HasPrefix(address, "https://app.example/media/publish/"+instagramImageKey(owned)+"?") {
		t.Fatalf("owned story file: %s %v", address, err)
	}
	if _, err := s.StoryMediaURL(context.Background(), testUserID, "", foreign); err == nil {
		t.Fatal("signed a file owned by another account")
	}
	if _, err := s.StoryMediaURL(context.Background(), testUserID, "not-a-clip", ""); err == nil {
		t.Fatal("accepted an invalid clip")
	}
}
