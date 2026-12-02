package story

import (
	"context"
	"errors"
	"fmt"
	"math"
	"slices"
	"sort"
	"strings"
)

// A director edits by watching the footage. It proposes shots as source
// windows; this file turns them into source-backed candidates, so every later
// step (render, captions, Studio, review) keeps its existing contracts.

const (
	// directedCutMarker identifies candidates cut by the director inside a
	// source, next to the complete phrases found by source analysis.
	directedCutMarker = "-cut-"

	minShotSeconds     = .5
	leadInSeconds      = .10
	tailSeconds        = .16
	maxFramingZoom     = 1.6
	maxRepeatedSeconds = .35
	jumpCutZoom        = 1.15
)

// DirectorShot is one shot of a proposed edit, in original source seconds.
type DirectorShot struct {
	SourceID   string           `json:"source_id"`
	In         float64          `json:"in"`
	Out        float64          `json:"out"`
	Role       string           `json:"role"`
	Reason     string           `json:"reason"`
	Transition string           `json:"transition"`
	Framing    *Framing         `json:"framing"`
	Cutaway    *DirectorCutaway `json:"cutaway"`
}

// DirectorCutaway shows another moment of the footage over this shot's sound.
type DirectorCutaway struct {
	SourceID string  `json:"source_id"`
	In       float64 `json:"in"`
}

// DirectorEdit is one complete proposed edit of the footage.
type DirectorEdit struct {
	Approach string         `json:"approach"`
	Title    string         `json:"title"`
	Summary  string         `json:"summary"`
	Gaps     []string       `json:"gaps"`
	Shots    []DirectorShot `json:"shots"`
	// Heard lists transcript proposals whose exact words the director also
	// heard. Two independent recognitions agreeing is enough for a caption.
	Heard []string `json:"heard,omitempty"`
}

// DirectorNotes is what the director must respect beyond the request itself.
type DirectorNotes struct {
	// Avoid lists moments already used by the other clips of this story.
	Avoid []Interval
	// Previous and Findings ask for a revision of a rendered edit.
	Previous *Version
	Findings []Issue
	// Rejected explains why the last revision was not kept.
	Rejected string
}

// DraftChoice names the strongest of several low-resolution drafts.
type DraftChoice struct {
	Winner int
	Reason string
}

// StoryDirector is implemented by media adapters whose model can watch and
// listen to the sources. Without one, stories keep the transcript planner.
type StoryDirector interface {
	DirectStory(context.Context, Request, DirectorNotes) ([]DirectorEdit, error)
	ChooseStoryDraft(context.Context, Request, []Version) (DraftChoice, error)
}

// Framing is a crop of the source picture to the output shape. Focus is the
// point of interest in 0..1 of the source frame; zoom 1 is the widest crop and
// EndZoom, when set, is approached slowly during the shot.
type Framing struct {
	FocusX  float64 `json:"focus_x"`
	FocusY  float64 `json:"focus_y"`
	Zoom    float64 `json:"zoom"`
	EndZoom float64 `json:"end_zoom,omitempty"`
}

func normalizedFraming(framing *Framing) *Framing {
	if framing == nil {
		return nil
	}
	clamp := func(value, low, high, missing float64) float64 {
		if !finite(value) || value == 0 {
			return missing
		}
		return min(high, max(low, value))
	}
	result := Framing{
		FocusX: clamp(framing.FocusX, 0, 1, .5), FocusY: clamp(framing.FocusY, 0, 1, .5),
		Zoom: clamp(framing.Zoom, 1, maxFramingZoom, 1),
	}
	if end := clamp(framing.EndZoom, 1, maxFramingZoom, result.Zoom); math.Abs(end-result.Zoom) >= .02 {
		result.EndZoom = end
	}
	return &result
}

// DirectedCandidate reports whether a candidate was cut by the director.
func DirectedCandidate(c Candidate) bool {
	return c.SourceID != "" && strings.HasPrefix(c.ID, c.SourceID+directedCutMarker)
}

