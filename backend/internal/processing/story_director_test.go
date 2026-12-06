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
	long := framingKeyframes(&story.Framing{FocusX: .5, FocusY: .5, Zoom: 1, EndZoom: 1.2}, source, 1080, 1920, 140)
	if len(long) > 3000 || long[len(long)-1].Time < 139 {
		t.Fatalf("a long push-in stops early: %d keyframes until %v", len(long), long[len(long)-1].Time)
	}
	if framingKeyframes(&story.Framing{Zoom: 1.2}, source, 1080, 1920, 2) != nil {
		t.Fatal("a still framing needs no animation")
	}
}

func TestDirectorReplyUsesOnlyKnownFootage(t *testing.T) {
	labels := newDirectorLabels([]story.Asset{{ID: "first"}, {ID: "voice", Kind: "narration"}, {ID: "hidden", Include: "excluded"}, {ID: "second"}})
	edits, _, err := parseDirectorReply("```json\n"+`{"footage":"x","edits":[{"title":"A  title","shots":[{"source":"S2","in":1,"out":2,"role":"strange","cutaway":{"source":"S9","in":1}},{"source":"S7","in":0,"out":1}]},{"shots":[]}]}`+"\n```", labels)
	if err != nil || len(edits) != 1 || edits[0].Title != "A title" {
		t.Fatalf("%v %+v", err, edits)
	}
	if shots := edits[0].Shots; shots[0].SourceID != "second" || shots[0].Role != "evidence" || shots[0].Cutaway != nil || shots[1].SourceID != "" {
		t.Fatalf("%+v", shots)
	}
	if _, _, err = parseDirectorReply("no", labels); err == nil {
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

func TestShotsShowWholeActions(t *testing.T) {
	labels := newDirectorLabels([]story.Asset{{ID: "game", Duration: 10}, {ID: "talk", Duration: 30}})
	actions := []directorAction{{Source: "S1", Start: 2, End: 8.5}}
	left, right := &story.Framing{FocusX: .15, Zoom: 1}, &story.Framing{FocusX: .85, Zoom: 1}
	shots := keepActionsWhole([]story.DirectorShot{
		{SourceID: "game", In: 0, Out: 2.1, Framing: left}, // The preparation before the serve.
		{SourceID: "game", In: 3, Out: 5, Framing: left},
		{SourceID: "game", In: 5, Out: 7, Framing: right},
		{SourceID: "talk", In: 4, Out: 9, Framing: left},
	}, actions, labels)
	if len(shots) != 3 || shots[0].Out != 2 || shots[1].In != 2 || shots[1].Out != 8.5 || shots[1].Framing != nil {
		t.Fatalf("the rally was divided: %+v", shots)
	}
	if shots[2].In != 4 || shots[2].Out != 9 || shots[2].Framing != left {
		t.Fatalf("other footage changed: %+v", shots[2])
	}
}

type timingDirector struct {
	stills []string
	reply  string
}

func (d *timingDirector) ReviewMedia(_ context.Context, _ string, parts []aiprovider.MediaPart) (string, error) {
	for _, part := range parts {
		d.stills = append(d.stills, part.Label)
	}
	return d.reply, nil
}

func TestActionLimitsAreReadFromCloseStills(t *testing.T) {
	p, _, dir := storyTestProcessor(t)
	asset := directorTestSource(t, p, dir, "rally", 0, false, "320x180", "")
	labels := newDirectorLabels([]story.Asset{asset})
	request := story.Request{ID: "directed"}
	edits := []story.DirectorEdit{{Shots: []story.DirectorShot{{SourceID: "rally", In: 1, Out: 2}}}}
	actions := []directorAction{{Source: "S1", Start: 1, End: 2, What: "rally"}, {Source: "S1", Start: 3.5, End: 4}, {Source: "S1", Start: 0, End: 60}}
	director := &timingDirector{reply: `{"actions":[{"action":1,"start":0.75,"end":2.8}]}`}
	timed := p.timedActions(context.Background(), request, director, edits, actions, labels)
	if len(timed) != 1 || math.Abs(timed[0].Start-.5) > .001 || timed[0].End != asset.Duration {
		t.Fatalf("limits: %+v", timed)
	}
	if len(director.stills) < 15 || director.stills[0] != "ACTION 1, second 0.00 (rally)" {
		t.Fatalf("stills: %q", director.stills)
	}
	seen := len(director.stills)
	if p.timedActions(context.Background(), request, director, edits, actions, labels); len(director.stills) != seen {
		t.Fatal("the same action was timed twice")
	}
	// An unusable answer keeps the first estimate with a wider margin.
	director.reply = "no"
	actions[0].Start, actions[0].End = .5, 1.5
	if timed = p.timedActions(context.Background(), request, director, edits, actions, labels); len(timed) != 1 || math.Abs(timed[0].End-2.4) > .001 {
		t.Fatalf("fallback limits: %+v", timed)
	}
}

func TestActionsInsideActionsAndCutaways(t *testing.T) {
	outer := outermostActions([]directorAction{{Source: "S1", Start: 4, End: 12}, {Source: "S1", Start: 6, End: 7}, {Source: "S2", Start: 6, End: 7}, {Source: "S1", Start: 4, End: 12}})
	if len(outer) != 2 || outer[0].End != 12 || outer[1].Source != "S2" {
		t.Fatalf("%+v", outer)
	}
	labels := newDirectorLabels([]story.Asset{{ID: "game", Duration: 20}})
	cover := &story.DirectorCutaway{SourceID: "game", In: 15}
	shots := keepActionsWhole([]story.DirectorShot{
		{SourceID: "game", In: 4, Out: 6, Cutaway: cover},
		{SourceID: "game", In: 6.5, Out: 9},
		{SourceID: "game", In: 5.1, Out: 5.3},
	}, outer[:1], labels)
	if len(shots) != 1 || shots[0].In != 4 || shots[0].Out != 12 || shots[0].Cutaway != nil {
		t.Fatalf("%+v", shots)
	}
	heard := []directorAction{{Source: "S1", Start: 4, End: 12, Heard: true}}
	if shots = keepActionsWhole([]story.DirectorShot{{SourceID: "game", In: 4, Out: 6, Cutaway: cover}}, heard, labels); shots[0].Out != 12 || shots[0].Cutaway == nil {
		t.Fatalf("a picture may cover what is only heard: %+v", shots)
	}
	long := withinLength([]story.DirectorShot{{Out: 8}, {Out: 3}, {Out: 7}, {Out: 4}}, 16)
	if len(long) != 3 || long[0].Out != 8 || long[2].Out != 4 {
		t.Fatalf("%+v", long)
	}
}

func TestHeardActionsAreNotTimedFromPictures(t *testing.T) {
	p, _, _ := storyTestProcessor(t)
	labels := newDirectorLabels([]story.Asset{{ID: "joke", Duration: 30}})
	edits := []story.DirectorEdit{{Shots: []story.DirectorShot{{SourceID: "joke", In: 10, Out: 14}}}}
	director := &timingDirector{}
	timed := p.timedActions(context.Background(), story.Request{ID: "directed"}, director, edits, []directorAction{{Source: "S1", Start: 10, End: 15, Heard: true}}, labels)
	if len(timed) != 1 || math.Abs(timed[0].End-15.3) > .001 || len(director.stills) != 0 {
		t.Fatalf("%+v %q", timed, director.stills)
	}
}

type hearingReviewer struct{ reply string }

func (r hearingReviewer) ReviewMedia(context.Context, string, []aiprovider.MediaPart) (string, error) {
	return r.reply, nil
}

func (r hearingReviewer) Generate(context.Context, string) (string, error) { return "", nil }

func TestListenersReportOnlyTheShotsTheyWereAskedAbout(t *testing.T) {
	p, _, dir := storyTestProcessor(t)
	asset := directorTestSource(t, p, dir, "talk", 0, true, "320x180", "0.1")
	p.ai = hearingReviewer{`{"shots":[{"shot":1,"text":" Bună  ziua "},{"shot":2,"text":"x"}]}`}
	draft := story.Version{Timeline: []story.Entry{{Video: story.Interval{SourceID: "talk", In: 0, Out: 1}, Audio: &story.Interval{SourceID: "talk", In: 0, Out: 1}, OutputOut: 1}}}
	accounts, err := p.ListenToStory(context.Background(), story.Request{ID: "directed", Options: story.DefaultOptions(), Assets: []story.Asset{asset}}, draft, []int{0})
	if err != nil || len(accounts) != 2 || len(accounts[0]) != 1 || accounts[0][0] != "Bună ziua" {
		t.Fatalf("%v %+v", err, accounts)
	}
}

func TestCaptionWarningsConcernOnlyTheEdit(t *testing.T) {
	asset := story.Asset{ID: "car", Candidates: []story.Candidate{{ID: "cut"}}, TranscriptProposals: []story.TranscriptProposal{{Words: []story.Word{{Text: "Iar", Start: 6.9, End: 7}}}}}
	timeline := []story.Entry{{CandidateID: "cut", Audio: &story.Interval{SourceID: "car", In: 6, Out: 9}}}
	if !storyCaptionsIncomplete(asset, timeline) {
		t.Fatal("a missing caption was not reported")
	}
	asset.Candidates[0].Proofread = true
	if storyCaptionsIncomplete(asset, timeline) {
		t.Fatal("proofread speech was reported")
	}
	asset.Candidates[0].Proofread, timeline[0].Audio.In = false, 8
	if storyCaptionsIncomplete(asset, timeline) {
		t.Fatal("a doubt outside the edit was reported")
	}
}

func TestSoundlessClipGetsASilentTrack(t *testing.T) {
	p, _, dir := storyTestProcessor(t)
	ctx := context.Background()
	asset := directorTestSource(t, p, dir, "drone", 0, false, "320x180", "")
	file, err := p.withSilentTrack(ctx, dir, filepath.Join(dir, "drone.mp4"))
	if err != nil {
		t.Fatal(err)
	}
	info, err := p.probe(ctx, file)
	if err != nil || !info.Audio || math.Abs(info.Duration-asset.Duration) > .05 || p.decodeStory(ctx, file) != nil {
		t.Fatalf("%v %+v", err, info)
	}
	if !silentStory(story.Request{Assets: []story.Asset{asset}}) || silentStory(story.Request{Assets: []story.Asset{asset, {HasAudio: true}}}) {
		t.Fatal("soundless footage was not recognised")
	}
}

func TestPartialFramingShowsMoreThanAFullCrop(t *testing.T) {
	wide := story.Asset{Width: 1920, Height: 1080}
	square := framingCrop(&story.Framing{FocusX: .3, FocusY: .5, Zoom: .5625}, wide, 1080, 1920, 0)
	if square == nil || math.Abs(square.Width-1080) > 1 || math.Abs(square.Height-1080) > 1 || math.Abs(square.X-36) > 1 {
		t.Fatalf("%+v", square)
	}
	if framingFills(&story.Framing{Zoom: .5625}) || !framingFills(&story.Framing{Zoom: 1}) {
		t.Fatal("a partial framing needs its blurred background")
	}
	tall := story.Asset{Width: 1080, Height: 1920}
	if whole := framingCrop(&story.Framing{FocusX: .5, FocusY: .5, Zoom: .6}, tall, 1080, 1920, 0); whole == nil || whole.Width != 1080 || whole.Height != 1920 {
		t.Fatalf("%+v", whole)
	}
}

func TestRecordedBlackBarsAreCutOff(t *testing.T) {
	p, _, dir := storyTestProcessor(t)
	ctx := context.Background()
	asset := directorTestSource(t, p, dir, "bars", 0, false, "640x360", "")
	if picture := analysedPicture(t, p, dir, asset); picture != nil {
		t.Fatalf("a full picture was cut: %+v", picture)
	}
	file := filepath.Join(dir, "barred.mp4")
	if err := p.ffmpeg(ctx, dir, "-i", filepath.Join(dir, "bars.mp4"), "-vf", "pad=640:480:0:60", "-c:v", "libx264", "-pix_fmt", "yuv420p", file); err != nil {
		t.Fatal(err)
	}
	if err := p.storage.Save(ctx, file, "sources/directed/barred.mp4", "video/mp4"); err != nil {
		t.Fatal(err)
	}
	barred, err := p.Inspect(ctx, "sources/directed/barred.mp4")
	if err != nil {
		t.Fatal(err)
	}
	barred.ID = "barred"
	if _, err = p.prepareStoryProxy(ctx, dir, "directed", &barred, story.DefaultOptions()); err != nil {
		t.Fatal(err)
	}
	barred.Picture = analysedPicture(t, p, dir, barred)
	if barred.Picture == nil || math.Abs(barred.Picture.Y-62) > 3 || math.Abs(barred.Picture.Height-356) > 6 || barred.Picture.Width != 640 {
		t.Fatalf("%+v", barred.Picture)
	}
	inside := func(crop *studioCrop) bool {
		return crop != nil && crop.Y >= barred.Picture.Y-.01 && crop.Y+crop.Height <= barred.Picture.Y+barred.Picture.Height+.01
	}
	for _, framing := range []*story.Framing{nil, {FocusX: .5, FocusY: 0, Zoom: 1}, {FocusX: 1, FocusY: 1, Zoom: .6}, {FocusX: .5, FocusY: 1, Zoom: 1.3}} {
		if crop := framingCrop(framing, barred, 1080, 1920, 0); !inside(crop) {
			t.Fatalf("%+v shows the bars: %+v", framing, crop)
		}
	}
	if framingFills(nil) {
		t.Fatal("a complete picture does not fill a vertical clip")
	}
}

func analysedPicture(t *testing.T, p *Processor, dir string, asset story.Asset) *story.Picture {
	t.Helper()
	proxy, err := p.storyMaterialize(context.Background(), dir, asset.ProxyKey)
	if err != nil {
		t.Fatal(err)
	}
	info, err := p.probe(context.Background(), proxy)
	if err != nil {
		t.Fatal(err)
	}
	return p.storyPicture(context.Background(), dir, proxy, info, asset)
}

func TestDarkFootageIsNotMistakenForBlackBars(t *testing.T) {
	for name, test := range map[string]struct {
		boxes []pictureBox
		ok    bool
	}{
		"bars and one black frame's worth of detail": {[]pictureBox{{0, 60, 640, 420}, {0, 60, 640, 420}, {200, 90, 400, 300}}, true},
		"narrow edge on one side":                    {[]pictureBox{{0, 0, 638, 476}}, true},
		"night sky above a street":                   {[]pictureBox{{0, 200, 640, 480}, {0, 200, 640, 480}}, false},
		"somebody walking on a dark stage":           {[]pictureBox{{100, 100, 300, 400}, {200, 90, 400, 400}, {340, 100, 540, 390}}, false},
		"whole picture":                              {[]pictureBox{{0, 0, 640, 480}}, false},
		"nothing but black":                          {nil, false},
	} {
		if _, ok := steadyPicture(test.boxes, 640, 480); ok != test.ok {
			t.Errorf("%s: %v", name, ok)
		}
	}
}
