package story

import (
	"context"
	"errors"
	"math"
	"strings"
	"testing"
	"time"
)

// directedAsset is one talking shot with a long pause between two phrases and
// footage without speech after the fifth second.
func directedAsset(id string, order int) Asset {
	a := fixtureAsset()
	a.ID, a.Key, a.Order, a.Duration, a.HasAudio = id, "sources/"+id+".mp4", order, 12, true
	words := []Word{{"Salut", 1, 1.4}, {"la", 1.5, 1.6}, {"toți", 1.65, 2}, {"azi", 4, 4.3}, {"gătim", 4.4, 5}}
	a.Candidates = []Candidate{
		{ID: id + "-p1", SourceID: id, In: 1, Out: 2, Text: "Salut la toți", Words: words[:3], Role: "a_roll", Language: "ro", Speaker: "s", Confidence: .9},
		{ID: id + "-p2", SourceID: id, In: 4, Out: 5, Text: "azi gătim", Words: words[3:], Role: "a_roll", Language: "ro", Speaker: "s", Confidence: .9},
	}
	return a
}

func directedRequest() Request {
	req := fixtureRequest()
	req.Assets = []Asset{directedAsset("a", 0), directedAsset("b", 1)}
	return req
}

func TestDirectedCutsNeverSplitWords(t *testing.T) {
	words := SourceWords(directedAsset("a", 0))
	for _, window := range [][2]float64{{1.3, 4.35}, {.2, 1.55}, {1.45, 1.7}, {4.2, 11}, {2.1, 3.9}, {1.1, 1.15}} {
		in, out, spoken := snapShot(words, window[0], window[1], 12)
		kept := map[string]bool{}
		for _, word := range spoken {
			kept[word.Text] = true
		}
		for _, word := range words {
			inside := word.Start >= in-1e-9 && word.End <= out+1e-9
			outside := word.End <= in+1e-9 || word.Start >= out-1e-9
			if out > in && !inside && !outside {
				t.Fatalf("window %v became %.3f-%.3f and splits %q", window, in, out, word.Text)
			}
			if out > in && inside != kept[word.Text] {
				t.Fatalf("window %v hears %q without matching captions", window, word.Text)
			}
		}
	}
	if in, out, _ := snapShot(words, 3.2, 8, 12); in != 3.2 || out != 8 {
		t.Fatalf("deliberate silence around speech was trimmed to %.2f-%.2f", in, out)
	}
}

func TestCompileDirectedEditBuildsExecutableSourceBackedPlan(t *testing.T) {
	req := directedRequest()
	req.Options.PreserveOrder = true
	framing := &Framing{FocusX: .5, FocusY: .4, Zoom: 1}
	edit := DirectorEdit{Title: "Gătim", Shots: []DirectorShot{
		{SourceID: "b", In: 6, Out: 8, Role: "conclusion", Transition: "hard", Framing: &Framing{FocusX: 2, FocusY: math.NaN(), Zoom: 9}},
		{SourceID: "a", In: 1, Out: 2, Role: "hook", Framing: framing},
		{SourceID: "a", In: 4, Out: 5, Role: "context", Framing: framing},
		{SourceID: "a", In: 4.1, Out: 5, Role: "evidence"},
		{SourceID: "b", In: 1, Out: 2, Role: "evidence", Cutaway: &DirectorCutaway{SourceID: "a", In: 7}},
	}}
	plan, assets, err := CompileDirectedEdit(edit, req, nil)
	if err != nil {
		t.Fatal(err)
	}
	if len(plan.Blocks) != 4 || !plan.Directed {
		t.Fatalf("repeated shot survived or edit lost shots: %+v", plan.Blocks)
	}
	if issues := ValidatePlan(plan, assets, req.Options, nil); hasBlocking(issues) {
		t.Fatalf("compiled edit is not executable: %+v", issues)
	}
	timeline, err := BuildTimeline(plan, assets)
	if err != nil {
		t.Fatal(err)
	}
	if timeline[0].Video.SourceID != "a" || timeline[3].Video.SourceID != "b" {
		t.Fatal("source order was not preserved")
	}
	if timeline[1].Framing.Zoom != jumpCutZoom || timeline[0].Framing.Zoom != 1 || framing.Zoom != 1 {
		t.Fatalf("jump cut kept one framing: %+v %+v", timeline[0].Framing, timeline[1].Framing)
	}
	if cover := timeline[2]; cover.Video.SourceID != "a" || cover.Audio.SourceID != "b" || len(cover.Words) != 3 {
		t.Fatalf("cutaway lost the sound or words it covers: %+v", cover)
	}
	last := timeline[3]
	if last.Transition != "cut" || timeline[1].Transition != "natural" || last.Framing.Zoom != maxFramingZoom || last.Framing.FocusX != 1 || last.Framing.FocusY != .5 {
		t.Fatalf("join or framing was not normalized: %+v %+v", last, last.Framing)
	}
	if len(req.Assets[0].Candidates) != 2 {
		t.Fatal("compiling changed the saved source catalog")
	}
	if _, _, err = CompileDirectedEdit(DirectorEdit{Shots: []DirectorShot{{SourceID: "missing", In: 0, Out: 1}}}, req, nil); err == nil {
		t.Fatal("unknown footage was accepted")
	}
	if _, _, err = CompileDirectedEdit(DirectorEdit{Shots: []DirectorShot{{SourceID: "a", In: 1, Out: 2}}}, req, []Interval{{"a", 0, 3}}); err == nil {
		t.Fatal("footage used by another clip was repeated")
	}
}

