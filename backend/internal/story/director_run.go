package story

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"time"
)

// deliveryReserve is the time a finished clip needs to be saved and delivered.
const deliveryReserve = 2 * time.Minute

// goodQuality ends revisions early: another paid round rarely improves a clip
// the reviewer already rates this high and reports nothing blocking on.
const goodQuality = 88

// director returns the footage-watching editor for new edits of this request.
func (s *runState) director() (StoryDirector, bool) {
	director, ok := s.builder.media.(StoryDirector)
	return director, ok && s.builder.ai != nil && CanDirect(s.req.Options)
}

// watching lets the director's own calls, including its retries and action
// timing, count against both this run's budget and the durable one.
func (s *runState) watching(ctx context.Context) context.Context {
	return WithAIBudget(ctx, func(context.Context) error {
		if err := s.budget.take(); err != nil {
			return err
		}
		return ReserveAICall(ctx)
	})
}

// hasTimeFor reports whether the run's deadline leaves room for more rounds of
// directing, rendering and reviewing, judged by the slowest one so far.
func (s *runState) hasTimeFor(rounds int) bool {
	return s.deadline.IsZero() || time.Until(s.deadline)-deliveryReserve > time.Duration(rounds)*s.slowestRound*5/4
}

// forRevision ends a revision that takes longer than expected while there is
// still time for the other clips and for delivering the finished one.
func (s *runState) forRevision(ctx context.Context, siblings int) (context.Context, context.CancelFunc) {
	if s.deadline.IsZero() {
		return context.WithCancel(ctx)
	}
	return context.WithDeadline(ctx, s.deadline.Add(-deliveryReserve-time.Duration(siblings)*s.slowestRound*5/4))
}

// runDirected produces the primary clip and its siblings. handled is false when
// the director could not make a first clip, so the transcript planner runs.
func (s *runState) runDirected(ctx context.Context, director StoryDirector) (handled bool, err error) {
	best, err := s.directClip(ctx, director, nil)
	if err != nil {
		if ctx.Err() != nil {
			return true, ctx.Err()
		}
		var unavailable *directorError
		if errors.As(err, &unavailable) {
			slog.Warn("Story director unavailable, using the transcript planner", "story_id", s.req.ID, "error", err)
			s.req.Assets, _ = withoutDirectedCuts(s.req.Assets)
			return false, nil
		}
		return true, err
	}
	s.result.Best = best
	if err = s.addClipOutputs(ctx); err != nil {
		return true, err
	}
	s.result.AICalls = s.budget.calls
	return true, nil
}

// directorError means that no finished directed clip exists, so another way of
// editing may still make one.
type directorError struct{ cause error }

func (e *directorError) Error() string { return "directed edit: " + e.cause.Error() }
func (e *directorError) Unwrap() error { return e.cause }

// directClip watches the footage, compares several cuts of it, renders the
// strongest and lets the reviewer send it back until it stops improving.
func (s *runState) directClip(ctx context.Context, director StoryDirector, avoid []Interval) (Version, error) {
	if err := s.checkpoints.Progress(ctx, "building_story", "Watching the footage and drafting different edits"); err != nil {
		return Version{}, err
	}
	s.deadline, _ = ctx.Deadline()
	started := time.Now()
	version, err := s.firstDirectedEdit(ctx, director, avoid)
	if err != nil {
		return Version{}, err
	}
	// Saved before rendering, so that a Studio project always has its version.
	version.Report = s.builder.preReview(ctx, s.req, version, s.budget)
	if err = s.saveDirected(ctx, version); err != nil {
		return Version{}, err
	}
	best, err := s.renderDirected(ctx, version)
	if err != nil {
		if ctx.Err() != nil {
			return Version{}, ctx.Err()
		}
		return Version{}, &directorError{err}
	}
	if invalidRenderedFile(best) {
		return Version{}, &directorError{errors.New("the rendered file failed its integrity checks")}
	}
	s.slowestRound = max(s.slowestRound, time.Since(started))
	best.Accepted = true
	if err = s.saveDirected(ctx, best); err != nil {
		return Version{}, err
	}
	return s.reviseDirected(ctx, director, best, avoid)
}

