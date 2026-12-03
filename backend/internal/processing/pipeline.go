package processing

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sneepcut/backend-go/internal/audiocleanup"
	"sneepcut/backend-go/internal/studiocomposition"
	"sneepcut/backend-go/internal/youtubedownload"
	"strings"
)

// errLinkImportsUnsupported rejects jobs without an uploaded or channel-imported
// source key; video links are no longer downloaded.
var errLinkImportsUnsupported = errors.New("link imports are no longer supported")

var namespacePattern = regexp.MustCompile(`^[A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+)*$`)

func (p *Processor) process(ctx context.Context, in Input, progress Progress) (Result, error) {
	ctx, cancel := context.WithTimeout(ctx, p.cfg.Timeout)
	defer cancel()
	r := Result{}
	if !namespacePattern.MatchString(in.Namespace) {
		return r, fmt.Errorf("invalid processing namespace")
	}
	bound, err := p.withNativeModels(ctx)
	if err != nil {
		return r, err
	}
	p = bound
	if _, err = p.studioClient(in.UserID); err != nil {
		return r, err
	}
	dir, e := os.MkdirTemp(p.cfg.TempDir, "sneep-process-")
	if e != nil {
		return r, e
	}
	defer os.RemoveAll(dir)
	report := func(status string, n int, msg string) {
		if progress != nil {
			progress(status, n, msg)
		}
	}
	report("downloading", 5, "Preparing source video")
	source := filepath.Join(dir, "source.mp4")
	if in.YouTubeURL != "" {
		if in.SourceKey != "" {
			return r, errors.New("ambiguous processing source")
		}
		report("downloading", 5, "Downloading YouTube video (up to 4K)")
		var cookieFiles []string
		if p.cfg.YouTubeCookieFiles != "" {
			cookieFiles = strings.Split(p.cfg.YouTubeCookieFiles, ",")
		}
		e = youtubedownload.Download(ctx, youtubedownload.Config{Executable: p.cfg.YouTubeDownloaderPath, FFmpeg: p.cfg.FFmpegPath, Node: p.cfg.YouTubeNodePath, AutomaticTokens: p.cfg.YouTubeAutomaticTokens, CookieFiles: cookieFiles}, in.YouTubeURL, source)
	} else if in.SourceKey == "" {
		return r, errLinkImportsUnsupported
	} else {
		e = p.materialize(ctx, in.SourceKey, source)
	}
	if e != nil {
		return r, e
	}
	info, e := p.probe(ctx, source)
	if e != nil {
		return r, e
	}
	if !info.Audio {
		return r, fmt.Errorf("source video has no audio stream")
	}
	if in.YouTubeURL != "" && (info.Height > youtubedownload.MaxHeight || info.Width <= 0 || info.Height <= 0) {
		return r, errors.New("YouTube video exceeds the 4K resolution limit")
	}
	r.Duration = info.Duration
	jobID := strings.Split(in.Namespace, "/")[0]
	hash, e := fileSHA256(source)
	if e != nil {
		return r, e
	}
	analysisKey, analysisDigest := p.clipAnalysisKey(in, jobID, hash, info.Duration)
	var highlights []highlight
	if saved, ok := p.loadClipAnalysis(ctx, dir, analysisKey, analysisDigest); ok {
		report("analyzing", 50, "Reusing saved transcript and highlights")
		r.Transcript, highlights = saved.Transcript, saved.Highlights
	} else {
		report("transcribing", 20, "Transcribing audio")
		r.Transcript, e = p.transcribe(ctx, source, dir, in.Language, info.Duration)
		if e != nil {
			return r, e
		}
		report("analyzing", 50, "Selecting highlights")
		highlights, e = p.highlights(ctx, r.Transcript, in.RequestedClips, in.Instructions)
		if e != nil {
			return r, e
		}
		p.saveClipAnalysis(ctx, dir, analysisKey, clipAnalysis{Digest: analysisDigest, Transcript: r.Transcript, Highlights: highlights})
	}
	r.SourceKey = "sources/" + in.Namespace + "/source.mp4"
	if e = p.storage.Save(ctx, source, r.SourceKey, "video/mp4"); e != nil {
		return r, e
	}
	if audiocleanup.Enabled(in.AudioCleanup) {
		report("rendering", 56, "Reducing background noise; original audio is retained")
		derivative, cleanupErr := p.cleanAudio(ctx, jobID, r.SourceKey, hash, info.Duration)
		if in.SourceKey != "" {
			derivative.OriginalKey = in.SourceKey
		}
		r.AudioCleanup = &derivative
		if cleanupErr != nil {
			return r, cleanupErr
		}
	}
	for i, h := range highlights {
		report("rendering", 60+30*i/len(highlights), fmt.Sprintf("Rendering clip %d/%d", i+1, len(highlights)))
		project := studiocomposition.Identity(in.UserID, fmt.Sprintf("project/%s/clip-%d", jobID, i+1), nil)
		clip, err := p.render(ctx, RenderInput{SourcePath: source, UserID: in.UserID, StudioProjectID: project, AudioCleanup: in.AudioCleanup, PreparedAudio: r.AudioCleanup, SourceKey: r.SourceKey, Namespace: fmt.Sprintf("%s/clip-%d", in.Namespace, i+1), AspectRatio: in.AspectRatio, SubtitleStyle: in.SubtitleStyle, SmartCrop: in.SmartCrop, BurnSubtitles: in.BurnSubtitles, Segments: h.Segments, NaturalTransitions: true, Transcript: r.Transcript, Brand: in.Brand, HookText: h.Hook})
		if err != nil {
			return r, err
		}
		clip.Metadata["score_reason"] = h.ScoreReason
		clip.Metadata["suggested_hashtags"] = h.Hashtags
		clip.Index = i + 1
		clip.Title = h.Title
		clip.Description = h.Description
		clip.HookText = h.Hook
		clip.Score = h.Score
		clip.Metadata["video_description_for_tiktok"] = h.Description
		clip.Metadata["video_description_for_instagram"] = h.Instagram
		clip.Metadata["video_title_for_youtube_short"] = h.Title
		r.Clips = append(r.Clips, clip)
	}
	report("rendering", 95, "Outputs ready")
	return r, nil
}
