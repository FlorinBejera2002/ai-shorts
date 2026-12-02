package processing

import (
	"math"
	"testing"
)

func near(t *testing.T, label string, got, want float64) {
	t.Helper()
	if math.Abs(got-want) > 1e-9 {
		t.Fatalf("%s: got %.3f, want %.3f", label, got, want)
	}
}

func TestClipEdgesTrimLeadingDeadAirToShortLeadIn(t *testing.T) {
	words := []Word{{"before", 8.5, 9}, {"Hook", 11.5, 12}, {"line.", 12.1, 12.6}}
	segments := []Segment{{10, 12.6}}
	fitClipEdges(segments, words, 60)
	near(t, "start", segments[0].Start, 11.38)
}

func TestClipEdgesLimitLeadingTrimWhenTranscriptMayMissWords(t *testing.T) {
	words := []Word{{"late", 14, 14.5}, {"words.", 14.6, 15}}
	segments := []Segment{{10, 15}}
	fitClipEdges(segments, words, 60)
	near(t, "start", segments[0].Start, 12)
}

func TestClipEdgesKeepAWordTheStartCutsThroughAndStayInsideItsPause(t *testing.T) {
	words := []Word{{"previous", 4.5, 4.95}, {"Opening", 5, 5.4}, {"word", 5.45, 5.8}}
	segments := []Segment{{5.2, 20}}
	fitClipEdges(segments, words, 60)
	// Pause before "Opening" is 0.05 s, so the lead-in is 60% of it.
	near(t, "start", segments[0].Start, 4.97)
	if segments[0].Start < words[0].End {
		t.Fatal("lead-in let the previous word in")
	}
}

func TestClipEdgesFinishTheLastWordWithATailThatStopsBeforeTheNextWord(t *testing.T) {
	words := []Word{{"final", 29.8, 30.3}, {"next", 30.4, 30.8}}
	segments := []Segment{{10, 30.1}}
	fitClipEdges(segments, words, 60)
	near(t, "end", segments[0].End, 30.37)
}

func TestClipEdgesTrimLongTrailingSilenceButKeepANaturalEnding(t *testing.T) {
	words := []Word{{"Done.", 24.5, 25}, {"later", 40, 40.5}}
	segments := []Segment{{10, 30}}
	fitClipEdges(segments, words, 60)
	near(t, "end", segments[0].End, 25.95)
}

func TestClipEdgesLeaveSegmentsWithoutSpeechUnchanged(t *testing.T) {
	segments := []Segment{{3, 9}}
	fitClipEdges(segments, []Word{{"elsewhere", 20, 21}}, 60)
	if segments[0] != (Segment{3, 9}) {
		t.Fatalf("changed a clip without speech: %#v", segments)
	}
}

func TestInternalCutsGetTailAndLeadInsidePausesWithoutOverlap(t *testing.T) {
	words := []Word{
		{"first", 1, 1.5}, {"idea.", 1.6, 2}, {"skipped", 2.5, 3},
		{"second", 6, 6.5}, {"idea.", 6.6, 7},
	}
	segments, decisions := PlanNaturalCuts([]Segment{{1, 2}, {6, 7}}, Transcript{Words: words}, 10)
	near(t, "tail", segments[0].End, 2.22)
	near(t, "lead-in", segments[1].Start, 5.88)
	if !silentWindow(2, segments[0].End, words) || !silentWindow(segments[1].Start, 6, words) {
		t.Fatal("padding made another word audible")
	}
	if !decisions[0].SpeechSafe {
		t.Fatalf("decision: %#v", decisions[0])
	}
}

func TestInternalPaddingNeverSharesSourceWithTheNextSelection(t *testing.T) {
	words := []Word{{"one", 1, 1.5}, {"two", 1.6, 2}}
	segments, _ := PlanNaturalCuts([]Segment{{0.9, 1.5}, {1.55, 2}}, Transcript{Words: words}, 10)
	if segments[0].End > segments[1].Start {
		t.Fatalf("duplicated source audio: %#v", segments)
	}
}

func TestClipEdgesDropAWordTheCutBarelyEntered(t *testing.T) {
	words := []Word{{"Slower", 25.02, 25.45}, {"first,", 25.45, 25.98}, {"then", 25.98, 26.25}, {"normal", 26.25, 26.83}}
	segments := []Segment{{10, 26}}
	fitClipEdges(segments, words, 60)
	near(t, "end", segments[0].End, 25.98)

	opening := []Segment{{25.4, 40}}
	fitClipEdges(opening, words, 60)
	near(t, "start", opening[0].Start, 25.45)
}
