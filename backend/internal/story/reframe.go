package story

import (
	"context"
	"log/slog"
)

// StoryFramer looks at every cropped shot of a draft again and returns better
// framings, keyed by shot index, where the crop would lose its subject.
type StoryFramer interface {
	CheckStoryFraming(ctx context.Context, req Request, draft Version) (map[int]Framing, error)
}

// reframe corrects crops before they are rendered. The director places a crop
// after watching a moving picture once; a subject that moves, or a camera that
// does, then leaves the frame halfway through the shot.
func (s *runState) reframe(ctx context.Context, draft directedDraft) directedDraft {
	framer, ok := s.builder.media.(StoryFramer)
	// Two listeners and the final review matter more than a better crop.
	if !ok || s.budget.calls+4 > s.budget.max {
		return draft
	}
	framings, err := framer.CheckStoryFraming(s.watching(ctx), s.req, Version{Plan: draft.version.Plan, Timeline: draft.version.Timeline})
	if err != nil {
		slog.Warn("Story framing was not checked", "story_id", s.req.ID, "error", err)
		return draft
	}
	changed := map[string]Framing{}
	for shot, framing := range framings {
		if shot >= 0 && shot < len(draft.version.Timeline) {
			changed[draft.version.Timeline[shot].BlockID] = framing
		}
	}
	if len(changed) == 0 {
		return draft
	}
	plan := draft.version.Plan
	plan.Blocks = append([]Block(nil), plan.Blocks...)
	for i := range plan.Blocks {
		if framing, found := changed[plan.Blocks[i].ID]; found {
			plan.Blocks[i].Framing = normalizedFraming(&framing)
		}
	}
	timeline, err := BuildTimeline(plan, draft.assets)
	if err != nil {
		slog.Warn("Corrected framing was not used", "story_id", s.req.ID, "error", err)
		return draft
	}
	draft.version.Plan, draft.version.Timeline = plan, timeline
	slog.Info("Story framing corrected", "story_id", s.req.ID, "shots", len(changed))
	return draft
}
