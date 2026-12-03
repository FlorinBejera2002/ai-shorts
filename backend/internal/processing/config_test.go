package processing

import (
	"path/filepath"
	"strings"
	"testing"
)

func TestYouTubeAccountFilesKeepOperatorOrderAndRejectDuplicates(t *testing.T) {
	first, second := filepath.Join(t.TempDir(), "primary.txt"), filepath.Join(t.TempDir(), "backup.txt")
	cfg, err := ConfigFromEnv(func(key string) string {
		if key == "YOUTUBE_COOKIE_FILES" {
			return first + ", " + second
		}
		return ""
	})
	if err != nil || cfg.YouTubeCookieFiles != first+","+second {
		t.Fatal("operator account order changed")
	}
	for _, value := range []string{first + "," + first, "relative.txt", first + ",", strings.Join([]string{first, second, first + "3", first + "4"}, ",")} {
		if _, e := ConfigFromEnv(func(key string) string {
			if key == "YOUTUBE_COOKIE_FILES" {
				return value
			}
			return ""
		}); e == nil {
			t.Fatal("invalid account configuration accepted")
		}
	}
}

func TestYouTubeTokensRequireExplicitOptIn(t *testing.T) {
	for _, value := range []string{"", "false", "true"} {
		cfg, err := ConfigFromEnv(func(key string) string {
			if key == "YOUTUBE_AUTOMATIC_TOKENS" {
				return value
			}
			return ""
		})
		if err != nil || cfg.YouTubeAutomaticTokens != (value == "true") {
			t.Fatalf("unexpected token configuration for %q: %+v %v", value, cfg, err)
		}
	}
}

func TestVoiceDetectorUsesExplicitPathsOrInstalledDefaults(t *testing.T) {
	cfg, err := ConfigFromEnv(func(string) string { return "" })
	if err != nil || cfg.WhisperVADModel != "/models/ggml-vad.bin" || cfg.WhisperVADPath != "whisper-vad-speech-segments" {
		t.Fatalf("unexpected detector defaults: %q %q %v", cfg.WhisperVADModel, cfg.WhisperVADPath, err)
	}
	env := map[string]string{"WHISPER_CPP_VAD_MODEL": "/custom/voice-detector.bin", "WHISPER_CPP_VAD_PATH": "/custom/vad"}
	cfg, err = ConfigFromEnv(func(key string) string { return env[key] })
	if err != nil || cfg.WhisperVADModel != "/custom/voice-detector.bin" || cfg.WhisperVADPath != "/custom/vad" {
		t.Fatalf("explicit detector configuration ignored: %q %q %v", cfg.WhisperVADModel, cfg.WhisperVADPath, err)
	}
}
