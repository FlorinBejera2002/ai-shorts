// Package story defines source-backed editing contracts. AI can propose edits,
// but only validated source intervals can become executable timelines.
package story

import (
	"context"
	"sneepcut/backend-go/internal/audiocleanup"
	"sneepcut/backend-go/internal/captions"
	"time"
)

const AlgorithmVersion = "story-v1"

type budgetKey struct{}

// WithAIBudget carries a durable reservation hook through planning and media
// review so process restarts cannot silently reset the provider-call budget.
func WithAIBudget(ctx context.Context, reserve func(context.Context) error) context.Context {
	return context.WithValue(ctx, budgetKey{}, reserve)
}
func ReserveAICall(ctx context.Context) error {
	if reserve, ok := ctx.Value(budgetKey{}).(func(context.Context) error); ok {
		return reserve(ctx)
	}
	return ctx.Err()
}

type Limits struct {
	MaxFiles         int           `json:"max_files"` // Deprecated compatibility field; zero means resource budgets only.
	MaxFileBytes     int64         `json:"max_file_bytes"`
	MaxTotalBytes    int64         `json:"max_total_bytes"`
	MaxSourceSeconds float64       `json:"max_source_seconds"`
	MaxTotalSeconds  float64       `json:"max_total_seconds"`
	MaxRepairCycles  int           `json:"max_repair_cycles"`
	MaxAlternatives  int           `json:"max_alternatives"`
	MaxAICalls       int           `json:"max_ai_calls"`
	Timeout          time.Duration `json:"-"`
	// Sources analyzed at the same time in one run. One keeps the sequential
	// order; the worker configures more (see LimitsFromEnv).
	AnalysisWorkers  int           `json:"-"`
}

func DefaultLimits() Limits {
	return Limits{0, 2 << 30, 10 << 30, 900, 3600, 1, 2, 20, 2 * time.Hour, 1}
}

type Options struct {
	CaptionStyle           *captions.Style        `json:"caption_style,omitempty"`
	UseBrandKit            bool                   `json:"use_brand_kit,omitempty"`
	AudioCleanup           *audiocleanup.Settings `json:"audio_cleanup,omitempty"`
	Music                  *MusicSelection        `json:"music,omitempty"`
	Narration              bool                   `json:"narration,omitempty"`
	Brief                  string                 `json:"brief"`
	ClipCount              int                    `json:"clip_count"` // 0 = auto; otherwise 1..MaxClipCount clips from the footage
	TargetSeconds          int                    `json:"target_seconds"`
	AspectRatio            string                 `json:"aspect_ratio"`
	AspectRatioRevised     bool                   `json:"aspect_ratio_revised,omitempty"` // later explicit format choice supersedes original format wording
	DynamicRange           string                 `json:"dynamic_range,omitempty"`
	Language               string                 `json:"language"`
	Mode                   string                 `json:"mode"`
	PreserveOrder          bool                   `json:"preserve_order"`
	PreserveOriginalSpeech bool                   `json:"preserve_original_speech,omitempty"`
	Captions               bool                   `json:"captions"`
	CaptionMode            string                 `json:"caption_mode,omitempty"`         // all, selective, off; empty reads legacy captions
	CaptionModeRevised     bool                   `json:"caption_mode_revised,omitempty"` // later explicit style choice supersedes original caption wording
	SubtitleColor          string                 `json:"subtitle_color,omitempty"`
	SubtitlePosition       string                 `json:"subtitle_position,omitempty"`
	SubtitleFont           string                 `json:"subtitle_font,omitempty"`
	SubtitleSize           int                    `json:"subtitle_size,omitempty"`
	LogoResourceID         string                 `json:"logo_resource_id,omitempty"`
	LogoPosition           string                 `json:"logo_position,omitempty"`
	LogoOpacity            *float64               `json:"logo_opacity,omitempty"`
}

func DefaultOptions() Options {
	return Options{TargetSeconds: 45, AspectRatio: "9:16", Language: "auto", Mode: "smart", PreserveOrder: true}
}

