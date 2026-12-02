package processing

import (
	"context"
	"math"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
)

func TestLoudnessGainBringsQuietSpeechToTargetWithoutClipping(t *testing.T) {
	cases := []struct {
		name                   string
		integrated, peak, want float64
	}{
		{"quiet phone recording", -24, -12, 10},
		{"limited by true peak", -20, -3, 2},
		{"beyond Studio's range", -40, -30, 12},
		{"loud source is turned down", -8, -.5, -6},
		{"already on target", -14.3, -2, 0},
		{"silence", math.Inf(-1), math.Inf(-1), 0},
		{"missing peak", -18, math.NaN(), 4},
	}
	for _, c := range cases {
		if got := loudnessGainDB(c.integrated, c.peak); math.Abs(got-c.want) > 1e-9 {
			t.Errorf("%s: gain %.2f, want %.2f", c.name, got, c.want)
		}
	}
}

func TestParseEbur128SummaryReadsTheClosingSummary(t *testing.T) {
	log := `[Parsed_ebur128_0 @ 0x1] t: 0.4  M: -30.1 S: -120.7  I: -31.0 LUFS
[Parsed_ebur128_0 @ 0x1] Summary:

  Integrated loudness:
    I:         -21.4 LUFS
    Threshold: -31.6 LUFS

  Loudness range:
    LRA:         5.2 LU

  True peak:
    Peak:       -4.3 dBFS`
	integrated, peak, err := parseEbur128Summary(log)
	if err != nil || integrated != -21.4 || peak != -4.3 {
		t.Fatalf("got %v %v %v", integrated, peak, err)
	}
	if _, _, err = parseEbur128Summary("no meter"); err == nil {
		t.Fatal("accepted a log without a summary")
	}
}

func TestApplyClipLoudnessSetsOnlyTheClipsOwnAudio(t *testing.T) {
	plan := studioPlan{Audio: []studioAudio{{ID: "a", AssetID: "speech", Volume: 1}, {ID: "b", AssetID: "speech", Volume: 1}, {ID: "m", AssetID: "music", Volume: .3}}}
	applyClipLoudness(&plan, "speech", 6)
	if plan.Audio[0].Volume != 1.995 || plan.Audio[1].Volume != 1.995 || plan.Audio[2].Volume != .3 {
		t.Fatalf("volumes: %#v", plan.Audio)
	}
}

func TestWindowedClipNormalizesEverySourceWindow(t *testing.T) {
	p, _, dir := storyTestProcessor(t)
	plan := captureStudioPlan(t, p)
	ctx := context.Background()
	source := storySource(t, p, dir, "windowed-loudness", "blue", 440)
	file := filepath.Join(dir, "large-source.mp4")
	if err := p.materialize(ctx, source.Key, file); err != nil {
		t.Fatal(err)
	}
	// Sparse padding exercises the real multi-window render path without a large download.
	if err := os.Truncate(file, studioWindowThreshold+1); err != nil {
		t.Fatal(err)
	}
	_, err := p.Render(ctx, RenderInput{
		UserID: studioTestOwner, Namespace: "windowed-loudness/clip",
		SourceKey: source.Key, SourcePath: file, PreserveGeometry: true,
		Segments: []Segment{{0, .6}, {1, 1.5}},
	})
	// The capture server intentionally rejects rendering after recording the submitted plan.
	if err == nil || len(plan.Audio) != 2 {
		t.Fatalf("expected a captured two-window plan: %v, %#v", err, plan.Audio)
	}
	if plan.Audio[0].AssetID == plan.Audio[1].AssetID {
		t.Fatal("fixture did not create separate source windows")
	}
	if plan.Audio[0].Volume <= 1 || plan.Audio[0].Volume != plan.Audio[1].Volume {
		t.Fatalf("loudness must cover both source windows: %#v", plan.Audio)
	}
}

func TestMeasureClipLoudnessOnRealAudio(t *testing.T) {
	if _, err := exec.LookPath("ffmpeg"); err != nil {
		t.Skip("requires real FFmpeg")
	}
	dir := t.TempDir()
	file := filepath.Join(dir, "tone.wav")
	// A quiet 1 kHz tone: below the target, with plenty of peak headroom.
	if out, err := exec.Command("ffmpeg", "-nostdin", "-v", "error", "-f", "lavfi", "-i", "sine=frequency=1000:sample_rate=48000:duration=6", "-af", "volume=-3dB", "-ac", "2", file).CombinedOutput(); err != nil {
		t.Fatalf("fixture: %v %s", err, out)
	}
	p := &Processor{cfg: Config{FFmpegPath: "ffmpeg"}}
	loudness, err := p.measureClipLoudness(context.Background(), file, []Segment{{.5, 2.5}, {3, 5.5}})
	if err != nil {
		t.Fatal(err)
	}
	if loudness.Integrated > -16 || loudness.Integrated < -30 || loudness.TruePeak > -15 || loudness.TruePeak < -30 {
		t.Fatalf("measurement: %#v", loudness)
	}
	if loudness.GainDB != loudnessGainDB(loudness.Integrated, loudness.TruePeak) || loudness.Integrated+loudness.GainDB > clipTargetLoudness+.1 {
		t.Fatalf("gain: %#v", loudness)
	}
}
