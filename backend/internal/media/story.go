package media

import (
	"context"
	"database/sql"
	"errors"
	"math"
	"net/http"
	"strconv"

	"sneepcut/backend-go/internal/identity"
)

const (
	minStoryVideoSeconds        = 3
	maxStoryVideoSeconds        = 60
	maxInstagramStoryVideoBytes = 100 * 1024 * 1024
)

// ValidateStoryVideo applies Meta's story limits to the stored file, so an
// unsuitable video is refused when scheduling instead of failing on publication.
func (s *Service) ValidateStoryVideo(ctx context.Context, provider, reference string) error {
	metadata, err := s.probePublishingMedia(ctx, reference)
	if err != nil {
		return err
	}
	duration, err := strconv.ParseFloat(metadata.Format.Duration, 64)
	if err != nil && len(metadata.Streams) > 0 {
		duration, err = strconv.ParseFloat(metadata.Streams[0].Duration, 64)
	}
	if err != nil || math.IsNaN(duration) || math.IsInf(duration, 0) {
		return failure(400, "Video duration could not be determined from the uploaded file")
	}
	// Encoders commonly add a few milliseconds to a 60-second export.
	if duration < minStoryVideoSeconds || duration >= maxStoryVideoSeconds+0.5 {
		return failure(400, "Story videos must be between 3 and 60 seconds")
	}
	if provider != "instagram" {
		return nil
	}
	key, err := s.KeyFromReference(reference)
	if err != nil {
		return err
	}
	size, err := s.Storage.Size(ctx, key)
	if err != nil {
		return err
	}
	if size > maxInstagramStoryVideoBytes {
		return failure(400, "Instagram story videos must be at most 100 MB")
	}
	return nil
}

// StoryMediaURL returns the file the browser hands to the phone's share menu.
// It is served from the application origin because storage does not allow
// cross-origin reads. Photos use the JPEG copy prepared for Instagram.
func (s *Service) StoryMediaURL(ctx context.Context, userID, clipID, reference string) (string, error) {
	if clipID != "" {
		if !uuidPattern.MatchString(clipID) {
			return "", failure(404, "Clip was not found")
		}
		err := s.db.QueryRowContext(ctx, `SELECT COALESCE(NULLIF(file_storage_key,''),NULLIF(file_path,''),file_url,'') FROM clips WHERE id=$1 AND user_id=$2`, clipID, userID).Scan(&reference)
		if errors.Is(err, sql.ErrNoRows) {
			return "", failure(404, "Clip was not found")
		}
		if err != nil {
			return "", err
		}
		return s.deliveryURL(reference)
	}
	key, kind, err := s.ResolveOwnedPublishingMedia(ctx, userID, reference)
	if err != nil {
		return "", err
	}
	if kind == "image" {
		if key, err = s.InstagramPublishingKey(ctx, key); err != nil {
			return "", err
		}
	}
	return s.deliveryURL(key)
}

func (h *Handler) storyMedia(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	address, err := h.service.StoryMediaURL(r.Context(), identity.Current(r).User.ID, query.Get("clip"), query.Get("reference"))
	if err != nil {
		mediaError(w, err)
		return
	}
	writeMedia(w, http.StatusOK, map[string]string{"url": address})
}