func (s *runState) firstDirectedEdit(ctx context.Context, director StoryDirector, avoid []Interval) (Version, error) {
	edits, err := director.DirectStory(s.watching(ctx), s.req, DirectorNotes{Avoid: avoid})
	if err != nil {
		return Version{}, &directorError{err}
	}
	var drafts []directedDraft
	reasons := errors.New("no edit was proposed")
	for _, edit := range edits {
		draft, e := s.compileDirected(edit, avoid, nil)
		if e != nil {
			reasons = e
			continue
		}
		drafts = append(drafts, draft)
	}
	if len(drafts) == 0 {
		return Version{}, &directorError{reasons}
	}
	chosen := 0
	// The finished clip must still be reviewed after the drafts.
	if len(drafts) > 1 && s.budget.calls+2 <= s.budget.max {
		if err = s.checkpoints.Progress(ctx, "building_story", "Comparing the drafts"); err != nil {
			return Version{}, err
		}
		versions := make([]Version, len(drafts))
		for i := range drafts {
			versions[i] = drafts[i].version
		}
		choice, e := director.ChooseStoryDraft(s.watching(ctx), s.req, versions)
		if ctx.Err() != nil {
			return Version{}, ctx.Err()
		}
		if e == nil && choice.Winner >= 0 && choice.Winner < len(drafts) {
			chosen = choice.Winner
		}
		slog.Info("Story drafts compared", "story_id", s.req.ID, "drafts", len(drafts), "winner", chosen, "reason", choice.Reason, "error", e)
	}
	return s.adoptDraft(ctx, s.proofread(ctx, s.correctPicture(ctx, drafts[chosen])), nil)
}

type directedDraft struct {
	version Version
	assets  []Asset
}

// compileDirected builds a draft without changing the run's saved sources.
func (s *runState) compileDirected(edit DirectorEdit, avoid []Interval, parent *Version) (directedDraft, error) {
	plan, assets, err := CompileDirectedEdit(edit, s.req, avoid)
	if err != nil {
		return directedDraft{}, err
	}
	for _, issue := range ValidatePlan(plan, assets, s.req.Options, nil) {
		if isBlocking(issue) {
			return directedDraft{}, fmt.Errorf("%s: %s", issue.Type, issue.Evidence)
		}
	}
	timeline, err := BuildTimeline(plan, assets)
	if err != nil {
		return directedDraft{}, err
	}
	duration, target := timelineDuration(timeline), float64(s.req.Options.TargetSeconds)
	if duration > target*1.6 || duration > s.builder.limits.MaxTotalSeconds {
		return directedDraft{}, fmt.Errorf("the edit runs %.0fs for a %.0fs target", duration, target)
	}
	version := Version{Plan: plan, Timeline: timeline}
	if parent != nil {
		version.Parent = parent.Number
	}
	return directedDraft{version, assets}, nil
}

// adoptDraft makes a draft the run's next version and saves its source cuts.
func (s *runState) adoptDraft(ctx context.Context, draft directedDraft, parent *Version) (Version, error) {
	before := indexCandidates(s.req.Assets)
	for _, asset := range draft.assets {
		for _, candidate := range asset.Candidates {
			if _, saved := before[candidate.ID]; !saved {
				if err := s.checkpoints.SaveAsset(ctx, asset); err != nil {
					return Version{}, err
				}
				break
			}
		}
	}
	s.req.Assets = draft.assets
	return s.version(draft.version.Plan, parent, repairOperation{})
}

func (s *runState) renderDirected(ctx context.Context, version Version) (Version, error) {
	// The reviewer watches the result beside the original sources, so it also
	// certifies meaning; only source and timing rules are checked before that.
	pre := s.builder.preReview(ctx, s.req, version, s.budget)
	version.Report = pre
	return s.renderAndReview(ctx, version, pre)
}

