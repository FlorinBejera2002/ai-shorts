package calendar

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
)

type storyScheduleMedia struct{ provider, reference string }

func (m *storyScheduleMedia) KeyFromReference(value string) (string, error) { return value, nil }
func (m *storyScheduleMedia) SignedURL(context.Context, string) (string, error) {
	return "https://media.example/video.mp4", nil
}
func (m *storyScheduleMedia) ValidateStoryVideo(_ context.Context, provider, reference string) error {
	m.provider, m.reference = provider, reference
	return errors.New("Story videos must be between 3 and 60 seconds")
}

func TestScheduleChecksStoryVideoForSelectedFormatOnly(t *testing.T) {
	user := "123e4567-e89b-42d3-a456-426614174000"
	account := "123e4567-e89b-42d3-a456-426614174001"
	reference := "publishing/" + user + "/video.mp4"
	for _, provider := range []string{"instagram", "facebook"} {
		t.Run(provider, func(t *testing.T) {
			db, mock, err := sqlmock.New()
			if err != nil {
				t.Fatal(err)
			}
			defer db.Close()
			mock.ExpectBegin()
			mock.ExpectQuery("SELECT access_role,email_activation_required").WithArgs(user).WillReturnRows(sqlmock.NewRows([]string{"role", "activation"}).AddRow("member", false))
			mock.ExpectQuery("SELECT EXISTS.*account_deletion_requests").WithArgs(user).WillReturnRows(sqlmock.NewRows([]string{"deleting"}).AddRow(false))
			mock.ExpectQuery("SELECT id,provider FROM social_accounts").WithArgs(user, sqlmock.AnyArg()).WillReturnRows(sqlmock.NewRows([]string{"id", "provider"}).AddRow(account, provider))
			mock.ExpectRollback()
			storage := &storyScheduleMedia{}
			input := map[string]any{
				"title": "Story", "platforms": []any{provider}, "accountIds": []any{account}, "status": "scheduled", "scheduledAt": time.Now().Add(time.Hour).UTC().Format(time.RFC3339),
				"media":  []any{map[string]any{"type": "video", "reference": reference, "name": "video.mp4"}},
				provider: map[string]any{"format": "story"},
			}
			_, err = NewRepository(db, storage).Mutate(context.Background(), user, "", input, true)
			var invalid *ValidationError
			if !errors.As(err, &invalid) || len(invalid.Issues) != 1 || invalid.Issues[0].Field != "media" {
				t.Fatalf("unexpected result: %v", err)
			}
			if storage.provider != provider || storage.reference != reference {
				t.Fatalf("wrong story inspection: %+v", storage)
			}
		})
	}
}