type TimeMap struct {
	OriginalStart   float64 `json:"original_start"`
	NormalizedStart float64 `json:"normalized_start"`
	Duration        float64 `json:"duration"`
	Rate            float64 `json:"rate"`
	Method          string  `json:"method"`
}

type Asset struct {
	AudioCleanup            *audiocleanup.Derivative `json:"audio_cleanup,omitempty"`
	Kind                    string                   `json:"kind,omitempty"`
	ID                      string                   `json:"id"`
	Name                    string                   `json:"name"`
	Key                     string                   `json:"key"`
	Hash                    string                   `json:"hash"`
	Size                    int64                    `json:"size"`
	Duration                float64                  `json:"duration"`
	Width                   int                      `json:"width"`
	Height                  int                      `json:"height"`
	Picture                 *Picture                 `json:"picture,omitempty"`
	HasAudio                bool                     `json:"has_audio"`
	VideoCodec              string                   `json:"video_codec,omitempty"`
	AudioCodec              string                   `json:"audio_codec,omitempty"`
	ColorTransfer           string                   `json:"color_transfer,omitempty"`
	Order                   int                      `json:"order"`
	Role                    string                   `json:"role"`
	Include                 string                   `json:"include"` // auto, required, excluded
	// SceneID names the script scene this source was filmed for.
	SceneID                 string                   `json:"scene_id,omitempty"`
	// Take describes how the scene was filmed; it is set when the source is registered with a scene.
	Take                    *TakeMetadata            `json:"take,omitempty"`
	ProxyKey                string                   `json:"proxy_key,omitempty"`
	ThumbnailKey            string                   `json:"thumbnail_key,omitempty"`
	Mapping                 TimeMap                  `json:"mapping"`
	AnalysisVersion         string                   `json:"analysis_version,omitempty"`
	SemanticAnalysisVersion string                   `json:"semantic_analysis_version,omitempty"`
	Candidates              []Candidate              `json:"candidates,omitempty"`
	VoiceIntervals          []Interval               `json:"voice_intervals,omitempty"` // Measured voice activity in original source seconds, independent of transcript confidence.
	TranscriptProposals     []TranscriptProposal     `json:"transcript_proposals,omitempty"`
	// UnalignedWords were recognised with confidence, but their phrase did not fit
	// the measured voice exactly. They become captions only after proofreading.
	UnalignedWords    []Word             `json:"unaligned_words,omitempty"`
	TranscriptReviews []TranscriptReview `json:"transcript_reviews,omitempty"`
	Warnings                []string                 `json:"warnings,omitempty"`
}

// Picture is the part of a recording, in its own pixels, that shows something;
// the rest is black bars that were recorded into the file.
type Picture struct {
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	Width  float64 `json:"width"`
	Height float64 `json:"height"`
}

// VisiblePicture is the whole recording unless it carries black bars.
func (a Asset) VisiblePicture() Picture {
	if a.Picture != nil && a.Picture.Width > 0 && a.Picture.Height > 0 {
		return *a.Picture
	}
	return Picture{Width: float64(a.Width), Height: float64(a.Height)}
}

type Word struct {
	Text  string  `json:"text"`
	Start float64 `json:"start"`
	End   float64 `json:"end"`
}

type Candidate struct {
	Moment       *VisualMoment `json:"moment,omitempty"`
	ID           string        `json:"id"`
	SourceID     string        `json:"source_id"`
	In           float64       `json:"in"`
	Out          float64       `json:"out"`
	Text         string        `json:"text"`
	Words        []Word        `json:"words"`
	Language     string        `json:"language"`
	Speaker      string        `json:"speaker"`
	Role         string        `json:"role"`
	Idea         string        `json:"idea"`
	Dependencies []string      `json:"dependencies"`
	TakeGroup    string        `json:"take_group"`
	AudioScore   float64       `json:"audio_score"`
	VisualScore  float64       `json:"visual_score"`
	Confidence   float64       `json:"confidence"`
	Reason       string        `json:"reason"`
	// Proofread words were settled by listening to the cut, not by recognition alone.
	Proofread bool `json:"proofread,omitempty"`
}

