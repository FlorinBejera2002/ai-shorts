package stories

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"sneepcut/backend-go/internal/aicost"
	"sneepcut/backend-go/internal/story"
	"sneepcut/backend-go/internal/studiocomposition"
	"time"
)

type Builder interface {
	Run(context.Context, story.Request, story.Checkpoints) (story.Result, error)
}
type Runner struct {
	Repo    *Repository
	Builder Builder
	Logger  *slog.Logger
	// Prewarm, when set, stops any early analysis of the claimed project
	// before the run reads or writes the same source artifacts.
	Prewarm interface{ Yield(project string) }
}

var ErrStoryNotPending = errors.New("requested Story is not eligible: it must be pending, unclaimed, and not cancelled or being deleted")

// RunStory processes exactly one selected Story, without global recovery or any
// ordinary job claims. Unlike the polling loop, its caller receives run errors.
func (r *Runner) RunStory(ctx context.Context, id string) error {
	e, err := r.Repo.ClaimStory(ctx, id)
	if err != nil {
		return err
	}
	if e == nil {
		return fmt.Errorf("Story %s: %w", id, ErrStoryNotPending)
	}
	runErr, finishErr := r.execute(ctx, e)
	if err := errors.Join(runErr, finishErr); err != nil {
		return fmt.Errorf("Story %s: %w", e.ID, err)
	}
	return nil
}

func (r *Runner) Once(ctx context.Context) (bool, error) {
	if err := r.Repo.Recover(ctx); err != nil {
		return false, err
	}
	e, err := r.Repo.Claim(ctx)
	if err != nil || e == nil {
		return false, err
	}
	_, finishErr := r.execute(ctx, e)
	if finishErr != nil && !errors.Is(finishErr, ErrOwnership) {
		return true, finishErr
	}
	return true, nil
}

func (r *Runner) execute(ctx context.Context, e *execution) (runErr, finishErr error) {
	if r.Prewarm != nil {
		r.Prewarm.Yield(e.ID)
	}
	work, cancel := context.WithTimeout(ctx, r.Repo.limits.Timeout)
	defer cancel()
	work = aicost.WithAttribution(work, aicost.Attribution{UserID: e.UserID, JobID: e.ID, OperationID: e.RequestID, Workflow: "story"})
	work = story.WithAIBudget(work, e.reserveAI)
	done := make(chan struct{})
	defer close(done)
	go func() {
		tick := time.NewTicker(20 * time.Second)
		defer tick.Stop()
		for {
			select {
			case <-done:
				return
			case <-work.Done():
				return
			case <-tick.C:
				if e.Progress(work, "", "") != nil {
					cancel()
					return
				}
			}
		}
	}()
	result, runErr := r.Builder.Run(work, e.Input, e)
	finalCtx, stop := context.WithTimeout(context.WithoutCancel(ctx), 30*time.Second)
	defer stop()
	commit := func(ctx context.Context, owner, artifact string) error {
		committer, ok := r.Builder.(interface {
			CommitStudio(context.Context, string, string) error
		})
		if !ok {
			return errors.New("Studio project publication is unavailable")
		}
		return committer.CommitStudio(ctx, owner, artifact)
	}
	finishErr = e.finish(finalCtx, result, runErr, commit)
	r.logRunFailure(e.ID, runErr)
	return runErr, finishErr
}

func (r *Runner) logRunFailure(id string, err error) {
	if err == nil || r.Logger == nil {
		return
	}
	attrs := []any{"story_id", id}
	if reason := providerFailureMessage(err); reason != "" {
		attrs = append(attrs, "ai_provider_failure", reason)
	}
	var renderFailure *studiocomposition.RenderFailure
	if errors.As(err, &renderFailure) {
		attrs = append(attrs, "studio_artifact_id", renderFailure.ArtifactID, "studio_render_status", renderFailure.Status, "studio_render_cause", renderFailure.DiagnosticCause())
	}
	var requestFailure *studiocomposition.RequestFailure
	if errors.As(err, &requestFailure) {
		attrs = append(attrs, "studio_artifact_id", requestFailure.ArtifactID, "studio_http_status", requestFailure.StatusCode, "studio_request_cause", requestFailure.DiagnosticCause())
	}
	r.Logger.Warn("Story execution did not complete", attrs...)
}
