package processing

import (
	"context"
	"fmt"
	"log/slog"
	"math"
	"path/filepath"

	"sneepcut/backend-go/internal/story"
)

// Shots of one clip come from different distances, rooms and wind. Each shot
// with speech is set to the platform speech level; surrounding sound stays
// clearly below it, so nobody reaches for the volume between two cuts.
const (
	ambientUnderSpeech = -24.0 // LUFS in a clip where people also speak
	ambientAlone       = -17.0 // LUFS a clip carried by surrounding sound has at least
	ambientMaxBoostDB  = 16.0
	ambientMaxCutDB    = -18.0
	speechMaxBoostDB   = 20.0
	speechMaxCutDB     = -12.0
	// Gain that would push peaks this far over the limit needs a limiter.
	shotPeakToleranceDB = 1.0
	// Longer sources keep plain volume changes: a mastered copy of the whole
	// recording would cost more storage than it improves a few seconds.
	shotMasterMaxSeconds = 900.0
	// One render masters at most this much sound; later shots use plain volume.
	renderMasterMaxSeconds = 1800.0
	// A remark or two does not make a spoken clip: its sound still carries it.
	spokenClipShare = .15
	// Coarse steps let shots of one recording share a copy.
	shotMasterStepDB = 3.0
	// More limiting than this would be heard.
	shotMasterRetryDB = 6.0
)

// shotLevel is how one shot's sound enters the composition.
type shotLevel struct {
	key    string // Mastered copy of the source, or the original audio key.
	volume float64
}

// shotGainDB returns the level change that makes a shot sit right in its clip.
// Music or a crowd that is already as loud as speech keeps its level.
func shotGainDB(integrated float64, speech, clipHasSpeech bool) float64 {
	if !finite(integrated) || integrated < clipSilenceLoudness {
		return 0
	}
	target, boost, cut := clipTargetLoudness, speechMaxBoostDB, speechMaxCutDB
	if !speech {
		target, boost, cut = math.Max(ambientAlone, math.Min(clipTargetLoudness, integrated)), ambientMaxBoostDB, ambientMaxCutDB
		if clipHasSpeech {
			target = ambientUnderSpeech
		}
	}
	return math.Round(math.Max(cut, math.Min(boost, target-integrated)))
}

// spokenClip reports whether people talk for a real part of the clip.
func spokenClip(timeline []story.Entry) bool {
	spoken, total := 0.0, 0.0
	for _, entry := range timeline {
		total = max(total, entry.OutputOut)
		for _, word := range entry.Words {
			spoken += max(0, word.End-word.Start)
		}
	}
	return spoken > 0 && spoken >= total*spokenClipShare
}

// shotGains decides the level of every measured shot. In a spoken clip, the
// other shots of a recording keep their natural balance with its speech: a
// singer's instrumental or a reaction would otherwise drop away between words.
func shotGains(timeline []story.Entry, measured map[int]clipLoudness) map[int]float64 {
	spoken := spokenClip(timeline)
	speech := map[string]float64{}
	gains := make(map[int]float64, len(measured))
	for i, entry := range timeline {
		loudness, known := measured[i]
		if !known {
			continue
		}
		gains[i] = shotGainDB(loudness.Integrated, len(entry.Words) > 0, spoken)
		if len(entry.Words) > 0 {
			gain, found := speech[entry.Audio.SourceID]
			if !found || gains[i] < gain {
				speech[entry.Audio.SourceID] = gains[i]
			}
		}
	}
	for i, entry := range timeline {
		loudness, known := measured[i]
		gain, found := 0.0, false
		if known {
			gain, found = speech[entry.Audio.SourceID]
		}
		if spoken && found && len(entry.Words) == 0 && loudness.Integrated >= clipSilenceLoudness {
			gains[i] = math.Round(math.Min(gain, ambientAlone-loudness.Integrated))
		}
	}
	return gains
}

func (p *Processor) measureShots(ctx context.Context, dir string, request story.Request, timeline []story.Entry, assets map[string]story.Asset) (map[int]clipLoudness, error) {
	measured := make(map[int]clipLoudness, len(timeline))
	for i, entry := range timeline {
		if entry.Audio == nil {
			continue
		}
		asset := assets[entry.Audio.SourceID]
		key, err := effectiveStoryAudioKey(request.ID, asset, request.Options.AudioCleanup)
		if err != nil {
			return nil, err
		}
		file, err := p.storyMaterialize(ctx, dir, key)
		if err != nil {
			return nil, err
		}
		loudness, err := p.measureClipLoudness(ctx, file, []Segment{{Start: entry.Audio.In, End: entry.Audio.Out}})
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		if err != nil {
			slog.Warn("Shot loudness unavailable", "story_id", request.ID, "source_id", asset.ID, "error", err)
			continue
		}
		measured[i] = loudness
	}
	return measured, nil
}

