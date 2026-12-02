package processing

import (
	"context"
	"encoding/binary"
	"math"
	"slices"
)

// Transcribed word ends often run 50–150 ms early, so a cut placed by the
// transcript alone can still clip a word's last sound. Each clip edge that
// sits on speech is therefore moved into the nearest real valley of the
// recording's level, and the edge words' timings follow it so captions match
// what is heard.
const (
	edgeLevelHop       = .01   // seconds per level frame
	edgeSearchAfter    = .3    // how far past a word's transcribed end a closing edge may move
	edgeSearchBefore   = .25   // how far before a word's transcribed start an opening edge may move
	edgeWordOverlap    = .08   // how far into a word's transcribed span a valley may lie
	edgeTightToWord    = .4    // an edge further than this from a word is already in a pause
	edgeQuietRange     = 8.0   // dB above the window's floor still counted as quiet
	edgeSilenceCeiling = -35.0 // a window whose floor is louder has no pause to find
	edgeQuietFrames    = 3     // shortest valley, so a consonant's closure is not taken for a pause
)

// edgeLevels returns frame levels in dBFS for [from, to), at edgeLevelHop.
type edgeLevels func(from, to float64) ([]float64, error)

// quietRuns returns the [start, end) times of each valley in levels.
func quietRuns(levels []float64, from float64) [][2]float64 {
	if len(levels) == 0 {
		return nil
	}
	floor := slices.Min(levels)
	if floor > edgeSilenceCeiling {
		return nil
	}
	threshold := floor + edgeQuietRange
	var runs [][2]float64
	begin := -1
	for i := 0; i <= len(levels); i++ {
		quiet := i < len(levels) && levels[i] <= threshold
		if quiet && begin < 0 {
			begin = i
		}
		if !quiet && begin >= 0 {
			if i-begin >= edgeQuietFrames {
				runs = append(runs, [2]float64{from + float64(begin)*edgeLevelHop, from + float64(i)*edgeLevelHop})
			}
			begin = -1
		}
	}
	return runs
}

func roundEdge(value float64) float64 { return math.Round(value*1000) / 1000 }

// refineEdgesByLevels moves speech edges into the recording's own pauses.
// Segments keep their order and never come to share source time; an edge
// without a clear valley nearby stays where the transcript put it.
func refineEdgesByLevels(segments []Segment, words []Word, duration float64, levels edgeLevels) ([]Segment, []Word) {
	result := slices.Clone(segments)
	adjusted := slices.Clone(words)
	for i := range result {
		s := &result[i]
		lower := 0.0
		if i > 0 && segments[i-1].End <= segments[i].Start {
			lower = result[i-1].End
		}
		if first := firstWordFrom(s.Start, adjusted); first >= 0 && adjusted[first].Start < s.End && adjusted[first].Start-s.Start <= edgeTightToWord {
			from := max(lower, s.Start-edgeSearchBefore, 0)
			to := adjusted[first].Start + edgeWordOverlap
			if frames, err := levels(from, to); err == nil {
				if runs := quietRuns(frames, from); len(runs) > 0 {
					run := runs[len(runs)-1]
					start := roundEdge(run[1] - min(clipEdgeLeadIn, (run[1]-run[0])/2))
					if start >= lower && start < s.End-minimumSegmentDuration {
						s.Start = start
						if adjusted[first].Start < start {
							adjusted[first].Start = start
						}
						for k := range adjusted {
							if k != first && adjusted[k].End > start && adjusted[k].Start < start && adjusted[k].End <= adjusted[first].End {
								adjusted[k].End = start
							}
						}
					}
				}
			}
		}
		upper := duration
		if i+1 < len(result) && segments[i].End <= segments[i+1].Start {
			upper = segments[i+1].Start
		}
		if last := lastWordUntil(s.End, adjusted); last >= 0 && adjusted[last].End > s.Start && s.End-adjusted[last].End <= edgeTightToWord {
			from := max(adjusted[last].End-edgeWordOverlap, s.Start)
			to := min(s.End+edgeSearchAfter, upper, adjusted[last].End+edgeSearchAfter)
			if to > from {
				if frames, err := levels(from, to); err == nil {
					if runs := quietRuns(frames, from); len(runs) > 0 {
						run := runs[0]
						end := roundEdge(run[0] + min(clipEdgeTail, (run[1]-run[0])/2))
						if end <= upper && end > s.Start+minimumSegmentDuration {
							s.End = end
							if adjusted[last].End < end {
								adjusted[last].End = end
							}
							for k := range adjusted {
								if k != last && adjusted[k].Start < end && adjusted[k].End > end && adjusted[k].Start >= adjusted[last].Start {
									adjusted[k].Start = end
								}
							}
						}
					}
				}
			}
		}
	}
	return result, adjusted
}

// pcmLevels converts 16-bit mono samples to frame levels in dBFS.
func pcmLevels(raw []byte, rate int) []float64 {
	size := int(float64(rate) * edgeLevelHop)
	var levels []float64
	for at := 0; (at+size)*2 <= len(raw); at += size {
		sum := 0.0
		for i := at; i < at+size; i++ {
			v := float64(int16(binary.LittleEndian.Uint16(raw[i*2:]))) / 32768
			sum += v * v
		}
		levels = append(levels, 20*math.Log10(math.Sqrt(sum/float64(size))+1e-9))
	}
	return levels
}

// refineEdgesByAudio reads the levels around each edge from the source.
func (p *Processor) refineEdgesByAudio(ctx context.Context, source string, segments []Segment, words []Word, duration float64) ([]Segment, []Word) {
	const rate = 16000
	return refineEdgesByLevels(segments, words, duration, func(from, to float64) ([]float64, error) {
		raw, err := run(ctx, "", p.cfg.FFmpegPath, "-nostdin", "-v", "error", "-ss", seconds(from), "-i", source, "-t", seconds(to-from), "-vn", "-ac", "1", "-ar", "16000", "-f", "s16le", "pipe:1")
		if err != nil {
			return nil, err
		}
		return pcmLevels(raw, rate), nil
	})
}
