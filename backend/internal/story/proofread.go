package story

import (
	"context"
	"log/slog"
	"strings"
	"unicode"
)

// StoryListener writes down what is said in the numbered shots of a draft. Each
// returned map comes from a different listener and is keyed by shot index; a
// listener that could not answer is absent.
type StoryListener interface {
	ListenToStory(ctx context.Context, req Request, draft Version, shots []int) ([]map[int]string, error)
}

const (
	// Two accounts of one shot this similar describe the same words; the one
	// closer to the third account is used.
	similarSpeech = .85
	// Words that were recognised with confidence need only a listener who heard
	// about the same: models tidy up speech and drift at the edges of a shot.
	confirmedSpeech = .6
	// Nobody pronounces words faster than this; such text does not fit its gap.
	minSpokenWordSeconds = .05
	// Shorter voice activity is a breath or a syllable from another shot.
	minHeardVoiceSeconds = .3
)

// proofread settles the words of a draft before it is rendered. Recognition of a
// phone recording gets some words wrong, and a wrong caption is the most visible
// fault a clip can have. Words change only where two of three independent
// accounts agree: the recognition and two models that listen to the draft.
func (s *runState) proofread(ctx context.Context, draft directedDraft) directedDraft {
	listener, ok := s.builder.media.(StoryListener)
	if !ok || EffectiveCaptionMode(s.req.Options) == "off" || UsesMusicOnlyAudio(s.req.Options) {
		return draft
	}
	// Two listeners and the final review; a clip nobody reviewed is worse than an
	// uncorrected word.
	if s.budget.calls+3 > s.budget.max {
		return draft
	}
	// Cuts that an earlier version already uses keep its words.
	settled := indexCandidates(s.req.Assets)
	candidates, assets := map[string]*Candidate{}, map[string]Asset{}
	for i := range draft.assets {
		assets[draft.assets[i].ID] = draft.assets[i]
		for j := range draft.assets[i].Candidates {
			candidates[draft.assets[i].Candidates[j].ID] = &draft.assets[i].Candidates[j]
		}
	}
	var shots []int
	for i, entry := range draft.version.Timeline {
		candidate := candidates[entry.CandidateID]
		if candidate == nil || entry.Audio == nil {
			continue
		}
		if _, used := settled[candidate.ID]; used {
			continue
		}
		asset := assets[candidate.SourceID]
		if len(cutWords(SpokenWords(asset), candidate.In, candidate.Out)) > 0 || voiceSeconds(asset, candidate.In, candidate.Out) >= minHeardVoiceSeconds {
			shots = append(shots, i)
		}
	}
	if len(shots) == 0 {
		return draft
	}
	accounts, err := listener.ListenToStory(s.watching(ctx), s.req, Version{Plan: draft.version.Plan, Timeline: draft.version.Timeline}, shots)
	if err != nil || len(accounts) == 0 {
		slog.Warn("Story captions were not proofread", "story_id", s.req.ID, "error", err)
		return draft
	}
	changed := 0
	for _, shot := range shots {
		candidate := candidates[draft.version.Timeline[shot].CandidateID]
		asset := assets[candidate.SourceID]
		recognised := cutWords(SpokenWords(asset), candidate.In, candidate.Out)
		var heard []string
		for _, account := range accounts {
			if text, answered := account[shot]; answered {
				heard = append(heard, text)
			}
		}
		text, agreed := agreedSpeech(recognised, heard)
		if !agreed && confirmedRecognition(asset, recognised, heard) {
			text, agreed = spokenTokens(joinWords(recognised)), true
		}
		// Listeners may miss a quiet line; their silence does not outweigh words
		// that were recognised with confidence.
		if !agreed || len(text) == 0 && len(candidate.Words) > 0 {
			continue
		}
		words, fits := timeSpeech(text, recognised, asset, candidate.In, candidate.Out)
		if !fits {
			continue
		}
		before := candidate.Text
		candidate.Words, candidate.Text, candidate.Proofread = words, joinWords(words), true
		if len(words) > 0 {
			candidate.Role = "a_roll"
		}
		if spokenForm(before) != spokenForm(candidate.Text) {
			changed++
			slog.Info("Story caption corrected", "story_id", s.req.ID, "source_id", candidate.SourceID, "from", before, "to", candidate.Text)
		}
	}
	if timeline, e := BuildTimeline(draft.version.Plan, draft.assets); e == nil {
		draft.version.Timeline = timeline
	}
	slog.Info("Story captions proofread", "story_id", s.req.ID, "shots", len(shots), "corrected", changed, "listeners", len(accounts))
	return draft
}

// confirmedRecognition reports whether a listener supports words of which none
// was recognised with doubt.
func confirmedRecognition(asset Asset, recognised []Word, heard []string) bool {
	if len(recognised) == 0 {
		return false
	}
	for _, proposal := range asset.TranscriptProposals {
		if len(cutWords(proposal.Words, recognised[0].Start, recognised[len(recognised)-1].End)) > 0 {
			return false
		}
	}
	words := spokenTokens(joinWords(recognised))
	for _, text := range heard {
		if speechSimilarity(words, spokenTokens(text)) >= confirmedSpeech {
			return true
		}
	}
	return false
}

func voiceSeconds(asset Asset, in, out float64) float64 {
	total := 0.0
	for _, voice := range asset.VoiceIntervals {
		total += max(0, min(out, voice.Out)-max(in, voice.In))
	}
	return total
}

func joinWords(words []Word) string {
	text := make([]string, len(words))
	for i, word := range words {
		text[i] = strings.TrimSpace(word.Text)
	}
	return strings.Join(text, " ")
}