type Block struct {
	MuteSourceAudio     bool      `json:"mute_source_audio,omitempty"`
	MusicWindow         *Interval `json:"music_window,omitempty"`
	Pace                *Interval `json:"pace,omitempty"` // Explicit Faster pace edit; source clock, no time stretching.
	Narration           *Interval `json:"narration,omitempty"`
	Visual              *Interval `json:"visual,omitempty"`
	ID                  string    `json:"id"`
	CandidateID         string    `json:"candidate_id"`
	IdentityReferenceID string    `json:"identity_reference_id,omitempty"`
	Role                string    `json:"role"`
	Reason              string    `json:"reason"`
	Alternatives        []string  `json:"alternatives"`
	BRollID             string    `json:"b_roll_id,omitempty"`
	Crop                string    `json:"crop"` // fit or track
	Locked              bool      `json:"locked"`
	LockText            bool      `json:"lock_text"`
	LockOrder           bool      `json:"lock_order"`
	LockCrop            bool      `json:"lock_crop"`
	// Directed edits only: a crop to the output shape, and the join into this
	// block ("cut" or "natural"; empty keeps the default treatment).
	Framing *Framing `json:"framing,omitempty"`
	Join    string   `json:"join,omitempty"`
	// Light brightens an underexposed shot: 1.4 shows it 40% brighter.
	Light float64 `json:"light,omitempty"`
}

type Plan struct {
	EditingBrief *EditingBrief `json:"editing_brief,omitempty"`
	Title        string        `json:"title"`
	Summary      string        `json:"summary"`
	Blocks       []Block       `json:"blocks"`
	Gaps         []string      `json:"gaps"`
	// Directed marks an edit made by watching the footage, cut inside phrases.
	Directed bool `json:"directed,omitempty"`
}

type Interval struct {
	SourceID string  `json:"source_id"`
	In       float64 `json:"in"`
	Out      float64 `json:"out"`
}

type Entry struct {
	TransitionSeconds float64   `json:"transition_seconds,omitempty"`
	BlockID           string    `json:"block_id"`
	CandidateID       string    `json:"candidate_id"`
	OutputIn          float64   `json:"output_in"`
	OutputOut         float64   `json:"output_out"`
	Video             Interval  `json:"video"`
	Audio             *Interval `json:"audio,omitempty"`
	Crop              string    `json:"crop"`
	Framing           *Framing  `json:"framing,omitempty"`
	Light             float64   `json:"light,omitempty"`
	Words             []Word    `json:"words"` // Output clock; source words remain in Candidate.
	Transition        string    `json:"transition"`
}

type Issue struct {
	ID          string   `json:"id"`
	Type        string   `json:"type"`
	Severity    string   `json:"severity"`
	Start       float64  `json:"start"`
	End         float64  `json:"end"`
	BlockID     string   `json:"block_id,omitempty"`
	SourceIDs   []string `json:"source_ids"`
	Evidence    string   `json:"evidence"`
	Confidence  float64  `json:"confidence"`
	Operation   string   `json:"operation,omitempty"`
	CandidateID string   `json:"candidate_id,omitempty"`
	Resolved    bool     `json:"resolved"`
	RepairNote  string   `json:"repair_note,omitempty"`
}

type Coverage struct {
	Plan           bool     `json:"plan"`
	File           bool     `json:"file"`
	Audio          bool     `json:"audio"`
	Visual         bool     `json:"visual"`
	Captions       bool     `json:"captions"`
	Semantics      bool     `json:"semantics"`
	SourceIdentity bool     `json:"source_identity"`
	Boundaries     bool     `json:"boundaries"`
	Incomplete     []string `json:"incomplete"`
}

type Report struct {
	Version  int      `json:"version"`
	Status   string   `json:"status"`
	Coverage Coverage `json:"coverage"`
	Issues   []Issue  `json:"issues"`
	// Quality is the reviewer's 1..100 craft score; zero means not scored.
	Quality int `json:"quality,omitempty"`
}