type directingMedia struct {
	fakeMedia
	edits     [][]DirectorEdit
	notes     []DirectorNotes
	rendered  []Version
	choice    int
	quality   []int
	directErr error
	renderErr map[int]error // By render order.
}

func (m *directingMedia) DirectStory(ctx context.Context, _ Request, notes DirectorNotes) ([]DirectorEdit, error) {
	if err := ReserveAICall(ctx); err != nil {
		return nil, err
	}
	m.notes = append(m.notes, notes)
	if m.directErr != nil || len(m.edits) == 0 {
		return nil, errors.Join(m.directErr, errors.New("no edit"))
	}
	next := m.edits[0]
	m.edits = m.edits[1:]
	return next, nil
}

func (m *directingMedia) ChooseStoryDraft(ctx context.Context, _ Request, _ []Version) (DraftChoice, error) {
	return DraftChoice{Winner: m.choice}, ReserveAICall(ctx)
}

func (m *directingMedia) RenderStory(ctx context.Context, req Request, v Version) (Output, error) {
	m.rendered = append(m.rendered, v)
	if err := m.renderErr[len(m.rendered)]; err != nil {
		return Output{}, err
	}
	return m.fakeMedia.RenderStory(ctx, req, v)
}

func (m *directingMedia) ReviewStory(_ context.Context, _ Request, v Version) (Report, error) {
	report := readyReport(v.Number)
	report.Quality = 95
	if len(m.quality) > 0 {
		report.Quality, m.quality = m.quality[0], m.quality[1:]
	}
	if report.Quality < goodQuality {
		report.Issues = append(report.Issues, Issue{ID: "slow", Type: "pacing", Severity: "minor", End: .5, BlockID: v.Plan.Blocks[0].ID, Evidence: "The opening is slow.", Confidence: .9})
	}
	return report, nil
}

func directedShots(source string, windows ...[2]float64) []DirectorEdit {
	edit := DirectorEdit{Title: "Clip"}
	for _, window := range windows {
		edit.Shots = append(edit.Shots, DirectorShot{SourceID: source, In: window[0], Out: window[1], Role: "evidence"})
	}
	return []DirectorEdit{edit}
}

func TestAClipIsImprovedAutomaticallyOnce(t *testing.T) {
	media := &directingMedia{
		edits: [][]DirectorEdit{
			directedShots("a", [2]float64{1, 2}),
			directedShots("a", [2]float64{4, 6}),
			directedShots("b", [2]float64{4, 5}),
		},
		quality: []int{50, 60, 90},
	}
	result, err := New(media, &fakeGenerator{}, DefaultLimits()).Run(context.Background(), directedRequest(), &memoryCheckpoints{})
	if err != nil || len(media.rendered) != 2 || len(media.notes) != 2 || result.Best.Report.Quality != 60 {
		t.Fatalf("renders=%d directions=%d quality=%d err=%v", len(media.rendered), len(media.notes), result.Best.Report.Quality, err)
	}
}

