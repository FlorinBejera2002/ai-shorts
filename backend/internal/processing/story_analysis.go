package processing

import (
	"context"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"os"
	"path/filepath"
	"strings"

	"sneepcut/backend-go/internal/aiprovider"
	"sneepcut/backend-go/internal/story"
)

const storyMissingVADWarning = "Voice activity detection is unavailable. Automatic speech/captions were withheld; this source is visual-only until the speech detector is installed."

// Analyze persists immutable, source/settings-addressed artifacts. Retrying an
// editorial operation reuses the transcript and proxy without another ASR run.
func (p *Processor) Analyze(ctx context.Context, project string, asset story.Asset, options story.Options) (story.Asset, error) {
	musicOnly := story.UsesMusicOnlyAudio(options) && asset.Kind != "narration"
	if !musicOnly {
		bound, err := p.withNativeModels(ctx)
		if err != nil {
			return asset, err
		}
		p = bound
	}
	if asset.Kind == "narration" {
		return p.analyzeNarration(ctx, project, asset, options)
	}
	if !storyNamespace(project) || !storyNamespace(asset.ID) || len(asset.Hash) != 64 || !finite(asset.Duration) || asset.Duration <= 0 {
		return asset, errors.New("invalid story source")
	}
	// One line per source shows where analysis time goes on the live worker.
	timer, outcome := newStageTimer(), "failed"
	defer func() {
		timer.log("Story source analysis", "story_id", project, "source_id", asset.ID, "outcome", outcome,
			"source_seconds", asset.Duration, "width", asset.Width, "height", asset.Height, "video_codec", asset.VideoCodec,
			"speech_engine", p.storySpeechEngine())
	}()
	// Muting playback does not invalidate a previously verified transcript or
	// source catalog. Keep that evidence for later original-audio edits, without
	// requiring a speech model to be available for an inaudible soundtrack.
	if musicOnly && reusableMutedSourceAnalysis(asset) {
		if exists, err := p.storage.Exists(ctx, asset.ProxyKey); err == nil && exists {
			outcome = "reused"
			return story.ApplyTranscriptReviews(asset), nil
		}
	}
	dir, err := os.MkdirTemp(p.cfg.TempDir, "story-analysis-")
	if err != nil {
		return asset, storyWorkError("analysis")
	}
	defer os.RemoveAll(dir)
	digest := storyDigest([]any{story.AlgorithmVersion, asset.Hash, options.Language, p.storySpeechSignature(), storyModelSignature(p.storyVADModel()), options.Narration, "source-analysis-9"})
	if musicOnly {
		// A silent edit must never satisfy the speech-analysis cache when the
		// owner later asks to retain original audio.
		digest = storyDigest([]any{story.AlgorithmVersion, asset.Hash, "music-visual-analysis-1"})
	}
	prefix := "work/" + project + "/analysis/" + asset.ID + "/" + digest
	cacheKey := prefix + "/analysis.json"
	cacheFile := filepath.Join(dir, "analysis.json")
	if p.materialize(ctx, cacheKey, cacheFile) == nil {
		data, e := os.ReadFile(cacheFile)
		var cached story.Asset
		if e == nil && len(data) < 8<<20 && json.Unmarshal(data, &cached) == nil && cached.Hash == asset.Hash && cached.ID == asset.ID && cached.AnalysisVersion == digest {
			if exists, e := p.storage.Exists(ctx, cached.ProxyKey); e == nil && exists {
				// User overrides are not analysis inputs and must survive cache reuse.
				cached.Order, cached.Role, cached.Include, cached.Name = asset.Order, asset.Role, asset.Include, asset.Name
				cached.TranscriptReviews = asset.TranscriptReviews
				if musicOnly {
					cached.TranscriptProposals, cached.VoiceIntervals = asset.TranscriptProposals, asset.VoiceIntervals
				} else {
					cached, e = p.prepareStorySpeechCatalog(ctx, dir, cached, options)
					if e != nil {
						return asset, e
					}
				}
				// Semantic annotations live in the run checkpoint rather than the
				// immutable local-ASR cache. Retain only their permitted fields when
				// they still refer to the exact same local analysis and intervals.
				if asset.AnalysisVersion == cached.AnalysisVersion && asset.SemanticAnalysisVersion != "" {
					previous := map[string]story.Candidate{}
					for _, c := range asset.Candidates {
						previous[c.ID] = c
					}
					valid := len(previous) == len(cached.Candidates)
					for _, c := range cached.Candidates {
						old, ok := previous[c.ID]
						valid = valid && ok && old.SourceID == c.SourceID && old.In == c.In && old.Out == c.Out && old.Text == c.Text
					}
					if valid {
						cached.SemanticAnalysisVersion = asset.SemanticAnalysisVersion
						for i := range cached.Candidates {
							c := &cached.Candidates[i]
							old := previous[c.ID]
							c.Role, c.Idea, c.Reason = old.Role, old.Idea, old.Reason
							c.Dependencies = append([]string(nil), old.Dependencies...)
							c.Moment = cloneStoryVisualMoment(old.Moment)
						}
						for _, warning := range asset.Warnings {
							if !storyAnalysisWarning(warning) {
								cached.Warnings = appendStoryWarning(cached.Warnings, warning)
							}
						}
					}
				}
				timer.mark("cached_speech_timing")
				outcome = "cached"
				return cached, nil
			}
		}
	}
	timer.mark("cache_lookup")
	proxy, err := p.prepareStoryProxy(ctx, dir, project, &asset, options)
	if err != nil {
		return asset, err
	}
	timer.mark("proxy")
	info, err := p.probe(ctx, proxy)
	if err != nil || math.Abs(info.Duration-asset.Duration) > .12 {
		return asset, errors.New("source timestamps could not be normalized reliably")
	}
	asset.Mapping.NormalizedStart, asset.Mapping.Rate = 0, 1
	asset.Mapping.Duration = min(info.Duration, asset.Duration)
	asset.Picture = p.storyPicture(ctx, dir, proxy, info, asset)
	timer.mark("picture")
	asset.AnalysisVersion = digest
	asset.SemanticAnalysisVersion = ""
	resetStoryAnalysisWarnings(&asset)
	thumb := filepath.Join(dir, "thumbnail.jpg")
	thumbnailKey := strings.TrimSuffix(asset.ProxyKey, "/proxy.mp4") + "/thumbnail.jpg"
	asset.ThumbnailKey = ""
	if exists, _ := p.storage.Exists(ctx, thumbnailKey); exists {
		asset.ThumbnailKey = thumbnailKey
	} else if p.ffmpeg(ctx, dir, "-i", proxy, "-ss", seconds(min(.25, asset.Duration/2)), "-frames:v", "1", "-vf", "scale=320:-2", "-q:v", "3", thumb) == nil {
		if err = p.storySave(ctx, thumb, thumbnailKey, "image/jpeg"); err != nil {
			return asset, err
		}
		asset.ThumbnailKey = thumbnailKey
	}
	timer.mark("probe_thumbnail")
	qualityInfo := info
	if musicOnly {
		qualityInfo.Audio = false // Do not decode unused source audio for scoring.
	}
	audio, visual, err := p.storyQuality(ctx, dir, proxy, qualityInfo)
	if err != nil {
		return asset, err
	}
	timer.mark("quality")
	var transcript Transcript
	var preparedAudio storyPreparedAudio
	if !musicOnly && !options.Narration && info.Audio && audio > .01 {
		transcript, preparedAudio, err = p.transcribeStoryWithAudio(ctx, proxy, dir, options.Language, asset.Duration, asset.ProxyKey)
		if errors.Is(err, errSpeechDetectionUnavailable) {
			asset.Warnings = appendStoryWarning(asset.Warnings, storyMissingVADWarning)
		} else if err != nil && !errors.Is(err, errNoSpeech) {
			// Keep the provider's safe category, such as a spending limit, so the
			// person sees why it failed instead of a retry hint that cannot help.
			if safe := aiprovider.SafeFailure(err); safe != nil {
				return asset, fmt.Errorf("aligned transcription is unavailable: %w", safe)
			}
			return asset, errors.New("aligned transcription is unavailable; retry after the speech engine is ready")
		}
	}
	timer.mark("transcription")
	asset.Candidates = storyCandidates(asset, transcript, audio, visual)
	if options.Narration || musicOnly {
		asset.Candidates = narrationVisualWindows(asset, visual)
	}
	if stat, e := os.Stat(filepath.Join(dir, "transcript.json")); e == nil && stat.Size() < 8<<20 {
		if raw, e := os.ReadFile(filepath.Join(dir, "transcript.json")); e == nil {
			storyTranscriptConfidence(raw, asset.Candidates)
		}
	}
	if pcm, e := os.Open(filepath.Join(dir, "quality.pcm")); e == nil {
		for i := range asset.Candidates {
			candidate := &asset.Candidates[i]
			candidate.AudioScore = storyIntervalAudio(pcm, candidate.In, candidate.Out)
		}
		_ = pcm.Close()
	}
	// Owner edits are durable project state, never immutable raw-ASR cache data.
	rawAsset := asset
	rawAsset.TranscriptProposals, rawAsset.TranscriptReviews = nil, nil
	data, err := json.Marshal(rawAsset)
	if err != nil || os.WriteFile(cacheFile, data, 0600) != nil {
		return asset, storyWorkError("analysis checkpoint")
	}
	if err = p.storySave(ctx, cacheFile, cacheKey, "application/json"); err != nil {
		return asset, err
	}
	if musicOnly {
		outcome = "analyzed"
		return asset, nil
	}
	analyzed, err := p.prepareStorySpeechCatalogWithAudio(ctx, dir, asset, options, preparedAudio)
	timer.mark("speech_timing")
	if err == nil {
		outcome = "analyzed"
	}
	return analyzed, err
}