// CanDirect reports whether the request leaves the edit to a director. Modes
// with their own timing contract keep their dedicated planners.
func CanDirect(options Options) bool {
	musicTiming := options.Music != nil && options.Music.Sync && options.Music.Volume > 0
	return !options.Narration && !musicTiming && !PreserveOriginalSpeech(options)
}

// SourceWords returns the verified words of a source once, in source order.
func SourceWords(asset Asset) []Word {
	return sourceWords(asset, func(TranscriptProposal) bool { return false })
}

// SpokenWords also includes words whose recognition is uncertain. They may not
// become captions, but somebody says them, so no cut may fall inside them.
func SpokenWords(asset Asset) []Word {
	return sourceWords(asset, func(TranscriptProposal) bool { return true })
}

func sourceWords(asset Asset, include func(TranscriptProposal) bool) []Word {
	var words []Word
	for _, proposal := range asset.TranscriptProposals {
		if include(proposal) {
			words = append(words, proposal.Words...)
		}
	}
	for _, candidate := range asset.Candidates {
		if !DirectedCandidate(candidate) {
			words = append(words, candidate.Words...)
		}
	}
	sort.SliceStable(words, func(i, j int) bool { return words[i].Start < words[j].Start })
	unique := words[:0]
	for _, word := range words {
		// Overlapping phrases repeat the same recorded words.
		if len(unique) == 0 || word.Start >= unique[len(unique)-1].End-.02 {
			unique = append(unique, word)
		}
	}
	return unique
}

// snapShot moves a proposed window to the pauses around whole words, with the
// breathing room an editor leaves before and after speech.
func snapShot(words []Word, in, out, duration float64) (float64, float64, []Word) {
	first, last := -1, -1
	for i, word := range words {
		if middle := (word.Start + word.End) / 2; middle >= in && middle <= out {
			if first < 0 {
				first = i
			}
			last = i
		}
	}
	if first >= 0 {
		before, after := 0.0, duration
		if first > 0 {
			before = words[first-1].End
		}
		if last+1 < len(words) {
			after = words[last+1].Start
		}
		start, end := words[first].Start, words[last].End
		lead := min(leadInSeconds, max(0, start-before)/2)
		tail := min(tailSeconds, max(0, after-end)/2)
		in = max(min(in, start-lead), min(before, start))
		out = min(max(out, end+tail), max(after, end))
		return max(0, in), min(duration, out), append([]Word(nil), words[first:last+1]...)
	}
	// A window without whole words must not contain half of one either.
	for _, word := range words {
		if word.Start < in && word.End > in {
			in = word.End
		}
		if word.Start < out && word.End > out {
			out = word.Start
		}
	}
	return max(0, in), min(duration, out), nil
}

func cutWords(words []Word, in, out float64) []Word {
	var within []Word
	for _, word := range words {
		if word.Start >= in-.001 && word.End <= out+.001 {
			within = append(within, word)
		}
	}
	return within
}

func directedCandidate(asset Asset, in, out float64, words []Word, reason string) Candidate {
	// Millisecond identity keeps the same cut the same candidate across edits.
	in, out = math.Round(in*1000)/1000, math.Round(out*1000)/1000
	if len(words) > 0 {
		in, out = min(in, words[0].Start), max(out, words[len(words)-1].End)
	}
	candidate := Candidate{
		ID:       fmt.Sprintf("%s%s%d-%d", asset.ID, directedCutMarker, int(math.Round(in*1000)), int(math.Round(out*1000))),
		SourceID: asset.ID, In: in, Out: min(out, asset.Duration), Words: words, Role: "b_roll", Idea: reason, Reason: reason, Confidence: 1,
	}
	if len(words) > 0 {
		candidate.Role = "a_roll"
	}
	text := make([]string, 0, len(words))
	for _, word := range words {
		text = append(text, strings.TrimSpace(word.Text))
	}
	candidate.Text = strings.Join(text, " ")
	for _, original := range asset.Candidates {
		if DirectedCandidate(original) || original.Out <= in || original.In >= out {
			continue
		}
		candidate.AudioScore = max(candidate.AudioScore, original.AudioScore)
		candidate.VisualScore = max(candidate.VisualScore, original.VisualScore)
		if len(words) > 0 && len(original.Words) > 0 {
			candidate.Confidence = min(candidate.Confidence, original.Confidence)
			candidate.Language, candidate.Speaker = original.Language, original.Speaker
		}
	}
	return candidate
}