func TestDirectorKeepsOnlyRevisionsTheReviewerPrefers(t *testing.T) {
	media := &directingMedia{
		choice: 1,
		edits: [][]DirectorEdit{
			append(directedShots("a", [2]float64{1, 2}), directedShots("a", [2]float64{4, 5})...),
			directedShots("a", [2]float64{4, 6}),
			directedShots("b", [2]float64{4, 5}),
		},
		quality: []int{60, 50, 90},
	}
	limits := DefaultLimits()
	limits.MaxRepairCycles = 2
	result, err := New(media, &fakeGenerator{}, limits).Run(context.Background(), directedRequest(), &memoryCheckpoints{})
	if err != nil {
		t.Fatal(err)
	}
	if len(media.rendered) != 3 || len(media.notes) != 3 {
		t.Fatalf("renders=%d directions=%d", len(media.rendered), len(media.notes))
	}
	if media.rendered[0].Timeline[0].Video.In < 3 {
		t.Fatal("the chosen draft was not the one rendered")
	}
	if media.notes[2].Rejected == "" || media.notes[2].Previous.Number != media.rendered[0].Number {
		t.Fatal("a rejected revision must leave the best clip as the starting point and explain why")
	}
	if result.Best.Report.Quality != 90 || result.Best.Timeline[0].Video.SourceID != "b" || len(result.Attempts) != 2 || result.Attempts[0].Accepted || !result.Attempts[1].Accepted {
		t.Fatalf("best=%+v attempts=%+v", result.Best.Report, result.Attempts)
	}
}

func TestUnavailableDirectorFallsBackToTranscriptPlanner(t *testing.T) {
	media := &directingMedia{directErr: errors.New("offline")}
	generator := &planningGenerator{plans: []string{proposal(fixturePlan())}}
	result, err := New(media, generator, DefaultLimits()).Run(context.Background(), fixtureRequest(), &memoryCheckpoints{})
	if err != nil || result.Best.Output.Key == "" || result.Best.Plan.Directed {
		t.Fatalf("fallback failed: %v %+v", err, result.Best.Plan)
	}
}

func TestEveryDirectedClipGetsItsOwnMomentsAndReview(t *testing.T) {
	media := &directingMedia{edits: [][]DirectorEdit{
		directedShots("a", [2]float64{1, 2}),
		directedShots("b", [2]float64{1, 2}),
		directedShots("b", [2]float64{4, 5}),
	}, quality: []int{95, 70, 92}}
	req := directedRequest()
	req.Options.ClipCount = 2
	result, err := New(media, &fakeGenerator{}, DefaultLimits()).Run(context.Background(), req, &memoryCheckpoints{})
	if err != nil {
		t.Fatal(err)
	}
	if len(result.Best.Outputs) != 2 || result.Best.Outputs[1].Index != 1 || result.Best.Outputs[1].ID != clipOutputID(result.Best.Number, 1) {
		t.Fatalf("outputs=%+v", result.Best.Outputs)
	}
	if len(media.notes) != 3 || len(media.notes[1].Avoid) != 1 || media.notes[1].Avoid[0].SourceID != "a" || len(media.notes[2].Findings) == 0 {
		t.Fatalf("the second clip was not kept distinct and revised: %+v", media.notes)
	}
	if len(result.Attempts) != 0 {
		t.Fatal("a sibling clip's revisions must not enter the primary clip's history")
	}
}