func reusableMutedSourceAnalysis(asset story.Asset) bool {
	if asset.AnalysisVersion == "" || asset.ProxyKey == "" || len(asset.Candidates) == 0 {
		return false
	}
	for _, candidate := range asset.Candidates {
		if candidate.SourceID != asset.ID || candidate.ID == "" || !finite(candidate.In) || !finite(candidate.Out) || candidate.In < 0 || candidate.Out <= candidate.In || candidate.Out > asset.Duration+.001 {
			return false
		}
	}
	return true
}

// Scores describe measured signal quality, not a claim of factual or semantic
// correctness. The planner keeps them separate and the media reviewer listens.
func (p *Processor) storyQuality(ctx context.Context, dir, file string, info probeInfo) (float64, float64, error) {
	pcm := filepath.Join(dir, "quality.pcm")
	raw := filepath.Join(dir, "quality.gray")
	// Decode the proxy once for both measurements. Each output retains its
	// original sampling settings; scores still describe the normalized media.
	args := []string{"-i", file}
	if info.Audio {
		args = append(args, "-map", "0:a:0", "-vn", "-ac", "1", "-ar", "8000", "-c:a", "pcm_s16le", "-f", "s16le", pcm)
	}
	// Round upward so subsecond reaction/B-roll sources still yield a frame.
	args = append(args, "-map", "0:v:0", "-an", "-vf", "fps=1:round=up,scale=48:28", "-pix_fmt", "gray", "-f", "rawvideo", raw)
	if p.ffmpeg(ctx, dir, args...) != nil {
		return 0, 0, storyWorkError("source quality analysis")
	}
	audio := 0.0
	if info.Audio {
		f, err := os.Open(pcm)
		if err != nil {
			return 0, 0, storyWorkError("audio analysis")
		}
		buffer := make([]byte, 16000)
		var energy, clipped, count float64
		for {
			n, e := f.Read(buffer)
			for i := 0; i+1 < n; i += 2 {
				v := float64(int16(binary.LittleEndian.Uint16(buffer[i:i+2]))) / 32768
				energy += v * v
				count++
				if math.Abs(v) > .99 {
					clipped++
				}
			}
			if e != nil {
				break
			}
			if ctx.Err() != nil {
				_ = f.Close()
				return 0, 0, ctx.Err()
			}
		}
		_ = f.Close()
		if count > 0 {
			rms := math.Sqrt(energy / count)
			if rms > .001 {
				audio = max(.05, min(1, rms/.08)) * (1 - min(.8, clipped/count*20))
			}
		}
	}
	f, err := os.Open(raw)
	if err != nil {
		return 0, 0, storyWorkError("image analysis")
	}
	defer f.Close()
	frame := make([]byte, 48*28)
	frames, score := 0, 0.0
	for {
		_, err = io.ReadFull(f, frame)
		if err == io.EOF {
			break
		}
		if err != nil {
			return 0, 0, storyWorkError("image analysis")
		}
		var mean, contrast float64
		for _, v := range frame {
			mean += float64(v) / float64(len(frame))
		}
		for _, v := range frame {
			contrast += math.Abs(float64(v)-mean) / float64(len(frame))
		}
		exposure := max(0, 1-math.Abs(mean-127)/127)
		score += .55*exposure + .45*min(1, contrast/40)
		frames++
	}
	if frames == 0 {
		return 0, 0, storyWorkError("image analysis")
	}
	return audio, score / float64(frames), nil
}