// reviseDirected returns the reviewer's notes to the director. A revision
// replaces the clip only when the same reviewer finds it better. The clip is
// already finished here: whatever goes wrong with a revision, it is kept.
func (s *runState) reviseDirected(ctx context.Context, director StoryDirector, best Version, avoid []Interval) (Version, error) {
	rejected, rejections := "", 0
	abandon := func(reason string, err error) (Version, error) {
		if ctx.Err() != nil {
			return best, ctx.Err()
		}
		slog.Warn("Story revision abandoned", "story_id", s.req.ID, "reason", reason, "error", err)
		return best, nil
	}
	siblings := 0
	if s.req.Base == nil {
		siblings = max(0, ResolvedClipCount(s.req.Options, s.req.Assets)-1-s.req.StudioOutputIndex)
	}
	for cycle := 0; cycle < s.builder.limits.MaxRepairCycles; cycle++ {
		findings := directorFindings(best.Report)
		if len(findings) == 0 || (!hasBlocking(findings) && best.Report.Quality >= goodQuality) {
			break
		}
		// One call revises, one times its actions and one reviews; never spend on
		// half a round, nor the time that the other clips need.
		// A director who was refused twice rarely finds something better.
		if rejections == 2 || s.budget.calls+3 > s.budget.max || !s.hasTimeFor(1+siblings) {
			break
		}
		started := time.Now()
		if err := s.checkpoints.Progress(ctx, "improving", "Improving the edit after watching it"); err != nil {
			return abandon("progress", err)
		}
		previous := best
		round, done := s.forRevision(ctx, siblings)
		defer done()
		edits, err := director.DirectStory(s.watching(round), s.req, DirectorNotes{Avoid: avoid, Previous: &previous, Findings: findings, Rejected: rejected})
		if ctx.Err() != nil {
			return best, ctx.Err()
		}
		if err != nil || len(edits) == 0 {
			slog.Warn("Story revision unavailable", "story_id", s.req.ID, "error", err)
			break
		}
		draft, err := s.compileDirected(edits[0], avoid, &best)
		if err != nil {
			rejected = "The last revision could not be executed: " + err.Error()
			continue
		}
		if sameCut(draft.version.Timeline, best.Timeline) {
			break
		}
		candidate, err := s.adoptDraft(ctx, s.proofread(round, s.correctPicture(round, draft)), &best)
		if err != nil {
			return abandon("source cuts", err)
		}
		operation := repairOperation{name: "recut", blockID: findings[0].BlockID}
		if s.req.StudioOutputIndex == 0 {
			if err = s.reserveAttempt(ctx, best, candidate, findings[0], operation); err != nil {
				return abandon("attempt", err)
			}
		}
		candidate, err = s.renderDirected(round, candidate)
		if ctx.Err() != nil {
			return best, ctx.Err()
		}
		s.slowestRound = max(s.slowestRound, time.Since(started))
		reason := "The revision could not be rendered."
		accepted := false
		if err == nil && !invalidRenderedFile(candidate) {
			accepted, reason = revisionImproves(best.Report, candidate.Report)
		}
		candidate.Accepted = accepted
		if err = s.saveDirectedAttempt(ctx, candidate, s.attempt(best, candidate, findings[0], operation, accepted, reason)); err != nil {
			return abandon("version", err)
		}
		slog.Info("Story revision reviewed", "story_id", s.req.ID, "accepted", accepted, "quality_before", best.Report.Quality, "quality_after", candidate.Report.Quality, "reason", reason)
		if accepted {
			best, rejected, rejections = candidate, "", 0
			continue
		}
		rejected, rejections = reason, rejections+1
		for _, issue := range directorFindings(candidate.Report) {
			rejected += " " + issue.Evidence
		}
	}
	return best, nil
}

// directorFindings are the reviewer's notes another cut can act on.
func directorFindings(report Report) []Issue {
	var findings []Issue
	for _, issue := range report.Issues {
		if issue.Resolved || issue.Type == "missing_material" || issue.Type == "caption_text" || issue.Type == "transcription" || issue.Type == "caption_timing" || issue.Type == "captions" {
			continue
		}
		findings = append(findings, issue)
	}
	return findings
}

// revisionImproves weighs defects before craft: a prettier clip with a new
// blocking defect loses, and an equal one needs a clearly higher score.
func revisionImproves(before, after Report) (bool, string) {
	if hasCritical(after.Issues) && !hasCritical(before.Issues) {
		return false, "The revision introduced a critical defect."
	}
	weight := func(report Report) int {
		total := len(report.Coverage.Incomplete)
		for _, issue := range report.Issues {
			if isBlocking(issue) {
				total += 3
			}
		}
		return total
	}
	was, now := weight(before), weight(after)
	gain := after.Quality - before.Quality
	summary := fmt.Sprintf("Quality %d to %d, blocking weight %d to %d.", before.Quality, after.Quality, was, now)
	switch {
	case now < was && gain >= -5, now == was && gain >= 3:
		return true, "The revision is better. " + summary
	default:
		return false, "The revision was not better. " + summary
	}
}

// A sibling clip is stored only as an output of the primary version.
func (s *runState) saveDirected(ctx context.Context, version Version) error {
	if s.req.StudioOutputIndex > 0 {
		return nil
	}
	return s.checkpoints.SaveVersion(ctx, version)
}

func (s *runState) saveDirectedAttempt(ctx context.Context, version Version, attempt Attempt) error {
	if s.req.StudioOutputIndex > 0 {
		return nil
	}
	return s.saveCandidate(ctx, version, attempt)
}