func TestUserRequestReturnsDirectedClipToItsDirector(t *testing.T) {
	media := &directingMedia{edits: [][]DirectorEdit{directedShots("a", [2]float64{1, 2}), directedShots("b", [2]float64{4, 5})}}
	req := directedRequest()
	first, err := New(media, &fakeGenerator{}, DefaultLimits()).Run(context.Background(), req, &memoryCheckpoints{})
	if err != nil {
		t.Fatal(err)
	}
	req.Base, req.Action, req.VersionStart = &first.Best, "improve_flow", 2
	second, err := New(media, &fakeGenerator{}, DefaultLimits()).Run(context.Background(), req, &memoryCheckpoints{})
	if err != nil || !second.Best.Plan.Directed || second.Best.Number != 2 || second.Best.Timeline[0].Video.SourceID != "b" {
		t.Fatalf("another version was not directed: %v %+v", err, second.Best)
	}
	if last := media.notes[len(media.notes)-1]; last.Previous == nil || last.Findings[0].Type != "user_request" {
		t.Fatalf("the director did not receive the request: %+v", last)
	}
	locked := first.Best
	locked.Plan = clonePlan(locked.Plan)
	locked.Plan.Blocks[0].Locked = true
	req.Base = &locked
	if canRedirect(req) {
		t.Fatal("a locked section must not be recut freely")
	}
}

func TestDirectedClipThatCannotBeRenderedFallsBackToPlanner(t *testing.T) {
	media := &directingMedia{edits: [][]DirectorEdit{directedShots("a", [2]float64{0, 1})}, renderErr: map[int]error{1: errors.New("crop failed")}}
	req := fixtureRequest()
	media.edits[0][0].Shots[0].SourceID = req.Assets[0].ID
	result, err := New(media, &planningGenerator{plans: []string{proposal(fixturePlan())}}, DefaultLimits()).Run(context.Background(), req, &memoryCheckpoints{})
	if err != nil || result.Best.Output.Key == "" || result.Best.Plan.Directed || len(media.rendered) < 2 {
		t.Fatalf("renders=%d err=%v plan=%+v", len(media.rendered), err, result.Best.Plan)
	}
}

type failingAttempts struct{ memoryCheckpoints }

func (c *failingAttempts) SaveAttempt(context.Context, Attempt) error {
	return errors.New("database is briefly away")
}

func TestFinishedClipSurvivesAFailedRevision(t *testing.T) {
	media := &directingMedia{edits: [][]DirectorEdit{directedShots("a", [2]float64{1, 2}), directedShots("b", [2]float64{4, 5})}, quality: []int{60}}
	result, err := New(media, &fakeGenerator{}, DefaultLimits()).Run(context.Background(), directedRequest(), &failingAttempts{})
	if err != nil || result.Best.Report.Quality != 60 || !result.Best.Accepted {
		t.Fatalf("%v %+v", err, result.Best.Report)
	}
}

type stalledRevision struct{ *directingMedia }

func (m stalledRevision) DirectStory(ctx context.Context, request Request, notes DirectorNotes) ([]DirectorEdit, error) {
	if notes.Previous != nil {
		<-ctx.Done()
		return nil, ctx.Err()
	}
	return m.directingMedia.DirectStory(ctx, request, notes)
}

func TestAStalledRevisionLeavesTimeToDeliverTheFinishedClip(t *testing.T) {
	media := stalledRevision{&directingMedia{edits: [][]DirectorEdit{directedShots("a", [2]float64{1, 2})}, quality: []int{60}}}
	ctx, cancel := context.WithTimeout(context.Background(), deliveryReserve+time.Second)
	defer cancel()
	result, err := New(media, &fakeGenerator{}, DefaultLimits()).Run(ctx, directedRequest(), &memoryCheckpoints{})
	if err != nil || ctx.Err() != nil || result.Best.Report.Quality != 60 || !result.Best.Accepted {
		t.Fatalf("%v %v %+v", err, ctx.Err(), result.Best.Report)
	}
}

func TestRevisionsLeaveTimeForTheOtherClips(t *testing.T) {
	state := &runState{deadline: time.Now().Add(30 * time.Minute), slowestRound: 10 * time.Minute}
	if !state.hasTimeFor(2) || state.hasTimeFor(3) {
		t.Fatal("rounds must fit the remaining time with a margin")
	}
	if state.deadline = (time.Time{}); !state.hasTimeFor(100) {
		t.Fatal("a run without a deadline is not limited")
	}
}

