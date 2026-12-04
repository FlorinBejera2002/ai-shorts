package calendar

import (
	"context"
	"database/sql"

	"sneepcut/backend-go/internal/publishing"
)

// storyVideoReference returns the video a story will publish, either the library
// clip or the single uploaded video. It is empty when the story uses a photo.
func storyVideoReference(ctx context.Context, tx *sql.Tx, userID string, clipID any, attachments []publishing.MediaAttachment) (string, error) {
	if clipID != nil {
		var reference string
		err := tx.QueryRowContext(ctx, `SELECT COALESCE(NULLIF(file_storage_key,''),NULLIF(file_path,''),file_url,'') FROM clips WHERE id=$1 AND user_id=$2`, clipID, userID).Scan(&reference)
		return reference, err
	}
	if len(attachments) == 1 && attachments[0].Type == "video" {
		return attachments[0].Reference, nil
	}
	return "", nil
}