// CompileDirectedEdit converts a proposed edit into an executable plan. It
// returns assets extended with the new cuts; the given assets are unchanged.
func CompileDirectedEdit(edit DirectorEdit, req Request, avoid []Interval) (Plan, []Asset, error) {
	assets := cloneAssets(req.Assets)
	position := make(map[string]int, len(assets))
	for i, asset := range assets {
		position[asset.ID] = i
	}
	known := indexCandidates(assets)
	add := func(candidate Candidate) {
		if _, exists := known[candidate.ID]; !exists {
			known[candidate.ID] = candidate
			i := position[candidate.SourceID]
			assets[i].Candidates = append(assets[i].Candidates, candidate)
		}
	}
	usable := func(id string) (Asset, bool) {
		i, exists := position[id]
		if !exists || assets[i].Kind == "narration" || assets[i].Include == "excluded" {
			return Asset{}, false
		}
		return assets[i], true
	}
	// One mistyped shot must not cost the whole edit; many mean that the model
	// did not describe this footage.
	var shots []DirectorShot
	for _, shot := range edit.Shots {
		asset, ok := usable(shot.SourceID)
		if ok && finite(shot.In) && finite(shot.Out) && shot.In >= 0 && shot.Out > shot.In && shot.In < asset.Duration {
			shots = append(shots, shot)
		}
	}
	if invalid := len(edit.Shots) - len(shots); invalid*4 > len(edit.Shots) {
		return Plan{}, nil, fmt.Errorf("%d of %d shots name footage or seconds that do not exist", invalid, len(edit.Shots))
	}
	if req.Options.PreserveOrder {
		sort.SliceStable(shots, func(i, j int) bool {
			a, b := assets[position[shots[i].SourceID]], assets[position[shots[j].SourceID]]
			if a.Order != b.Order {
				return a.Order < b.Order
			}
			return a.ID == b.ID && shots[i].In < shots[j].In
		})
	}
	brief := BuildEditingBrief(req)
	plan := Plan{Title: strings.TrimSpace(edit.Title), Summary: strings.TrimSpace(edit.Summary), Gaps: edit.Gaps, EditingBrief: &brief, Directed: true}
	if plan.Title == "" {
		plan.Title = "Clip"
	}
	used := append([]Interval(nil), avoid...)
	for _, shot := range shots {
		asset, _ := usable(shot.SourceID)
		var words, certain []Word
		if !UsesMusicOnlyAudio(req.Options) {
			words = SpokenWords(asset)
			certain = sourceWords(asset, func(proposal TranscriptProposal) bool {
				return proposal.TimingVerified && slices.Contains(edit.Heard, proposal.ID)
			})
		}
		in, out, _ := snapShot(words, shot.In, min(shot.Out, asset.Duration), asset.Duration)
		spoken := cutWords(certain, in, out)
		if out-in < minShotSeconds || repeatedSeconds(used, asset.ID, in, out) > max(maxRepeatedSeconds, .3*(out-in)) {
			continue
		}
		candidate := directedCandidate(asset, in, out, spoken, shot.Reason)
		if len(edit.Heard) > 0 && len(spoken) > len(cutWords(SourceWords(asset), in, out)) {
			candidate.ID += "-heard" // The same cut without these words may exist.
		}
		if _, repeated := selectedBlock(plan, candidate.ID); repeated {
			continue
		}
		add(candidate)
		block := Block{
			ID: fmt.Sprintf("block-%03d", len(plan.Blocks)+1), CandidateID: candidate.ID, Role: shot.Role, Reason: shot.Reason,
			Crop: "fit", Framing: normalizedFraming(shot.Framing), Join: "natural",
		}
		if shot.Transition == "hard" {
			block.Join = "cut"
		}
		if shot.Cutaway != nil {
			if visual, exists := usable(shot.Cutaway.SourceID); exists {
				if cover, fits := cutawayCandidate(visual, *shot.Cutaway, candidate, shot.Reason); fits {
					add(cover)
					block.BRollID = cover.ID
				}
			}
		}
		plan.Blocks = append(plan.Blocks, block)
		used = append(used, Interval{asset.ID, candidate.In, candidate.Out})
	}
	if len(plan.Blocks) == 0 {
		return Plan{}, nil, errors.New("the edit contains no usable shot")
	}
	varyJumpCuts(plan.Blocks, known)
	return preparePlanSourceAudio(plan, req.Options), assets, nil
}