func TestOneMistypedShotDoesNotCostTheEdit(t *testing.T) {
	shot := func(id string, in, out float64) DirectorShot { return DirectorShot{SourceID: id, In: in, Out: out} }
	edit := DirectorEdit{Shots: []DirectorShot{shot("a", 1, 2), shot("a", 4, 5), shot("b", 1, 2), shot("", 1, 2)}}
	if plan, _, err := CompileDirectedEdit(edit, directedRequest(), nil); err != nil || len(plan.Blocks) != 3 {
		t.Fatalf("%v %+v", err, plan.Blocks)
	}
	edit.Shots[2].In = 99
	if _, _, err := CompileDirectedEdit(edit, directedRequest(), nil); err == nil {
		t.Fatal("an edit of footage that does not exist was accepted")
	}
}

func TestUncertainSpeechIsNeverCutAndNeedsAgreementForCaptions(t *testing.T) {
	req := directedRequest()
	a := &req.Assets[0]
	a.TranscriptProposals = []TranscriptProposal{{ID: "doubt", In: 6, Out: 7.5, Words: []Word{{"iar", 6.2, 6.4}, {"aici", 6.5, 7}}, TimingVerified: true}}
	edit := DirectorEdit{Shots: []DirectorShot{{SourceID: "a", In: 6.6, Out: 9}}}
	plan, assets, err := CompileDirectedEdit(edit, req, nil)
	if err != nil {
		t.Fatal(err)
	}
	cut := indexCandidates(assets)[plan.Blocks[0].CandidateID]
	if cut.In > 6.5 || cut.In < 6.4 || len(cut.Words) != 0 {
		t.Fatalf("uncertain speech was split or captioned: %+v", cut)
	}
}

type listeningMedia struct {
	directingMedia
	accounts []map[int]string
}

func (m *listeningMedia) ListenToStory(ctx context.Context, _ Request, _ Version, _ []int) ([]map[int]string, error) {
	return m.accounts, ReserveAICall(ctx)
}

func TestWrongCaptionsAreCorrectedWhereTwoAccountsAgree(t *testing.T) {
	media := &listeningMedia{accounts: []map[int]string{{0: "Salut la toată lumea!"}, {0: "salut la toată lumea"}}}
	media.edits = [][]DirectorEdit{directedShots("a", [2]float64{1, 3})}
	req := directedRequest()
	req.Options.CaptionMode = "all"
	req.Assets[0].VoiceIntervals = []Interval{{"a", .9, 2.4}}
	result, err := New(media, &fakeGenerator{}, DefaultLimits()).Run(context.Background(), req, &memoryCheckpoints{})
	if err != nil {
		t.Fatal(err)
	}
	words := result.Best.Timeline[0].Words
	if joinWords(words) != "Salut la toată lumea!" || result.AICalls < 2 {
		t.Fatalf("%+v calls=%d", words, result.AICalls)
	}
	for i, word := range words {
		if word.End <= word.Start || i > 0 && word.Start < words[i-1].End-1e-9 {
			t.Fatalf("words overlap: %+v", words)
		}
	}
}

func TestRecognisedSpeechSurvivesListenersWhoHearNothing(t *testing.T) {
	media := &listeningMedia{accounts: []map[int]string{{0: ""}, {0: ""}}}
	media.edits = [][]DirectorEdit{directedShots("a", [2]float64{1, 3})}
	req := directedRequest()
	req.Options.CaptionMode = "all"
	plan, assets, err := CompileDirectedEdit(media.edits[0][0], req, nil)
	if err != nil {
		t.Fatal(err)
	}
	want := indexCandidates(assets)[plan.Blocks[0].CandidateID].Text
	result, err := New(media, &fakeGenerator{}, DefaultLimits()).Run(context.Background(), req, &memoryCheckpoints{})
	if err != nil || want == "" || joinWords(result.Best.Timeline[0].Words) != want {
		t.Fatalf("%v want %q got %+v", err, want, result.Best.Timeline[0].Words)
	}
}

