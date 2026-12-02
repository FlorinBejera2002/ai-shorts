package processing

import (
	"encoding/binary"
	"math"
	"testing"
)

// profile reads a level timeline: speech at -15 dBFS except the quiet spans.
func profile(quiet ...[2]float64) edgeLevels {
	return func(from, to float64) ([]float64, error) {
		var levels []float64
		for t := from; t < to-1e-9; t += edgeLevelHop {
			level := -15.0
			for _, q := range quiet {
				if t >= q[0]-1e-9 && t < q[1]-1e-9 {
					level = -50
				}
			}
			levels = append(levels, level)
		}
		return levels, nil
	}
}

func TestAudioEdgeFindsTheRealEndOfAWordTheTranscriptEndedEarly(t *testing.T) {
	// Measured on a real take: "first," is heard until 26.07 s, the
	// transcript ends it at 25.98 s and starts "then" there.
	words := []Word{{"Slower", 25.02, 25.45}, {"first,", 25.45, 25.98}, {"then", 25.98, 26.25}}
	segments, adjusted := refineEdgesByLevels([]Segment{{20, 25.98}}, words, 60, profile([2]float64{26.07, 26.11}))
	near(t, "end", segments[0].End, 26.09)
	near(t, "caption end", adjusted[1].End, 26.09)
	near(t, "next word", adjusted[2].Start, 26.09)
	if words[1].End != 25.98 {
		t.Fatal("mutated the source transcript")
	}
	if got := RemapWords(adjusted, segments, "cut", 0); len(got) != 2 || got[len(got)-1].Text != "first," {
		t.Fatalf("a fragment of the next word would be captioned: %#v", got)
	}
}

func TestAudioEdgeOpensInThePauseBeforeTheFirstSound(t *testing.T) {
	words := []Word{{"before", 9, 9.6}, {"Hook", 10, 10.4}}
	// Heard: silence 9.62–10.1, so the transcript starts "Hook" 0.1 s early.
	segments, adjusted := refineEdgesByLevels([]Segment{{9.88, 14}}, words, 60, profile([2]float64{9.62, 10.1}))
	near(t, "start", segments[0].Start, 9.96)
	near(t, "first word", adjusted[1].Start, 10)
}

func TestAudioEdgeKeepsTheTranscriptEdgeWithoutAClearPause(t *testing.T) {
	words := []Word{{"music", 4, 6}, {"over", 6, 8}}
	segments, adjusted := refineEdgesByLevels([]Segment{{4, 6}}, words, 60, profile())
	if segments[0] != (Segment{4, 6}) || adjusted[0] != words[0] || adjusted[1] != words[1] {
		t.Fatalf("moved an edge with no pause: %#v %#v", segments, adjusted)
	}
}

func TestAudioEdgeNeverReachesTheNextSelection(t *testing.T) {
	words := []Word{{"one", 1, 1.5}, {"two", 1.6, 2}}
	segments, _ := refineEdgesByLevels([]Segment{{.9, 1.5}, {1.55, 2}}, words, 10, profile([2]float64{1.5, 1.6}))
	if segments[0].End > segments[1].Start {
		t.Fatalf("duplicated source audio: %#v", segments)
	}
}

func TestPCMLevelsReadsFramesInDBFS(t *testing.T) {
	raw := make([]byte, 320*2)
	for i := 0; i < 160; i++ {
		binary.LittleEndian.PutUint16(raw[(160+i)*2:], uint16(int16(16384)))
	}
	levels := pcmLevels(raw, 16000)
	if len(levels) != 2 || levels[0] > -100 || math.Abs(levels[1]+6.02) > .01 {
		t.Fatalf("levels: %v", levels)
	}
}
