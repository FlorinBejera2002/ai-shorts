package processing

import (
	"testing"

	"sneepcut/backend-go/internal/story"
)

func TestFramingAroundKeepsTheSubjectInsideTheWholeShot(t *testing.T) {
	source := story.Asset{Width: 1920, Height: 1080}
	head := func(left, right float64) subjectBox { return subjectBox{left, .1, right, .6} }
	for name, test := range map[string]struct {
		framing story.Framing
		boxes   []subjectBox
		changed bool
		check   func(story.Framing) bool
	}{
		"subject already inside":   {story.Framing{FocusX: .5, FocusY: .5, Zoom: 1}, []subjectBox{head(.42, .55)}, false, nil},
		"nothing to follow":        {story.Framing{FocusX: .5, FocusY: .5, Zoom: 1}, nil, false, nil},
		"off centre face":          {story.Framing{FocusX: .28, FocusY: .5, Zoom: 1}, []subjectBox{head(.35, .5), head(.36, .52)}, true, func(f story.Framing) bool { return f.Zoom == 1 && f.FocusX > .35 }},
		"tight zoom loses a side":  {story.Framing{FocusX: .5, FocusY: .4, Zoom: 1.5}, []subjectBox{head(.36, .62)}, true, func(f story.Framing) bool { return f.Zoom < 1.5 }},
		"push-in that cuts a head": {story.Framing{FocusX: .5, FocusY: .4, Zoom: 1, EndZoom: 1.4}, []subjectBox{head(.36, .64)}, true, func(f story.Framing) bool { return f.EndZoom == 0 }},
		"subject crosses the room": {story.Framing{FocusX: .3, FocusY: .5, Zoom: 1}, []subjectBox{head(.15, .3), head(.4, .55), head(.55, .7)}, true, func(f story.Framing) bool { return f.Zoom == .8 }},
	} {
		got, changed := framingAround(test.framing, test.boxes, false, source, 1080, 1920)
		if changed != test.changed || test.check != nil && !test.check(got) {
			t.Errorf("%s: %+v changed %v", name, got, changed)
		}
		if len(test.boxes) == 0 {
			continue
		}
		if _, share := subjectLoss(got, test.boxes, unacceptableLoss, source, 1080, 1920); share >= unacceptableShare {
			t.Errorf("%s: loses the subject in %.2f of the shot with %+v", name, share, got)
		}
	}
}

func TestASpeakerKeepsFillingTheScreen(t *testing.T) {
	source := story.Asset{Width: 1920, Height: 1080}
	got, _ := framingAround(story.Framing{FocusX: .5, FocusY: .5, Zoom: 1.24}, []subjectBox{{.2, .1, .8, .95}}, true, source, 1080, 1920)
	if got.Zoom != 1 {
		t.Fatalf("bands around a speaker: %+v", got)
	}
	if got, _ = framingAround(story.Framing{FocusX: .4, FocusY: .5, Zoom: .8}, []subjectBox{{.2, .1, .8, .95}}, true, source, 1080, 1920); got.Zoom >= .8 {
		t.Fatalf("a wide view the director chose was not widened: %+v", got)
	}
}

func TestAFullScreenShotIsKeptUnlessTheSubjectIsClearlyLost(t *testing.T) {
	source := story.Asset{Width: 1920, Height: 1080}
	full := story.Framing{FocusX: .5, FocusY: .5, Zoom: 1}
	if got, _ := framingAround(full, []subjectBox{{.29, .1, .71, .9}}, false, source, 1080, 1920); got.Zoom != 1 {
		t.Fatalf("bands for a quarter of the subject: %+v", got)
	}
	if got, _ := framingAround(full, []subjectBox{{.2, .1, .8, .9}}, false, source, 1080, 1920); got.Zoom >= 1 {
		t.Fatalf("half of the subject stayed outside: %+v", got)
	}
}

func TestARemarkDoesNotMakeASpokenClip(t *testing.T) {
	entry := func(out, spoken float64) story.Entry {
		return story.Entry{OutputOut: out, Words: []story.Word{{Text: "da", Start: 0, End: spoken}}}
	}
	if spokenClip([]story.Entry{entry(10, 1), {OutputOut: 30}}) || spokenClip(nil) || !spokenClip([]story.Entry{entry(10, 8), {OutputOut: 30}}) {
		t.Fatal("the share of speech was judged wrongly")
	}
}

func TestShotsOfOneRecordingKeepTheirBalance(t *testing.T) {
	entry := func(source string, out, spoken float64) story.Entry {
		e := story.Entry{OutputOut: out, Audio: &story.Interval{SourceID: source}}
		if spoken > 0 {
			e.Words = []story.Word{{Text: "da", End: spoken}}
		}
		return e
	}
	timeline := []story.Entry{entry("song", 10, 8), entry("song", 20, 0), entry("street", 30, 0)}
	measured := map[int]clipLoudness{0: {Integrated: -20}, 1: {Integrated: -22}, 2: {Integrated: -20}}
	if got := shotGains(timeline, measured); got[0] != 6 || got[1] != 5 || got[2] != -4 {
		t.Fatalf("spoken clip: %v", got)
	}
	timeline[0].Words = nil
	measured = map[int]clipLoudness{0: {Integrated: -12}, 1: {Integrated: -15}, 2: {Integrated: -30}}
	if got := shotGains(timeline, measured); got[0] != -2 || got[1] != 0 || got[2] != 13 {
		t.Fatalf("clip carried by its sound: %v", got)
	}
}

func TestOnlyUnderexposedShotsAreBrightened(t *testing.T) {
	levels := func(dark, bright float64) []float64 {
		values := make([]float64, 100)
		for i := range values {
			values[i] = dark
			if i >= 85 {
				values[i] = bright
			}
		}
		return values
	}
	for name, test := range map[string]struct {
		levels []float64
		want   float64
	}{
		"nothing measured":     {nil, 0},
		"dark everywhere":      {levels(.12, .3), maxLight},
		"bright window":        {levels(.2, .8), 1.25},
		"window already white": {levels(.1, 1), 0},
		"already well exposed": {levels(.4, .7), 0},
	} {
		if got := lightFor(test.levels); got != test.want {
			t.Errorf("%s: %.2f instead of %.2f", name, got, test.want)
		}
	}
}
