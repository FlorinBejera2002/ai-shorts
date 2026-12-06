package processing

import (
	"context"
	"errors"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"strings"

	"sneepcut/backend-go/internal/aiprovider"
	"sneepcut/backend-go/internal/story"
)

const (
	directorReelBytes      = 10 << 20
	directorReelMaxSeconds = 1200.0
	directorReelAudioKbps  = 32
	directorReelMaxKbps    = 320
	directorReelSide       = 448
	directorLongFrames     = 240
	draftBytes             = 10 << 20
	draftShortSide         = 288
	draftFPS               = 15
)

// directorMedia is everything the editor watches. Normal projects become one
// reel with each source's own clock burned in; a provider that samples frames
// can still read exact source seconds from them. Longer footage falls back to
// evenly spaced stills next to the transcript.
func (p *Processor) directorMedia(ctx context.Context, request story.Request, labels directorLabels) ([]aiprovider.MediaPart, error) {
	dir, err := os.MkdirTemp(p.cfg.TempDir, "story-director-")
	if err != nil {
		return nil, errors.New("footage preparation workspace is unavailable")
	}
	defer os.RemoveAll(dir)
	total := 0.0
	for _, asset := range labels.sources {
		total += asset.Duration
	}
	if total > directorReelMaxSeconds {
		return p.directorStills(ctx, dir, labels, total)
	}
	identity := []any{"director-reel-2"}
	for _, asset := range labels.sources {
		identity = append(identity, asset.ID, asset.ProxyKey, asset.Picture)
	}
	key := "work/" + request.ID + "/director/" + storyDigest(identity) + ".mp4"
	reel := filepath.Join(dir, "reel.mp4")
	if p.materialize(ctx, key, reel) != nil {
		if err = p.buildDirectorReel(ctx, dir, reel, labels, total); err != nil {
			return nil, err
		}
		if err = p.storySave(ctx, reel, key, "video/mp4"); err != nil {
			return nil, err
		}
	}
	data, err := os.ReadFile(reel)
	if err != nil {
		return nil, err
	}
	var order strings.Builder
	at := 0.0
	for _, asset := range labels.sources {
		fmt.Fprintf(&order, " %s at %.1f s;", labels.label[asset.ID], at)
		at += asset.Duration
	}
	parts := []aiprovider.MediaPart{{MIME: "video/mp4", Data: data, Label: "ALL SOURCE FOOTAGE, one source after another, with its sound. The yellow text in each frame is the source name and the seconds inside that source: use those seconds for in and out, not the position in this reel. Sources begin in the reel at:" + order.String()}}
	return parts, aiprovider.ValidateMedia(parts)
}

func (p *Processor) buildDirectorReel(ctx context.Context, dir, reel string, labels directorLabels, total float64) error {
	kbps := min(directorReelMaxKbps, int(directorReelBytes*8/1000/total*.9)-directorReelAudioKbps)
	list := filepath.Join(dir, "reel.txt")
	var files strings.Builder
	for i, asset := range labels.sources {
		source, err := p.storyMaterialize(ctx, dir, asset.ProxyKey)
		if err != nil {
			return err
		}
		text := filepath.Join(dir, fmt.Sprintf("label-%d.txt", i))
		if err = os.WriteFile(text, []byte(labels.label[asset.ID]+" %{eif:trunc(t):d}.%{eif:mod(trunc(t*10),10):d}"), 0600); err != nil {
			return err
		}
		part := filepath.Join(dir, fmt.Sprintf("part-%d.mp4", i))
		picture := pictureFilter(asset) + fmt.Sprintf("scale=%[1]d:%[1]d:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=%[1]d:%[1]d:(ow-iw)/2:(oh-ih)/2,fps=5,setsar=1", directorReelSide)
		clock := fmt.Sprintf(",drawtext=textfile=%s:fontsize=26:fontcolor=yellow:box=1:boxcolor=black@0.7:boxborderw=5:x=6:y=6", filepath.Base(text))
		args := func(filter string) []string {
			args := []string{"-i", source}
			audio := "0:a:0"
			if !asset.HasAudio {
				args, audio = append(args, "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono"), "1:a:0"
			}
			// Equal, exact part lengths keep the reel clock true to the listing.
			return append(args, "-map", "0:v:0", "-map", audio, "-vf", filter+",tpad=stop_mode=clone:stop_duration=2", "-af", "apad", "-t", seconds(asset.Duration),
				"-c:v", "libx264", "-preset", "veryfast", "-crf", "27", "-maxrate", fmt.Sprintf("%dk", kbps), "-bufsize", fmt.Sprintf("%dk", kbps*2), "-g", "25", "-pix_fmt", "yuv420p",
				"-c:a", "aac", "-b:a", fmt.Sprintf("%dk", directorReelAudioKbps), "-ac", "1", "-ar", "24000", "-video_track_timescale", "15360", part)
		}
		if p.ffmpeg(ctx, dir, args(picture+clock)...) != nil {
			if ctx.Err() != nil {
				return ctx.Err()
			}
			return errors.New("source footage could not be prepared for the editor")
		}
		fmt.Fprintf(&files, "file '%s'\n", filepath.Base(part))
	}
	if err := os.WriteFile(list, []byte(files.String()), 0600); err != nil {
		return err
	}
	if p.ffmpeg(ctx, dir, "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", reel) != nil {
		return errors.New("source footage could not be joined for the editor")
	}
	return nil
}

