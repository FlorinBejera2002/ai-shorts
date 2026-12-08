package worker

import (
	"context"
	"io"
	"log/slog"
	"testing"
	"time"

	"sneepcut/backend-go/internal/jobs"
	"sneepcut/backend-go/internal/media"
	"sneepcut/backend-go/internal/processing"
	"sneepcut/backend-go/internal/testdb"
)

type concurrentClipPipeline struct {
	Pipeline
	started chan string
	finish  chan struct{}
}

func (p concurrentClipPipeline) Process(ctx context.Context, input processing.Input, report processing.Progress) (processing.Result, error) {
	report("rendering", 60, "Rendering synthetic clip")
	p.started <- input.UserID
	select {
	case <-ctx.Done():
		return processing.Result{}, ctx.Err()
	case <-p.finish:
		return processing.Result{Clips: []processing.Clip{{
			Title: "Fixture", StorageKey: "clips/" + input.Namespace + "/output.mp4",
			Duration: 5, End: 5, Resolution: "1080x1920",
		}}}, nil
	}
}

func TestPostgresMultipleOwnersGenerateClipsConcurrently(t *testing.T) {
	db := testdb.Open(t)
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	owners := []string{token(), token(), token(), token()}
	options := jobs.DefaultOptions()
	options.NumClips = 1
	for _, owner := range owners {
		if _, err := db.ExecContext(ctx, `INSERT INTO users(id,email,provider,credits,plan) VALUES($1,$2,'credentials',100,'free')`, owner, owner+"@example.invalid"); err != nil {
			t.Fatal(err)
		}
		source := "uploads/" + owner + "/fixture.mp4"
		_, err := jobs.NewRepository(db).Create(ctx, owner, []jobs.Prepared{{
			Input: jobs.CreateInput{Options: options, SourceType: "upload", SourceStorageKey: &source}, WorkerSource: source,
		}})
		if err != nil {
			t.Fatal(err)
		}
	}
	pipeline := concurrentClipPipeline{started: make(chan string, len(owners)), finish: make(chan struct{})}
	storage, err := media.NewLocalStorage(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	w := Worker{Repo: NewRepository(db), Pipeline: pipeline, Storage: storage, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), CanStart: func(active int) bool { return active < len(owners) }}
	done := make(chan error, 1)
	go func() { done <- w.Run(ctx) }()
	defer func() {
		cancel()
		if err := <-done; err != nil {
			t.Error(err)
		}
	}()
	started := map[string]bool{}
	for range owners {
		select {
		case owner := <-pipeline.started:
			started[owner] = true
		case <-ctx.Done():
			t.Fatal("all jobs never reached rendering at the same time")
		}
	}
	for _, owner := range owners {
		if !started[owner] {
			t.Errorf("job was not started for %s", owner)
		}
	}
	close(pipeline.finish)
	tick := time.NewTicker(20 * time.Millisecond)
	defer tick.Stop()
	for _, owner := range owners {
		for {
			var status string
			var clips int
			err := db.QueryRowContext(ctx, `SELECT j.status,(SELECT count(*) FROM clips c WHERE c.job_id=j.id) FROM jobs j WHERE j.user_id=$1`, owner).Scan(&status, &clips)
			if err != nil || status == "failed" {
				t.Fatalf("job status %s: %v", status, err)
			}
			if status == "completed" {
				if clips != 1 {
					t.Errorf("expected one persisted clip for %s, got %d", owner, clips)
				}
				break
			}
			select {
			case <-ctx.Done():
				t.Fatal("job did not complete")
			case <-tick.C:
			}
		}
	}
}