// varyJumpCuts reframes a spoken shot that continues the previous one after a
// removed pause or sentence. Same speaker, same framing and a missing second
// look like a fault; a change of size looks like another camera.
func varyJumpCuts(blocks []Block, candidates map[string]Candidate) {
	for i := 1; i < len(blocks); i++ {
		left, right := blocks[i-1], &blocks[i]
		a, b := candidates[left.CandidateID], candidates[right.CandidateID]
		if a.SourceID != b.SourceID || len(a.Words) == 0 || len(b.Words) == 0 || left.BRollID != "" || right.BRollID != "" ||
			left.Framing == nil || right.Framing == nil || math.Abs(b.In-a.Out) > 20 {
			continue
		}
		before := max(left.Framing.Zoom, left.Framing.EndZoom)
		if math.Abs(before-right.Framing.Zoom) >= .08 {
			continue
		}
		framing := *right.Framing
		framing.Zoom, framing.EndZoom = 1, 0
		if before < 1.08 {
			framing.Zoom = jumpCutZoom
		}
		right.Framing = &framing
	}
}

// cutawayCandidate is the picture window covering a shot's whole sound. It may
// start slightly earlier than proposed so a short source still covers it.
func cutawayCandidate(visual Asset, cutaway DirectorCutaway, sound Candidate, reason string) (Candidate, bool) {
	length := sound.Out - sound.In + .002
	start := min(cutaway.In, visual.Duration-length)
	if !finite(cutaway.In) || cutaway.In < 0 || start < 0 || cutaway.In-start > 1 {
		return Candidate{}, false
	}
	if visual.ID == sound.SourceID && start < sound.Out && start+length > sound.In {
		return Candidate{}, false // The same moment is not a cutaway.
	}
	// Words belong to the sound, never to the silent picture above it.
	cover := directedCandidate(visual, start, min(visual.Duration, start+length+.001), nil, reason)
	cover.ID += "-picture"
	return cover, cover.Out-cover.In+.001 >= sound.Out-sound.In
}

func selectedBlock(plan Plan, candidateID string) (Block, bool) {
	for _, block := range plan.Blocks {
		if block.CandidateID == candidateID {
			return block, true
		}
	}
	return Block{}, false
}

func repeatedSeconds(used []Interval, source string, in, out float64) float64 {
	total := 0.0
	for _, interval := range used {
		if interval.SourceID == source {
			total += max(0, min(out, interval.Out)-max(in, interval.In))
		}
	}
	return total
}

// withoutDirectedCuts hides the director's cuts while sources are analyzed:
// analysis caches describe complete phrases only.
func withoutDirectedCuts(assets []Asset) ([]Asset, map[string][]Candidate) {
	stripped := cloneAssets(assets)
	cuts := make(map[string][]Candidate)
	for i := range stripped {
		var kept []Candidate
		for _, candidate := range stripped[i].Candidates {
			if DirectedCandidate(candidate) {
				cuts[stripped[i].ID] = append(cuts[stripped[i].ID], candidate)
			} else {
				kept = append(kept, candidate)
			}
		}
		stripped[i].Candidates = kept
	}
	return stripped, cuts
}

func restoreDirectedCuts(assets []Asset, cuts map[string][]Candidate) {
	for i := range assets {
		assets[i].Candidates = append(assets[i].Candidates, cuts[assets[i].ID]...)
	}
}