func (p *Processor) directorStills(ctx context.Context, dir string, labels directorLabels, total float64) ([]aiprovider.MediaPart, error) {
	step := max(1, total/directorLongFrames)
	// Every source gets a still, so many short ones need a wider step, and more
	// sources than stills are sampled evenly.
	count := func() (frames int) {
		for _, asset := range labels.sources {
			frames += max(1, int(math.Ceil((asset.Duration-min(step, asset.Duration)/2)/step)))
		}
		return frames
	}
	for count() > directorLongFrames && step < total {
		step *= 1.1
	}
	sources := labels.sources
	if len(sources) > directorLongFrames {
		sources = make([]story.Asset, directorLongFrames)
		for i := range sources {
			sources[i] = labels.sources[i*len(labels.sources)/directorLongFrames]
		}
	}
	parts, _, _, err := p.storySemanticFrames(ctx, dir, sources, false, func(asset story.Asset) []int {
		var frames []int
		for at := min(step, asset.Duration) / 2; at < asset.Duration; at += step {
			frames = append(frames, int(at*30))
		}
		return frames
	})
	if err != nil {
		return nil, err
	}
	for i := range parts {
		label, _, _ := strings.Cut(parts[i].Label, "; candidate intervals")
		parts[i].Label = labels.text(label)
	}
	if len(parts) > 0 {
		parts[0].Label = fmt.Sprintf("The footage is too long to attach as video. These are still pictures about %.0f seconds apart, WITHOUT sound: you cannot watch or listen, so rely on the transcript for what is said and choose mostly spoken moments. Never assume what happens between two stills, and list no actions. ", step) + parts[0].Label
	}
	return parts, nil
}

// draftMedia cuts each proposal from the working proxies with FFmpeg. Drafts
// are judged for story, rhythm and framing only, so no Studio render is needed.
func (p *Processor) draftMedia(ctx context.Context, request story.Request, drafts []story.Version) ([]aiprovider.MediaPart, error) {
	dir, err := os.MkdirTemp(p.cfg.TempDir, "story-drafts-")
	if err != nil {
		return nil, errors.New("draft workspace is unavailable")
	}
	defer os.RemoveAll(dir)
	width, height, err := dimensions(1080, 1920, request.Options.AspectRatio)
	if err != nil {
		return nil, err
	}
	scale := float64(draftShortSide) / float64(min(width, height))
	width, height = int(float64(width)*scale)/2*2, int(float64(height)*scale)/2*2
	assets := map[string]story.Asset{}
	for _, asset := range request.Assets {
		assets[asset.ID] = asset
	}
	var parts []aiprovider.MediaPart
	for i, draft := range drafts {
		file := filepath.Join(dir, fmt.Sprintf("draft-%d.mp4", i))
		if err = p.renderDraft(ctx, dir, file, draft.Timeline, assets, width, height, draftBytes/len(drafts)); err != nil {
			return nil, err
		}
		data, e := os.ReadFile(file)
		if e != nil {
			return nil, e
		}
		parts = append(parts, aiprovider.MediaPart{MIME: "video/mp4", Data: data, Label: fmt.Sprintf("Draft %c", 'A'+i)})
	}
	return parts, aiprovider.ValidateMedia(parts)
}

