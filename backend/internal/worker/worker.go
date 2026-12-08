package worker

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"strings"
	"time"

	"sneepcut/backend-go/internal/aicost"
	"sneepcut/backend-go/internal/audiocleanup"
	"sneepcut/backend-go/internal/media"
	"sneepcut/backend-go/internal/processing"
	"sneepcut/backend-go/internal/youtubedownload"
)

type Pipeline interface {
	Process(context.Context, processing.Input, processing.Progress) (processing.Result, error)
	Render(context.Context, processing.RenderInput) (processing.Clip, error)
}
type Worker struct {
	Repo     *Repository
	Pipeline Pipeline
	Storage  media.Storage
	Logger   *slog.Logger
	CanStart func(active int) bool
	Stories  interface {
		Once(context.Context) (bool, error)
	}
}

func (w *Worker) Run(ctx context.Context) error {
	canStart := w.CanStart
	if canStart == nil {
		canStart = resourceAdmission(resourceText)
	}
	tick := time.NewTicker(time.Second)
	defer tick.Stop()
	finished := make(chan error)
	active := 0
	defer func() {
		for active > 0 {
			<-finished
			active--
		}
	}()
	for ctx.Err() == nil {
		select {
		case <-ctx.Done():
			return nil
		case err := <-finished:
			active--
			if err != nil {
				w.Logger.Error("Worker execution", "error", err)
			}
		case <-tick.C:
			if err := w.Repo.Recover(ctx); err != nil {
				w.Logger.Error("Recover jobs", "error", err)
			}
			if err := w.Repo.RecoverEdits(ctx); err != nil {
				w.Logger.Error("Recover edits", "error", err)
			}
			if canStart(active) {
				active++
				go func() {
					_, err := w.Once(ctx)
					finished <- err
				}()
			}
		}
	}
	return nil
}
func (w *Worker) Once(ctx context.Context) (bool, error) {
	e, err := w.Repo.ClaimEdit(ctx)
	if err != nil {
		return false, err
	}
	if e != nil {
		return true, w.edit(ctx, e)
	}
	if w.Stories != nil {
		worked, err := w.Stories.Once(ctx)
		if err != nil || worked {
			return worked, err
		}
	}
	j, err := w.Repo.Claim(ctx)
	if err != nil || j == nil {
		return false, err
	}
	return true, w.process(ctx, j)
}
func (w *Worker) process(parent context.Context, j *Job) error {
	parent = aicost.WithAttribution(parent, aicost.Attribution{UserID: j.UserID, JobID: j.ID, OperationID: j.Token, Workflow: j.SourceType})
	ctx, cancel := context.WithTimeout(parent, 2*time.Hour)
	defer cancel()
	done := make(chan struct{})
	defer close(done)
	go func() {
		t := time.NewTicker(30 * time.Second)
		defer t.Stop()
		for {
			select {
			case <-done:
				return
			case <-ctx.Done():
				return
			case <-t.C:
				if err := w.Repo.Progress(ctx, j, "", 0, ""); err != nil {
					cancel()
					return
				}
			}
		}
	}()
	var payload struct {
		AudioCleanup   *audiocleanup.Settings `json:"audio_cleanup"`
		SourceKey      string                 `json:"source_storage_key"`
		YouTubeURL     string                 `json:"youtube_url"`
		RequestedClips int                    `json:"requested_clips"`
		BurnSubtitles  *bool                  `json:"burn_subtitles"`
		SmartCrop      *bool                  `json:"smart_crop"`
		Instructions   string                 `json:"user_instructions"`
	}
	err := json.Unmarshal(j.Payload, &payload)
	namespace := j.ID + "/attempts/" + j.Token
	if err == nil && payload.SourceKey != "" && (payload.SourceKey != j.SourceKey || !strings.HasPrefix(payload.SourceKey, "uploads/"+j.UserID+"/") || len(strings.Split(payload.SourceKey, "/")) != 3) {
		err = errors.New("uploaded source does not belong to job owner")
	}
	if err == nil {
		err = validateYouTubeDelivery(j, payload.YouTubeURL, payload.SourceKey)
	}
	var result processing.Result
	if err == nil {
		result, err = w.processInput(ctx, processing.Input{UserID: j.UserID, AudioCleanup: payload.AudioCleanup, SourceKey: payload.SourceKey, YouTubeURL: payload.YouTubeURL, Namespace: namespace, Language: j.Language, Instructions: payload.Instructions, AspectRatio: j.AspectRatio, SubtitleStyle: j.SubtitleStyle, RequestedClips: payload.RequestedClips, SmartCrop: payload.SmartCrop == nil || *payload.SmartCrop, BurnSubtitles: payload.BurnSubtitles == nil || *payload.BurnSubtitles, Brand: j.Brand}, func(status string, pct int, msg string) {
			if e := w.Repo.Progress(ctx, j, status, pct, msg); e != nil {
				cancel()
			}
		})
	}
	if result.AudioCleanup != nil && ctx.Err() == nil {
		if saveErr := w.Repo.recordAudioCleanup(ctx, j, result.AudioCleanup); saveErr != nil && err == nil {
			err = saveErr
		}
	}
	if err == nil {
		err = w.Repo.Complete(ctx, j, result, func(ctx context.Context) error {
			return w.commitStudioClips(ctx, j.UserID, result.Clips)
		})
	}
	if err != nil {
		cleanup, stop := context.WithTimeout(context.Background(), 30*time.Second)
		defer stop()
		if parent.Err() == nil {
			if e := w.Repo.Fail(cleanup, j, err.Error()); e != nil && !errors.Is(e, ErrOwnership) {
				w.Logger.Error("Finalize failed job", "error", e)
			}
		}
		for _, prefix := range []string{"sources/", "clips/", "work/"} {
			if _, e := w.Storage.DeletePrefix(cleanup, prefix+namespace); e != nil {
				w.Logger.Warn("Attempt cleanup", "error", e)
			}
		}
	}
	return err
}

func validateYouTubeDelivery(j *Job, raw, sourceKey string) error {
	if j.SourceType != "youtube" && raw == "" {
		return nil
	}
	canonical, err := youtubedownload.CanonicalURL(raw)
	if err != nil || j.SourceType != "youtube" || canonical != raw || raw != j.SourceURL || sourceKey != "" || j.SourceKey != "" {
		return errors.New("YouTube delivery does not match its job source")
	}
	return nil
}

// Old generic link deliveries cannot enter the restricted YouTube path.
func (w *Worker) processInput(ctx context.Context, input processing.Input, progress processing.Progress) (processing.Result, error) {
	if input.SourceKey == "" && input.YouTubeURL == "" {
		return processing.Result{}, errors.New("link imports are no longer supported; upload the video file instead")
	}
	return w.Pipeline.Process(ctx, input, progress)
}