// spokenForm ignores case, punctuation and spacing.
func spokenForm(text string) string {
	return strings.Map(func(r rune) rune {
		if unicode.IsLetter(r) || unicode.IsDigit(r) || unicode.IsMark(r) {
			return unicode.ToLower(r)
		}
		return -1
	}, text)
}

func spokenTokens(text string) []string {
	var tokens []string
	for _, token := range strings.Fields(text) {
		if spokenForm(token) != "" {
			tokens = append(tokens, token)
		} else if len(tokens) > 0 {
			tokens[len(tokens)-1] += " " + token // A detached dash or dots.
		}
	}
	return tokens
}

// agreedSpeech picks the text that two of the accounts share.
func agreedSpeech(recognised []Word, heard []string) ([]string, bool) {
	accounts := make([][]string, 0, 3)
	for _, text := range heard {
		accounts = append(accounts, spokenTokens(text))
	}
	accounts = append(accounts, spokenTokens(joinWords(recognised)))
	best, left, right := 0.0, 0, 0
	for i := range accounts {
		for j := i + 1; j < len(accounts); j++ {
			if similarity := speechSimilarity(accounts[i], accounts[j]); similarity > best {
				best, left, right = similarity, i, j
			}
		}
	}
	if best < similarSpeech || left == right {
		return nil, false
	}
	if best < 1 {
		// They differ in a word or two: the remaining account decides.
		for third := range accounts {
			if third != left && third != right && speechSimilarity(accounts[right], accounts[third]) > speechSimilarity(accounts[left], accounts[third]) {
				return accounts[right], true
			}
		}
	}
	return accounts[left], true
}

func speechSimilarity(a, b []string) float64 {
	if spokenForm(strings.Join(a, "")) == spokenForm(strings.Join(b, "")) {
		return 1
	}
	if len(a) == 0 || len(b) == 0 {
		return 0
	}
	return min(.999, 2*float64(len(matchSpeech(a, b)))/float64(len(a)+len(b)))
}

// matchSpeech returns the longest common run of words as index pairs.
func matchSpeech(a, b []string) [][2]int {
	left, right := make([]string, len(a)), make([]string, len(b))
	for i := range a {
		left[i] = spokenForm(a[i])
	}
	for i := range b {
		right[i] = spokenForm(b[i])
	}
	length := make([][]int, len(a)+1)
	for i := range length {
		length[i] = make([]int, len(b)+1)
	}
	for i := len(a) - 1; i >= 0; i-- {
		for j := len(b) - 1; j >= 0; j-- {
			if left[i] == right[j] {
				length[i][j] = length[i+1][j+1] + 1
			} else {
				length[i][j] = max(length[i+1][j], length[i][j+1])
			}
		}
	}
	var pairs [][2]int
	for i, j := 0, 0; i < len(a) && j < len(b); {
		switch {
		case left[i] == right[j]:
			pairs = append(pairs, [2]int{i, j})
			i, j = i+1, j+1
		case length[i+1][j] >= length[i][j+1]:
			i++
		default:
			j++
		}
	}
	return pairs
}

// timeSpeech gives the agreed words their place in the source. Words that were
// recognised keep their measured time; others share the voice between them.
func timeSpeech(text []string, recognised []Word, asset Asset, in, out float64) ([]Word, bool) {
	original := make([]string, len(recognised))
	for i, word := range recognised {
		original[i] = word.Text
	}
	if len(text) != len(recognised) {
		if spokenForm(strings.Join(text, "")) == spokenForm(strings.Join(original, "")) {
			return recognised, true // The same words, only divided differently.
		}
		if strings.ContainsFunc(strings.Join(text, ""), writtenWithoutSpaces) {
			return nil, false // Without spaces there are no words to align.
		}
	}
	words := make([]Word, 0, len(text))
	nextText, nextWord, from := 0, 0, in
	place := func(untilText, untilWord int, until float64) bool {
		missing := text[nextText:untilText]
		if len(missing) == 0 {
			return true
		}
		need := minSpokenWordSeconds * float64(len(missing))
		start, end := from, until
		if replaced := recognised[nextWord:untilWord]; len(replaced) > 0 && replaced[len(replaced)-1].End-replaced[0].Start >= need*2 {
			start, end = max(start, replaced[0].Start), min(end, replaced[len(replaced)-1].End)
		} else {
			start, end = voiceBounds(asset, start, end)
		}
		if end-start < need {
			return false
		}
		size := 0
		for _, token := range missing {
			size += len([]rune(token)) + 1
		}
		for _, token := range missing {
			length := (end - start) * float64(len([]rune(token))+1) / float64(size)
			words = append(words, Word{Text: token, Start: start, End: start + length})
			start += length
		}
		return true
	}
	for _, pair := range matchSpeech(text, original) {
		anchor := recognised[pair[1]]
		if !place(pair[0], pair[1], anchor.Start) {
			return nil, false
		}
		start := max(from, anchor.Start) // Recognised words may overlap slightly.
		words = append(words, Word{Text: text[pair[0]], Start: start, End: max(start+.001, anchor.End)})
		nextText, nextWord, from = pair[0]+1, pair[1]+1, words[len(words)-1].End
	}
	return words, place(len(text), len(recognised), out)
}

func writtenWithoutSpaces(r rune) bool {
	return unicode.In(r, unicode.Han, unicode.Hiragana, unicode.Katakana, unicode.Thai, unicode.Lao, unicode.Khmer, unicode.Myanmar)
}

// voiceBounds narrows a gap to the measured voice inside it.
func voiceBounds(asset Asset, start, end float64) (float64, float64) {
	first, last := end, start
	for _, voice := range asset.VoiceIntervals {
		if from, to := max(start, voice.In), min(end, voice.Out); to > from {
			first, last = min(first, from), max(last, to)
		}
	}
	if last > first {
		return first, last
	}
	return start, end
}