func (p *Processor) renderDraft(ctx context.Context, dir, file string, timeline []story.Entry, assets map[string]story.Asset, width, height, budget int) error {
	if len(timeline) == 0 {
		return errors.New("empty draft")
	}
	var args []string
	var graph, joins strings.Builder
	input := 0
	open := func(interval story.Interval) (int, error) {
		path, err := p.storyMaterialize(ctx, dir, assets[interval.SourceID].ProxyKey)
		if err != nil {
			return 0, err
		}
		args = append(args, "-ss", seconds(interval.In), "-t", seconds(interval.Out-interval.In), "-i", path)
		input++
		return input - 1, nil
	}
	for i, entry := range timeline {
		length := seconds(entry.OutputOut - entry.OutputIn)
		video, err := open(entry.Video)
		if err != nil {
			return err
		}
		source := assets[entry.Video.SourceID]
		fitted := fmt.Sprintf("scale=%d:%d:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=%d:%d:(ow-iw)/2:(oh-ih)/2", width, height, width, height)
		picture := fitted
		if crop := framingCrop(entry.Framing, source, width, height, 0); crop != nil {
			picture = cropFilter(*crop, source)
			if framingFills(entry.Framing) {
				picture += fmt.Sprintf("scale=%d:%d", width, height)
			} else {
				picture += fitted
			}
		}
		fmt.Fprintf(&graph, "[%d:v:0]%s,setsar=1,fps=%d,tpad=stop_mode=clone:stop_duration=1,trim=duration=%s,setpts=PTS-STARTPTS[v%d];", video, picture, draftFPS, length, i)
		if entry.Audio != nil && assets[entry.Audio.SourceID].HasAudio {
			audio := video
			if *entry.Audio != entry.Video {
				if audio, err = open(*entry.Audio); err != nil {
					return err
				}
			}
			fmt.Fprintf(&graph, "[%d:a:0]aresample=24000,aformat=channel_layouts=mono,apad,atrim=duration=%s,asetpts=PTS-STARTPTS[a%d];", audio, length, i)
		} else {
			fmt.Fprintf(&graph, "anullsrc=r=24000:cl=mono,atrim=duration=%s[a%d];", length, i)
		}
		fmt.Fprintf(&joins, "[v%d][a%d]", i, i)
	}
	duration := timeline[len(timeline)-1].OutputOut
	kbps := min(600, int(float64(budget)*8/1000/duration*.85)-48)
	fmt.Fprintf(&graph, "%sconcat=n=%d:v=1:a=1[v][a]", joins.String(), len(timeline))
	args = append(args, "-filter_complex", graph.String(), "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "28",
		"-maxrate", fmt.Sprintf("%dk", kbps), "-bufsize", fmt.Sprintf("%dk", kbps*2), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "48k", "-movflags", "+faststart", file)
	if p.ffmpeg(ctx, dir, args...) != nil {
		if ctx.Err() != nil {
			return ctx.Err()
		}
		return errors.New("a draft could not be prepared")
	}
	return nil
}

// framingCrop is the source rectangle shown for a framing at a point of its
// push-in (progress 0..1). Framings count from the visible picture, without
// recorded black bars. Nil keeps the complete recording.
func framingCrop(framing *story.Framing, source story.Asset, width, height int, progress float64) *studioCrop {
	if source.Width <= 0 || source.Height <= 0 || width <= 0 || height <= 0 {
		return nil
	}
	picture := source.VisiblePicture()
	var complete *studioCrop
	if source.Picture != nil {
		complete = &studioCrop{X: picture.X, Y: picture.Y, Width: picture.Width, Height: picture.Height}
	}
	if framing == nil {
		return complete
	}
	w, h, ratio := picture.Width, picture.Height, float64(width)/float64(height)
	zoom := framing.Zoom
	if zoom <= 0 {
		zoom = 1
	}
	if framing.EndZoom > 0 {
		// Ease both ends so the movement never starts or stops with a jerk.
		zoom += (framing.EndZoom - zoom) * (1 - math.Cos(math.Pi*progress)) / 2
	}
	cropW, cropH := w, h
	if w/h > ratio {
		cropW = h * ratio
	} else {
		cropH = w / ratio
	}
	cropW, cropH = min(w, cropW/zoom), min(h, cropH/zoom)
	if cropW >= w-1 && cropH >= h-1 && math.Abs(w/h/ratio-1) > .02 {
		return complete
	}
	// A face sits a little above the middle of a well framed shot.
	x := min(w-cropW, max(0, framing.FocusX*w-cropW/2))
	y := min(h-cropH, max(0, framing.FocusY*h-cropH*.45))
	round := func(v float64) float64 { return math.Floor(v*1000) / 1000 }
	return &studioCrop{X: round(picture.X + x), Y: round(picture.Y + y), Width: round(cropW), Height: round(cropH)}
}

// framingFills reports whether a framing covers the whole output.
func framingFills(framing *story.Framing) bool {
	return framing != nil && (framing.Zoom <= 0 || framing.Zoom >= 1)
}

// framingKeyframes animates a push-in frame by frame: Studio applies crop
// keyframes as steps.
func framingKeyframes(framing *story.Framing, source story.Asset, width, height int, duration float64) []studioCropFrame {
	if framing == nil || framing.EndZoom <= 0 || duration <= 0 {
		return nil
	}
	count := min(3000, int(duration*30))
	step := max(1./30, duration/3000)
	frames := make([]studioCropFrame, 0, count)
	for i := 1; i < count; i++ {
		at := float64(i) * step
		if crop := framingCrop(framing, source, width, height, at/duration); crop != nil {
			frames = append(frames, studioCropFrame{Time: studioRound(at), studioCrop: *crop})
		}
	}
	return frames
}