// directExtraClip gives a sibling clip the same director and reviewer as the
// primary one, limited to moments the earlier clips did not use.
func (s *runState) directExtraClip(ctx context.Context, extra *runState, director StoryDirector, number int) (ClipOutput, error) {
	// Earlier cuts stay in the catalog: avoidance works on source time instead.
	extra.req.Assets = s.req.Assets
	extra.checkpoints = s.checkpoints
	extra.slowestRound = s.slowestRound
	version, err := extra.directClip(ctx, director, s.directed)
	if err != nil {
		return ClipOutput{}, err
	}
	s.req.Assets = extra.req.Assets
	s.directed = append(s.directed, sourceIntervals(version.Timeline)...)
	index := extra.req.StudioOutputIndex
	clip := primaryClipOutput(version)
	clip.ID, clip.Index = clipOutputID(number, index), index
	return clip, nil
}

// withoutIntervals hides the phrases that other clips already show.
func withoutIntervals(assets []Asset, used []Interval) []Asset {
	filtered, _ := withoutDirectedCuts(assets)
	for i := range filtered {
		kept := filtered[i].Candidates[:0]
		for _, candidate := range filtered[i].Candidates {
			if repeatedSeconds(used, candidate.SourceID, candidate.In, candidate.Out) <= .3*(candidate.Out-candidate.In) {
				kept = append(kept, candidate)
			}
		}
		filtered[i].Candidates = kept
	}
	return filtered
}

func sourceIntervals(timeline []Entry) []Interval {
	intervals := make([]Interval, 0, len(timeline))
	for _, entry := range timeline {
		if entry.Audio != nil {
			intervals = append(intervals, *entry.Audio)
		} else if entry.Video.SourceID != "" {
			intervals = append(intervals, entry.Video)
		}
	}
	return intervals
}

// canRedirect reports whether a request to change a finished clip can return
// to the director that cut it. Locked sections keep the phrase-level editor.
func canRedirect(req Request) bool {
	if req.Base == nil || !req.Base.Plan.Directed || req.Base.Output.StudioManualEdits || req.BlockID != "" || redirection(req.Action) == "" {
		return false
	}
	for _, block := range req.Base.Plan.Blocks {
		if block.Locked || block.LockText || block.LockOrder || block.LockCrop {
			return false
		}
	}
	return true
}

func redirection(action string) string {
	switch action {
	case "improve_flow":
		return "The person asked for another version of this clip: open with a different strong moment, choose a different structure and keep the quality at least as high."
	case "faster", "make_faster":
		return "The person asked for a faster clip: tighten every shot, remove pauses and the weakest shots, and make the clip about a quarter shorter without losing its point."
	}
	return ""
}

// redirect makes the version the person asked for. It replaces the clip unless
// the reviewer finds it clearly worse or broken.
func (s *runState) redirect(ctx context.Context, director StoryDirector) error {
	base := *s.req.Base
	if err := s.checkpoints.Progress(ctx, "building_story", "Watching the footage for another version"); err != nil {
		return err
	}
	wish := Issue{ID: "user-request", Type: "user_request", Severity: "major", End: timelineDuration(base.Timeline), Evidence: redirection(s.req.Action), Confidence: 1}
	edits, err := director.DirectStory(s.watching(ctx), s.req, DirectorNotes{Previous: &base, Findings: []Issue{wish}})
	if err != nil {
		return err
	}
	if len(edits) == 0 {
		return &NoChangeError{Message: "No different source-backed edit is available. Your previous video is retained."}
	}
	draft, err := s.compileDirected(edits[0], nil, &base)
	if err != nil {
		return err
	}
	if sameCut(draft.version.Timeline, base.Timeline) {
		return &NoChangeError{Message: "No different source-backed edit is available. Your previous video is retained."}
	}
	version, err := s.adoptDraft(ctx, s.proofread(ctx, s.correctPicture(ctx, draft)), &base)
	if err != nil {
		return err
	}
	if version, err = s.renderDirected(ctx, version); err != nil {
		return err
	}
	if invalidRenderedFile(version) {
		return fmt.Errorf("rendered story failed file integrity checks; the previous version was retained")
	}
	worse := hasCritical(version.Report.Issues) && !hasCritical(base.Report.Issues) || version.Report.Quality > 0 && version.Report.Quality < base.Report.Quality-12
	version.Accepted = !worse
	if err = s.checkpoints.SaveVersion(ctx, version); err != nil {
		return err
	}
	s.result.Best = version
	if worse {
		s.result.Best = base
	}
	s.result.AICalls = s.budget.calls
	return nil
}
