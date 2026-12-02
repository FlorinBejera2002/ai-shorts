package story

import (
	"context"
	"log/slog"
	"reflect"
)

// PictureCorrection is what one shot needs before it is rendered.
type PictureCorrection struct {
	Framing *Framing // A better crop; nil keeps the director's.
	Light   float64  // See Block.Light.
}

// StoryPictureChecker looks at every shot of a draft again and returns
// corrections, keyed by shot index, for crops that lose their subject and for
// shots too dark to be read on a phone.
type StoryPictureChecker interface {
	CheckStoryPicture(ctx context.Context, req Request, draft Version) (map[int]PictureCorrection, error)
}

// correctPicture fixes crops and light before anything is rendered. The director places a crop
// after watching a moving picture once; a subject that moves, or a camera that
// does, then leaves the frame halfway through the shot.
func (s *runState) correctPicture(ctx context.Context, draft directedDraft) directedDraft {
	checker, ok := s.builder.media.(StoryPictureChecker)
	// Two listeners and the final review matter more than a better picture.
	if !ok || s.budget.calls+4 > s.budget.max {
		return draft
	}
	corrections, err := checker.CheckStoryPicture(s.watching(ctx), s.req, Version{Plan: draft.version.Plan, Timeline: draft.version.Timeline})
	if err != nil {
		slog.Warn("Story picture was not checked", "story_id", s.req.ID, "error", err)
		return draft
	}
	changed := map[string]PictureCorrection{}
	for shot, correction := range corrections {
		if shot >= 0 && shot < len(draft.version.Timeline) {
			changed[draft.version.Timeline[shot].BlockID] = correction
		}
	}
	if len(changed) == 0 {
		return draft
	}
	plan := draft.version.Plan
	plan.Blocks = append([]Block(nil), plan.Blocks...)
	for i := range plan.Blocks {
		correction, found := changed[plan.Blocks[i].ID]
		if found && correction.Framing != nil {
			plan.Blocks[i].Framing = normalizedFraming(correction.Framing)
		}
		if found {
			plan.Blocks[i].Light = correction.Light
		}
	}
	timeline, err := BuildTimeline(plan, draft.assets)
	if err != nil {
		slog.Warn("Corrected picture was not used", "story_id", s.req.ID, "error", err)
		return draft
	}
	draft.version.Plan, draft.version.Timeline = plan, timeline
	slog.Info("Story picture corrected", "story_id", s.req.ID, "shots", len(changed))
	return draft
}

// sameCut compares edits without the light, which the director does not set.
func sameCut(a, b []Entry) bool {
	plain := func(entries []Entry) []Entry {
		copied := append([]Entry(nil), entries...)
		for i := range copied {
			copied[i].Light = 0
		}
		return copied
	}
	return reflect.DeepEqual(plain(a), plain(b))
}
