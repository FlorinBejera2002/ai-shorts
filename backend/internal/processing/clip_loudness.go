package processing

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"math"
	"os/exec"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Short-form platforms play speech at about -14 LUFS. A quieter clip sounds
// weak next to the posts around it, so a clip's own audio is set to that
// level through its track volume, which stays editable in Studio. The gain
// never pushes the true peak above -1 dBTP and stays inside Studio's range.
const (
	clipTargetLoudness  = -14.0 // LUFS, integrated
	clipTruePeakLimit   = -1.0  // dBTP
	clipMaxBoostDB      = 12.0  // Studio's MAX_AUDIO_GAIN_DB
	clipMaxCutDB        = -6.0
	clipGainDeadband    = .5 // dB not worth changing
	clipSilenceLoudness = -50.0
)

// clipLoudness is the measurement and decision stored with a rendered clip.
type clipLoudness struct {
	Integrated float64 `json:"integrated_lufs"`
	TruePeak   float64 `json:"true_peak_dbtp"`
	Target     float64 `json:"target_lufs"`
	GainDB     float64 `json:"gain_db"`
}

// loudnessGainDB returns the gain that brings speech to the target without
// clipping. Silence and unusable readings get no gain.
func loudnessGainDB(integrated, truePeak float64) float64 {
	if !finite(integrated) || integrated < clipSilenceLoudness {
		return 0
	}
	gain := clipTargetLoudness - integrated
	if finite(truePeak) {
		gain = math.Min(gain, clipTruePeakLimit-truePeak)
	}
	gain = math.Max(clipMaxCutDB, math.Min(clipMaxBoostDB, gain))
	if math.Abs(gain) < clipGainDeadband {
		return 0
	}
	return math.Round(gain*10) / 10
}

var (
	ebur128Integrated = regexp.MustCompile(`(?s)Integrated loudness:\s*I:\s*(-?[\d.]+|-inf)\s*LUFS`)
	ebur128TruePeak   = regexp.MustCompile(`(?s)True peak:\s*Peak:\s*(-?[\d.]+|-inf)\s*dBFS`)
)

// parseEbur128Summary reads FFmpeg ebur128's closing summary.
func parseEbur128Summary(log string) (integrated, truePeak float64, err error) {
	summary := log
	if at := strings.LastIndex(log, "Summary:"); at >= 0 {
		summary = log[at:]
	}
	value := func(pattern *regexp.Regexp) (float64, bool) {
		match := pattern.FindStringSubmatch(summary)
		if match == nil {
			return 0, false
		}
		if match[1] == "-inf" {
			return math.Inf(-1), true
		}
		number, e := strconv.ParseFloat(match[1], 64)
		return number, e == nil
	}
	integrated, ok := value(ebur128Integrated)
	if !ok {
		return 0, 0, errors.New("loudness summary unavailable")
	}
	truePeak, ok = value(ebur128TruePeak)
	if !ok {
		truePeak = math.NaN()
	}
	return integrated, truePeak, nil
}

// playedChannels folds surround recordings the way the exported stereo clip
// does. Their separate channels would measure several decibels too loud.
const playedChannels = "aformat=channel_layouts=mono|stereo"

// measureClipLoudness measures the selected source spans as one programme, as
// loud as they are heard: one channel plays from both sides.
func (p *Processor) measureClipLoudness(ctx context.Context, file string, segments []Segment) (clipLoudness, error) {
	if len(segments) == 0 {
		return clipLoudness{}, errors.New("no audio selected")
	}
	var graph strings.Builder
	for i, s := range segments {
		fmt.Fprintf(&graph, "[0:a:0]atrim=start=%s:end=%s,asetpts=PTS-STARTPTS[a%d];", seconds(s.Start), seconds(s.End), i)
	}
	for i := range segments {
		fmt.Fprintf(&graph, "[a%d]", i)
	}
	fmt.Fprintf(&graph, "concat=n=%d:v=0:a=1,"+playedChannels+",ebur128=peak=true:dualmono=true:framelog=verbose[out]", len(segments))
	ctx, cancel := context.WithTimeout(ctx, 2*time.Minute)
	defer cancel()
	cmd := exec.CommandContext(ctx, p.cfg.FFmpegPath, "-nostdin", "-hide_banner", "-nostats", "-vn", "-i", file, "-filter_complex", graph.String(), "-map", "[out]", "-f", "null", "-")
	cmd.WaitDelay = 5 * time.Second
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		if ctx.Err() != nil {
			return clipLoudness{}, ctx.Err()
		}
		return clipLoudness{}, fmt.Errorf("loudness measurement failed: %w", err)
	}
	integrated, truePeak, err := parseEbur128Summary(stderr.String())
	if err != nil {
		return clipLoudness{}, err
	}
	gain := loudnessGainDB(integrated, truePeak)
	// Metadata is JSON, which has no infinities: silence reads as the meter floor.
	return clipLoudness{Integrated: finiteOr(integrated, -70), TruePeak: finiteOr(truePeak, -70), Target: clipTargetLoudness, GainDB: gain}, nil
}

func finiteOr(value, fallback float64) float64 {
	if finite(value) {
		return value
	}
	return fallback
}

// applyClipLoudness sets every track of the clip's own audio to the gain.
func applyClipLoudness(plan *studioPlan, audioID string, gainDB float64) {
	if gainDB == 0 {
		return
	}
	volume := math.Round(math.Pow(10, gainDB/20)*1000) / 1000
	for i := range plan.Audio {
		if plan.Audio[i].AssetID == audioID {
			plan.Audio[i].Volume = volume
		}
	}
}
