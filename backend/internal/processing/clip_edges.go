package processing

import "math"

// Clip edges sit inside the pause around the speech they keep. Transcribed
// word ends tend to run early, so a cut placed exactly on a word edge clips
// its last consonant; a short lead-in and a longer tail, both kept inside the
// pause, avoid that without letting a neighbouring word in. Dead air before
// the first word is trimmed so the clip opens on its hook.
const (
	clipEdgeLeadIn        = .12 // most source time kept before the first word
	clipEdgeLeadShare     = .6  // share of the preceding pause the lead-in may use
	clipEdgeTail          = .35 // most source time kept after the clip's last word
	clipJoinTail          = .22 // most source time kept after a word at an internal cut
	clipEdgeTailShare     = .7  // share of the following pause a tail may use
	clipEdgeMaxTrim       = 2.0 // most leading silence removed, in case the transcript missed a word
	clipEdgeTailSlack     = .6  // trailing silence beyond the tail that is kept for a natural ending
	clipEdgeWordTolerance = .05
	clipEdgeWordReach     = .5 // most a boundary moves to keep a word it cuts through whole
)

// wordAround returns the index of the word that contains at, or -1.
func wordAround(at float64, words []Word) int {
	for i, word := range words {
		if word.Start+.001 < at && at < word.End-.001 {
			return i
		}
	}
	return -1
}

// firstWordFrom returns the first word that starts at or after at.
func firstWordFrom(at float64, words []Word) int {
	best := -1
	for i, word := range words {
		if word.Start >= at-clipEdgeWordTolerance && (best < 0 || word.Start < words[best].Start) {
			best = i
		}
	}
	return best
}

// lastWordUntil returns the last word that ends at or before at.
func lastWordUntil(at float64, words []Word) int {
	best := -1
	for i, word := range words {
		if word.End <= at+clipEdgeWordTolerance && (best < 0 || word.End > words[best].End) {
			best = i
		}
	}
	return best
}

// pauseBefore and pauseAfter measure the silence next to a word in the source.
func pauseBefore(index int, words []Word) float64 {
	gap := words[index].Start
	for _, word := range words {
		if word.End <= words[index].Start+.001 {
			gap = math.Min(gap, words[index].Start-word.End)
		}
	}
	return math.Max(0, gap)
}

func pauseAfter(index int, words []Word, duration float64) float64 {
	gap := duration - words[index].End
	for _, word := range words {
		if word.Start >= words[index].End-.001 {
			gap = math.Min(gap, word.Start-words[index].End)
		}
	}
	return math.Max(0, gap)
}

// clipStartInPause moves a clip's opening edge to just before its first word.
// It never moves later than the segment end allows, and never by more than
// clipEdgeMaxTrim of leading silence.
func clipStartInPause(segment Segment, words []Word) float64 {
	start := segment.Start
	if i := wordAround(start, words); i >= 0 {
		// Keep a word the cut is mostly past the start of; drop the tail end
		// of one that is nearly over, rather than open on a fragment.
		if keep := start - words[i].Start; keep <= words[i].End-start && keep <= clipEdgeWordReach {
			start = words[i].Start
		} else {
			start = words[i].End
		}
	}
	first := firstWordFrom(start, words)
	if first < 0 || words[first].Start >= segment.End {
		return segment.Start
	}
	lead := math.Min(clipEdgeLeadIn, clipEdgeLeadShare*pauseBefore(first, words))
	target := math.Max(0, words[first].Start-lead)
	if target < start {
		// Only widen into silence: the preceding word must stay out.
		return math.Max(target, start-clipEdgeLeadIn)
	}
	return math.Min(target, start+clipEdgeMaxTrim)
}

// clipEndInPause moves a clip's closing edge to just after its last word,
// keeping a natural tail and trimming long trailing silence.
func clipEndInPause(segment Segment, words []Word, duration float64) float64 {
	end, dropped := segment.End, false
	if i := wordAround(end, words); i >= 0 {
		// Finish a word the cut is mostly through; drop one it barely began,
		// rather than close on a fragment.
		if rest := words[i].End - end; rest <= end-words[i].Start && rest <= clipEdgeWordReach {
			end = words[i].End
		} else {
			end, dropped = words[i].Start, true
		}
	}
	last := lastWordUntil(end, words)
	if last < 0 || words[last].End <= segment.Start {
		return segment.End
	}
	tail := math.Min(clipEdgeTail, clipEdgeTailShare*pauseAfter(last, words, duration))
	target := math.Min(duration, words[last].End+tail)
	if target > end || dropped {
		return target
	}
	return math.Min(end, target+clipEdgeTailSlack)
}

// joinTail and joinLeadIn pad an internal cut that sits tight on a word edge.
// The padding stays inside the source pause and inside limit, so no other
// word becomes audible and adjacent selections never share source time.
func joinTail(end, limit float64, words []Word, duration float64) float64 {
	last := lastWordUntil(end, words)
	if last < 0 || end-words[last].End > clipEdgeWordTolerance {
		return end
	}
	padded := math.Min(words[last].End+math.Min(clipJoinTail, clipEdgeTailShare*pauseAfter(last, words, duration)), limit)
	if padded <= end || !silentWindow(end, padded, words) {
		return end
	}
	return padded
}

func joinLeadIn(start, limit float64, words []Word) float64 {
	first := firstWordFrom(start, words)
	if first < 0 || words[first].Start-start > clipEdgeWordTolerance {
		return start
	}
	padded := math.Max(words[first].Start-math.Min(clipEdgeLeadIn, clipEdgeLeadShare*pauseBefore(first, words)), limit)
	if padded >= start || !silentWindow(padded, start, words) {
		return start
	}
	return padded
}

// fitClipEdges applies the opening and closing rules to a planned clip.
func fitClipEdges(segments []Segment, words []Word, duration float64) {
	if len(segments) == 0 || len(words) == 0 {
		return
	}
	first, last := &segments[0], &segments[len(segments)-1]
	if start := clipStartInPause(*first, words); start < first.End-minimumSegmentDuration {
		first.Start = start
	}
	if end := clipEndInPause(*last, words, duration); end > last.Start+minimumSegmentDuration {
		last.End = end
	}
}