type Output struct {
	NativeTransitionVersion int          `json:"native_transition_version,omitempty"`
	StudioManualEdits       bool         `json:"studio_manual_edits,omitempty"`
	StudioTimeline          []Entry      `json:"studio_timeline,omitempty"`
	StudioArtifactID        string       `json:"studio_artifact_id,omitempty"`
	PreviewKey              string       `json:"preview_key,omitempty"`
	Music                   *MusicCredit `json:"music,omitempty"`
	CaptionMode             string       `json:"caption_mode,omitempty"`
	CaptionWarnings         []string     `json:"caption_warnings,omitempty"`
	CaptionedCandidateIDs   []string     `json:"captioned_candidate_ids,omitempty"`
	Key                     string       `json:"key"`
	ThumbnailKey            string       `json:"thumbnail_key"`
	Duration                float64      `json:"duration"`
	Size                    int64        `json:"size"`
	Resolution              string       `json:"resolution"`
	Captions                bool         `json:"captions"`
}

type Version struct {
	ClipID        string     `json:"clip_id,omitempty"`
	MusicSync     *MusicSync `json:"music_sync,omitempty"`
	RenderOptions *Options   `json:"render_options,omitempty"`
	Number        int        `json:"number"`
	Parent        int        `json:"parent"`
	Plan          Plan       `json:"plan"`
	Timeline      []Entry    `json:"timeline"`
	Output        Output     `json:"output"`
	// Outputs lists every clip of a multi-clip version; Outputs[0] mirrors Output.
	Outputs  []ClipOutput `json:"outputs,omitempty"`
	Report   Report       `json:"report"`
	Accepted bool         `json:"accepted"`
}

type Attempt struct {
	IssueID     string   `json:"issue_id"`
	Operation   string   `json:"operation"`
	BlockID     string   `json:"block_id"`
	CandidateID string   `json:"candidate_id"`
	Scope       []string `json:"scope"`
	Version     int      `json:"version"`
	Accepted    bool     `json:"accepted"`
	Reason      string   `json:"reason"`
}

type Request struct {
	StudioOutputIndex    int            `json:"-"`
	StudioBaseArtifactID string         `json:"studio_base_artifact_id,omitempty"`
	StudioOperationID    string         `json:"studio_operation_id,omitempty"`
	StudioSourceClipID   string         `json:"studio_source_clip_id,omitempty"`
	BrandSnapshot        map[string]any `json:"brand_snapshot,omitempty"`
	Music                *PreparedMusic `json:"-"`
	ID                   string         `json:"id"`
	UserID               string         `json:"user_id"`
	LogoKey              string         `json:"logo_key,omitempty"`
	Options              Options        `json:"options"`
	Assets               []Asset        `json:"assets"`
	Base                 *Version       `json:"base,omitempty"`
	Action               string         `json:"action,omitempty"`
	BlockID              string         `json:"block_id,omitempty"`
	CandidateID          string         `json:"candidate_id,omitempty"`
	VersionStart         int            `json:"version_start"`
	PreviousAttempts     []Attempt      `json:"previous_attempts,omitempty"`
}

type Result struct {
	Best     Version   `json:"best"`
	Attempts []Attempt `json:"attempts"`
	AICalls  int       `json:"ai_calls"`
}

// Media operates only on trusted, project-scoped assets, never URLs supplied by AI.
type Media interface {
	Inspect(context.Context, string) (Asset, error)
	Analyze(context.Context, string, Asset, Options) (Asset, error)
	RenderStory(context.Context, Request, Version) (Output, error)
	ReviewStory(context.Context, Request, Version) (Report, error)
}

type NarrationInspector interface {
	InspectNarration(context.Context, string) (Asset, error)
}

// SourceAnalyzer optionally enriches original source candidates with visual and
// contextual meaning. Implementations own content/model/settings cache checks
// and reserve a provider call only on an actual cache miss.
type SourceAnalyzer interface {
	AnalyzeStorySources(context.Context, []Asset, Options) ([]Asset, error)
}

// Checkpoints are fenced by the durable worker's lease. Losing ownership must
// cancel processing; accepted versions survive retries and failed repairs.
type Checkpoints interface {
	Progress(context.Context, string, string) error
	SaveAsset(context.Context, Asset) error
	SaveVersion(context.Context, Version) error
	SaveAttempt(context.Context, Attempt) error
}