func storyCandidates(asset story.Asset, transcript Transcript, audio, visual float64) []story.Candidate {
	var groups [][]story.Word
	var current []story.Word
	for _, word := range transcript.Words {
		if strings.TrimSpace(word.Text) == "" {
			continue
		}
		if !finite(word.Start) || !finite(word.End) || word.Start < 0 || word.End <= word.Start || word.End > asset.Duration+.04 {
			continue
		}
		if len(current) > 0 && word.Start-current[len(current)-1].End > .75 {
			groups = append(groups, current)
			current = nil
		}
		current = append(current, story.Word{Text: word.Text, Start: word.Start, End: min(asset.Duration, word.End)})
		if strings.ContainsAny(strings.TrimSpace(word.Text[len(word.Text)-1:]), ".!?") {
			groups = append(groups, current)
			current = nil
		}
	}
	if len(current) > 0 {
		groups = append(groups, current)
	}
	result := make([]story.Candidate, 0, len(groups))
	for i, words := range groups {
		texts := make([]string, len(words))
		for j, word := range words {
			texts[j] = word.Text
		}
		start, end := max(0, words[0].Start-.12), min(asset.Duration, words[len(words)-1].End+.18)
		if i > 0 {
			start = max(start, groups[i-1][len(groups[i-1])-1].End)
		}
		if i+1 < len(groups) {
			end = min(end, groups[i+1][0].Start)
		}
		result = append(result, story.Candidate{ID: fmt.Sprintf("%s-s%d", asset.ID, i+1), SourceID: asset.ID, In: start, Out: end, Text: strings.Join(texts, " "), Words: words, Language: transcript.Language, Speaker: "unknown", Role: "a_roll", AudioScore: audio, VisualScore: visual, Confidence: 0, Reason: "Aligned source phrase with measured phrase audio level/clipping and source image exposure/contrast; ASR confidence is unavailable until token evidence is read, and speaker/meaning require actual media review."})
	}
	if len(result) == 0 {
		for start := 0.0; start < asset.Duration; start += 8 {
			result = append(result, story.Candidate{ID: fmt.Sprintf("%s-v%d", asset.ID, len(result)+1), SourceID: asset.ID, In: start, Out: min(asset.Duration, start+8), Words: []story.Word{}, Role: "b_roll", AudioScore: audio, VisualScore: visual, Confidence: .5, Reason: "Source has no reliable speech transcript; retain as a supporting visual pending relevance review."})
		}
	}
	return result
}