// directedShotLevels levels every shot of a directed edit. Peaks such as a
// ball hit or a laugh would otherwise keep a quiet recording quiet, so those
// shots use a copy of the source raised into a limiter. The copy keeps the full
// length and clock of the recording: trims in Studio still reveal real sound.
func (p *Processor) directedShotLevels(ctx context.Context, dir string, request story.Request, timeline []story.Entry, assets map[string]story.Asset) (map[int]shotLevel, error) {
	measured, err := p.measureShots(ctx, dir, request, timeline, assets)
	if err != nil {
		return nil, err
	}
	gains := shotGains(timeline, measured)
	levels := make(map[int]shotLevel, len(timeline))
	copies, copiedSeconds := map[string]bool{}, 0.0
	for i, entry := range timeline {
		if entry.Audio == nil {
			continue
		}
		asset := assets[entry.Audio.SourceID]
		key, err := effectiveStoryAudioKey(request.ID, asset, request.Options.AudioCleanup)
		if err != nil {
			return nil, err
		}
		level := shotLevel{key: key, volume: 1}
		file, err := p.storyMaterialize(ctx, dir, key)
		if err != nil {
			return nil, err
		}
		if loudness, known := measured[i]; known {
			gain, room := gains[i], clipTruePeakLimit-loudness.TruePeak
			if gain > 0 && gain > math.Min(room, clipMaxBoostDB)+shotPeakToleranceDB && asset.Duration <= shotMasterMaxSeconds {
				step := math.Round(gain/shotMasterStepDB) * shotMasterStepDB
				if copyID := fmt.Sprintf("%s/%.0f", key, step); !copies[copyID] {
					if copiedSeconds+asset.Duration > renderMasterMaxSeconds {
						levels[i] = plainShotLevel(key, gain, room)
						continue
					}
					copies[copyID], copiedSeconds = true, copiedSeconds+asset.Duration
				}
				mastered, e := p.masteredShot(ctx, dir, request.ID, key, file, step, loudness.Integrated+gain, *entry.Audio)
				if ctx.Err() != nil {
					return nil, ctx.Err()
				}
				if e == nil {
					levels[i] = shotLevel{key: mastered, volume: 1}
					continue
				}
				slog.Warn("Shot sound could not be mastered", "story_id", request.ID, "source_id", asset.ID, "error", e)
			}
			level = plainShotLevel(key, gain, room)
		}
		levels[i] = level
	}
	return levels, nil
}

// plainShotLevel changes the volume only as far as the shot's peaks allow.
func plainShotLevel(key string, gain, room float64) shotLevel {
	gain = math.Min(gain, math.Min(clipMaxBoostDB, math.Max(0, room)))
	return shotLevel{key: key, volume: math.Round(math.Pow(10, gain/20)*1000) / 1000}
}

// masteredShot raises a shot into the limiter. Sharp peaks such as ball hits use
// up part of the gain there, so a shot that stays too quiet is raised once more.
func (p *Processor) masteredShot(ctx context.Context, dir, project, key, file string, gain, target float64, shot story.Interval) (string, error) {
	mastered, err := p.masteredShotAudio(ctx, dir, project, key, file, gain)
	if err != nil {
		return "", err
	}
	result, err := p.storyMaterialize(ctx, dir, mastered)
	if err != nil {
		return "", err
	}
	loudness, err := p.measureClipLoudness(ctx, result, []Segment{{Start: shot.In, End: shot.Out}})
	if err != nil {
		return mastered, ctx.Err()
	}
	missing := math.Min(shotMasterRetryDB, math.Round((target-loudness.Integrated)/shotMasterStepDB)*shotMasterStepDB)
	if missing <= 0 {
		return mastered, nil
	}
	return p.masteredShotAudio(ctx, dir, project, key, file, gain+missing)
}

func (p *Processor) masteredShotAudio(ctx context.Context, dir, project, key, file string, gain float64) (string, error) {
	digest := storyDigest([]any{"shot-master-2", key, gain})
	mastered := "work/" + project + "/shot-audio/" + digest + ".flac"
	if exists, err := p.storage.Exists(ctx, mastered); err != nil || exists {
		return mastered, err
	}
	output := filepath.Join(dir, "shot-"+digest[:16]+".flac")
	// Rumble below the voice uses up level without being heard on a phone.
	filter := fmt.Sprintf("aresample=48000:async=1:first_pts=0,"+playedChannels+",highpass=f=75,volume=%.1fdB,alimiter=limit=0.84:attack=4:release=80:level=disabled", gain)
	if err := p.ffmpeg(ctx, dir, "-i", file, "-map", "0:a:0", "-vn", "-af", filter, "-ar", "48000", "-c:a", "flac", output); err != nil {
		return "", err
	}
	return mastered, p.storySave(ctx, output, mastered, "audio/flac")
}
