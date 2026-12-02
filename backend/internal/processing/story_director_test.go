package processing

import (
	"context"
	"math"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"sneepcut/backend-go/internal/aiprovider"
	"sneepcut/backend-go/internal/story"
)

func directorTestSource(t *testing.T, p *Processor, dir, id string, order int, sound bool, size string, volume string) story.Asset {
	t.Helper()
	ctx := context.Background()
	file := filepath.Join(dir, id+".mp4")
	args := []string{"-f", "lavfi", "-i", "testsrc2=s=" + size + ":r=30"}
	if sound {
		// A quiet tone with short loud hits, like a ball game recorded from far away.
		args = append(args, "-f", "lavfi", "-i", "aevalsrc='"+volume+"*sin(2*PI*440*t)+0.5*lt(mod(t,1),0.004)*sin(2*PI*1500*t)':s=48000", "-c:a", "aac")
	}
	args = append(args, "-t", "4", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", file)
	if err := p.ffmpeg(ctx, dir, args...); err != nil {
		t.Fatal(err)
	}
	key := "sources/directed/" + id + ".mp4"
	if err := p.storage.Save(ctx, file, key, "video/mp4"); err != nil {
		t.Fatal(err)
	}
	asset, err := p.Inspect(ctx, key)
	if err != nil {
		t.Fatal(err)
	}
	asset.ID, asset.Order = id, order
	if _, err = p.prepareStoryProxy(ctx, dir, "directed", &asset, story.DefaultOptions()); err != nil {
		t.Fatal(err)
	}
	return asset
}

func TestDirectorWatchesOneReelAndDraftsKeepExactLength(t *testing.T) {
	p, _, dir := storyTestProcessor(t)
	ctx := context.Background()
	wide := directorTestSource(t, p, dir, "wide", 0, true, "640x360", "0.01")
	tall := directorTestSource(t, p, dir, "tall", 1, false, "360x640", "")
	request := story.Request{ID: "directed", Options: story.DefaultOptions(), Assets: []story.Asset{wide, tall}}
	labels := newDirectorLabels(request.Assets)
	parts, err := p.directorMedia(ctx, request, labels)
	if err != nil {
		t.Fatal(err)
	}
	if len(parts) != 1 || !strings.Contains(parts[0].Label, "S1 at 0.0 s; S2 at 4.0 s;") {
		t.Fatalf("reel listing: %+v", parts[0].Label)
	}
	duration := func(data []byte) float64 {
		file := filepath.Join(dir, "measured.mp4")
		if err := os.WriteFile(file, data, 0600); err != nil {
			t.Fatal(err)
		}
		info, err := p.probe(ctx, file)
		if err != nil || !info.Audio {
			t.Fatalf("unplayable media: %v %+v", err, info)
		}
		return info.Duration
	}
	if got := duration(parts[0].Data); math.Abs(got-8) > .15 {
		t.Fatalf("reel lasts %.3f s", got)
	}
	timeline := []story.Entry{
		{OutputIn: 0, OutputOut: 1.5, Video: story.Interval{SourceID: "wide", In: .5, Out: 2}, Audio: &story.Interval{SourceID: "wide", In: .5, Out: 2}, Framing: &story.Framing{FocusX: .9, FocusY: .5, Zoom: 1.2}},
		{OutputIn: 1.5, OutputOut: 2.5, Video: story.Interval{SourceID: "tall", In: 1, Out: 2}, Audio: &story.Interval{SourceID: "wide", In: 2, Out: 3}},
		{OutputIn: 2.5, OutputOut: 3.5, Video: story.Interval{SourceID: "tall", In: 2, Out: 3}},
	}
	drafts, err := p.draftMedia(ctx, request, []story.Version{{Timeline: timeline}, {Timeline: timeline[:1]}})
	if err != nil {
		t.Fatal(err)
	}
	if got := duration(drafts[0].Data); math.Abs(got-3.5) > .12 {
		t.Fatalf("draft lasts %.3f s", got)
	}
}

func TestQuietShotWithLoudPeaksReachesItsLevel(t *testing.T) {
	p, _, dir := storyTestProcessor(t)
	ctx := context.Background()
	asset := directorTestSource(t, p, dir, "match", 0, true, "320x180", "0.02")
	request := story.Request{ID: "directed", Options: story.DefaultOptions(), Assets: []story.Asset{asset}}
	interval := story.Interval{SourceID: "match", In: 0, Out: 3}
	levels, err := p.directedShotLevels(ctx, dir, request, []story.Entry{{OutputOut: 3, Video: interval, Audio: &interval}}, map[string]story.Asset{"match": asset})
	if err != nil {
		t.Fatal(err)
	}
	if levels[0].key == asset.Key || levels[0].volume != 1 {
		t.Fatalf("peaks kept the shot quiet: %+v", levels[0])
	}
	file, err := p.storyMaterialize(ctx, dir, levels[0].key)
	if err != nil {
		t.Fatal(err)
	}
	before, _ := p.measureClipLoudness(ctx, filepath.Join(dir, "match.mp4"), []Segment{{Start: 0, End: 3}})
	after, err := p.measureClipLoudness(ctx, file, []Segment{{Start: 0, End: 3}})
	if err != nil || after.Integrated < before.Integrated+8 || after.TruePeak > -.3 {
		t.Fatalf("mastered shot: before %+v after %+v %v", before, after, err)
	}
}

func TestShotGainSeparatesSpeechFromSurroundings(t *testing.T) {
	for _, test := range []struct {
		level          float64
		speech, spoken bool
		want           float64
	}{
		{-30, true, true, 16}, {-50.5, true, true, 0}, {-45, true, true, 20}, {-8, true, true, -6},
		{-12, false, true, -12}, {-40, false, true, 16}, {-25, false, false, 8}, {math.Inf(-1), false, false, 0},
	} {
		if got := shotGainDB(test.level, test.speech, test.spoken); got != test.want {
			t.Errorf("%+v: gain %.1f", test, got)
		}
	}
}

func TestFramingCropStaysInsideTheSourceWithTheOutputShape(t *testing.T) {
	source := story.Asset{Width: 1920, Height: 1080}
	if framingCrop(nil, source, 1080, 1920, 0) != nil {
		t.Fatal("a missing framing must keep the complete picture")
	}
	for _, framing := range []story.Framing{{FocusX: 0, FocusY: 0, Zoom: 1}, {FocusX: 1, FocusY: 1, Zoom: 1.6}, {FocusX: .84, FocusY: .54, Zoom: 1, EndZoom: 1.2}} {
		for _, progress := range []float64{0, .5, 1} {
			crop := framingCrop(&framing, source, 1080, 1920, progress)
			if crop.X < 0 || crop.Y < 0 || crop.X+crop.Width > 1920 || crop.Y+crop.Height > 1080 || math.Abs(crop.Width/crop.Height-1080.0/1920) > .001 {
				t.Fatalf("%+v at %.1f gives %+v", framing, progress, crop)
			}
		}
	}
	frames := framingKeyframes(&story.Framing{FocusX: .5, FocusY: .5, Zoom: 1, EndZoom: 1.2}, source, 1080, 1920, 2)
	if len(frames) != 59 || frames[58].Width >= frames[0].Width {
		t.Fatalf("push-in has %d steps", len(frames))
	}
	if framingKeyframes(&story.Framing{Zoom: 1.2}, source, 1080, 1920, 2) != nil {
		t.Fatal("a still framing needs no animation")
	}
}

func TestDirectorReplyUsesOnlyKnownFootage(t *testing.T) {
	labels := newDirectorLabels([]story.Asset{{ID: "first"}, {ID: "voice", Kind: "narration"}, {ID: "hidden", Include: "excluded"}, {ID: "second"}})
	edits, err := parseDirectorReply("```json\n"+`{"footage":"x","edits":[{"title":"A  title","shots":[{"source":"S2","in":1,"out":2,"role":"strange","cutaway":{"source":"S9","in":1}},{"source":"S7","in":0,"out":1}]},{"shots":[]}]}`+"\n```", labels)
	if err != nil || len(edits) != 1 || edits[0].Title != "A title" {
		t.Fatalf("%v %+v", err, edits)
	}
	if shots := edits[0].Shots; shots[0].SourceID != "second" || shots[0].Role != "evidence" || shots[0].Cutaway != nil || shots[1].SourceID != "" {
		t.Fatalf("%+v", shots)
	}
	if _, err = parseDirectorReply("no", labels); err == nil {
		t.Fatal("prose accepted as an edit")
	}
}

type slowDirector struct{ brief []bool }

func (d *slowDirector) ReviewMedia(ctx context.Context, _ string, _ []aiprovider.MediaPart) (string, error) {
	d.brief = append(d.brief, aiprovider.BriefThinking(ctx))
	if len(d.brief) == 1 {
		return "", aiprovider.ErrMediaTimeout
	}
	return `{"edits":[{"shots":[{"source":"S1","in":0,"out":1}]}]}`, nil
}

func (d *slowDirector) Generate(context.Context, string) (string, error) { return "", nil }

func TestDirectorThatRunsOutOfTimeLooksAgainBriefly(t *testing.T) {
	p, _, dir := storyTestProcessor(t)
	asset := directorTestSource(t, p, dir, "slow", 0, false, "320x180", "")
	director := &slowDirector{}
	p.ai = director
	edits, err := p.DirectStory(context.Background(), story.Request{ID: "directed", Options: story.DefaultOptions(), Assets: []story.Asset{asset}}, story.DirectorNotes{})
	if err != nil || len(edits) != 1 || len(director.brief) != 2 || director.brief[0] || !director.brief[1] {
		t.Fatalf("%v %+v %+v", err, edits, director.brief)
	}
}