// Token confidence is evidence supplied by whisper.cpp, not a fabricated
// global confidence score. A weak negation or number remains visible through
// the minimum lexical-token probability; this is not a factual truth score.
func storyTranscriptConfidence(raw []byte, candidates []story.Candidate) {
	var doc struct {
		Transcription []struct {
			Offsets *struct{ From, To float64 }
			Tokens  []struct {
				Text        string
				Probability *float64 `json:"p"`
				Offsets     *struct{ From, To float64 }
			}
		}
	}
	if json.Unmarshal(raw, &doc) != nil {
		return
	}
	for i := range candidates {
		candidate := &candidates[i]
		if len(candidate.Words) == 0 {
			continue
		}
		minimum, count := 1.0, 0
		for _, segment := range doc.Transcription {
			lexical := 0
			for _, token := range segment.Tokens {
				if !strings.HasPrefix(token.Text, "[_") && storyLexicalToken(token.Text) {
					lexical++
				}
			}
			for _, token := range segment.Tokens {
				// Punctuation carries no spoken claim; its probability says
				// nothing about whether a word was heard correctly.
				if token.Probability == nil || strings.HasPrefix(token.Text, "[_") || !storyLexicalToken(token.Text) {
					continue
				}
				// A weak but plausible connective cannot change a statement's
				// meaning, so it does not withhold an otherwise confident phrase.
				// It must be a whole word (one lexical token in its -ml 1 segment).
				if lexical == 1 && storyNeutralConnective(token.Text, *token.Probability) {
					continue
				}
				// Segment offsets stay on the original clock even when VAD has
				// compacted token offsets. Each -sow -ml 1 segment is one word.
				clock := segment.Offsets
				if clock == nil {
					clock = token.Offsets
				}
				probability := *token.Probability
				if clock == nil || !finite(probability) || probability < 0 || probability > 1 || clock.From/1000 < candidate.In || clock.To/1000 > candidate.Out {
					continue
				}
				minimum = min(minimum, probability)
				count++
			}
		}
		if count > 0 {
			candidate.Confidence = minimum
			candidate.Reason = fmt.Sprintf("Complete aligned phrase; lowest lexical-token ASR probability %.3f. Audio score measures this phrase's level/clipping; visual score measures source exposure/contrast. Meaning and speaker require actual media review.", minimum)
		}
	}
}

func storyIntervalAudio(file *os.File, start, end float64) float64 {
	reader := io.NewSectionReader(file, int64(start*8000)*2, int64((end-start)*8000)*2)
	buffer := make([]byte, 8000)
	var energy, clipped, count float64
	for {
		n, err := reader.Read(buffer)
		for i := 0; i+1 < n; i += 2 {
			v := float64(int16(binary.LittleEndian.Uint16(buffer[i:i+2]))) / 32768
			energy += v * v
			count++
			if math.Abs(v) > .99 {
				clipped++
			}
		}
		if err != nil {
			break
		}
	}
	if count == 0 {
		return 0
	}
	rms := math.Sqrt(energy / count)
	if rms <= .001 {
		return 0
	}
	return max(.05, min(1, rms/.08)) * (1 - min(.8, clipped/count*20))
}