func TestConfidentWordsWithInexactTimingBecomeCaptions(t *testing.T) {
	media := &listeningMedia{accounts: []map[int]string{{0: "Look, Wikipedia as a model is a"}, {0: "Wikipedia's model is a great one."}}}
	media.edits = [][]DirectorEdit{directedShots("a", [2]float64{1, 3})}
	req := directedRequest()
	req.Options.CaptionMode = "all"
	asset := &req.Assets[0]
	for i := range asset.Candidates {
		asset.Candidates[i].Words, asset.Candidates[i].Text = nil, ""
	}
	for i, text := range []string{"Wikipedia", "as", "a", "model", "is", "a", "great", "one."} {
		asset.UnalignedWords = append(asset.UnalignedWords, Word{text, 1.1 + float64(i)*.2, 1.25 + float64(i)*.2})
	}
	result, err := New(media, &fakeGenerator{}, DefaultLimits()).Run(context.Background(), req, &memoryCheckpoints{})
	if err != nil || joinWords(result.Best.Timeline[0].Words) != "Wikipedia as a model is a great one." {
		t.Fatalf("%v %+v", err, result.Best.Timeline)
	}
	doubtful := *asset
	doubtful.TranscriptProposals = []TranscriptProposal{{Words: asset.UnalignedWords[3:4]}}
	if confirmedRecognition(doubtful, asset.UnalignedWords, []string{"Wikipedia's model is a great one."}) {
		t.Fatal("a doubtful word needs real agreement")
	}
}

func TestSpeechWrittenWithoutSpacesKeepsItsTimes(t *testing.T) {
	recognised := []Word{{"我们", 0, 1}, {"明天", .99, 2}, {"去", 2, 3}}
	if words, fits := timeSpeech([]string{"我们明天去。"}, recognised, Asset{}, 0, 3); !fits || len(words) != 3 || words[1].Start != .99 {
		t.Fatalf("%v %+v", fits, words)
	}
	if _, fits := timeSpeech([]string{"我们今天去"}, recognised, Asset{}, 0, 3); fits {
		t.Fatal("a whole sentence became one word")
	}
	if words, fits := timeSpeech([]string{"a", "b"}, []Word{{"a", 0, 1}, {"b", .99, 2}}, Asset{}, 0, 3); !fits || words[1].Start != 1 {
		t.Fatalf("overlap: %+v", words)
	}
}

func TestAgreedSpeech(t *testing.T) {
	recognised := []Word{{"Ce?", 1, 1.2}, {"Sardine", 1.3, 1.8}, {"în", 1.9, 2}, {"Dacă", 4, 4.2}, {"te", 4.25, 4.3}, {"uiți", 4.35, 4.7}}
	for name, test := range map[string]struct {
		heard []string
		want  string
		ok    bool
	}{
		"listeners agree":            {[]string{"Sardine în sos de tomate și dacă te uiți", "Sardine în sos de tomate, și dacă te uiți."}, "Sardine în sos de tomate și dacă te uiți", true},
		"one confirms recognition":   {[]string{"ce sardine în dacă te uiți", "altceva cu totul"}, "ce sardine în dacă te uiți", true},
		"nobody agrees":              {[]string{"unu doi trei", "patru cinci șase"}, "", false},
		"both hear silence":          {[]string{"", ""}, "", true},
		"a single different account": {[]string{"cu totul altceva"}, "", false},
	} {
		text, ok := agreedSpeech(recognised, test.heard)
		if ok != test.ok || strings.Join(text, " ") != test.want {
			t.Errorf("%s: %q %v", name, text, ok)
		}
	}
	asset := Asset{ID: "a", Duration: 10, VoiceIntervals: []Interval{{"a", 1, 3.6}, {"a", 3.9, 5}}}
	words, fits := timeSpeech(spokenTokens("Sardine în sos de tomate și dacă te uiți"), recognised, asset, .9, 5)
	if !fits || len(words) != 9 || words[0].Start != 1.3 || words[2].Start != 2 || words[5].End > 4 || words[6].Start != 4 {
		t.Fatalf("%+v", words)
	}
	if _, fits = timeSpeech(spokenTokens("Sardine în Dacă unu doi trei patru te uiți"), recognised, asset, .9, 5); fits {
		t.Fatal("words were squeezed into a gap nobody could say them in")
	}
}
