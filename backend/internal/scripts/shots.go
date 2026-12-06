package scripts

import (
	"fmt"
	"strings"
)

const (
	defaultFormat = "9:16"
	defaultDevice = "phone"
	// Starting estimate for conversational speech; mirrors
	// SPOKEN_WORDS_PER_SECOND in frontend/src/lib/filming-setup.ts.
	spokenWordsPerSecond = 2.3
)

var filmingFormats = map[string]string{
	"9:16": "vertical 9:16",
	"16:9": "horizontal 16:9",
	"1:1":  "square 1:1",
	"4:5":  "portrait 4:5",
}

var filmingDevices = map[string]string{
	"phone":  "a phone",
	"camera": "a photo/video camera on a tripod",
	"pocket": "a pocket gimbal camera",
	"action": "a wide-angle action camera",
	"webcam": "a webcam fixed above a screen; the creator stays at the desk",
}

type shot struct {
	id, description string
	// webcam marks shots possible with a camera that cannot be moved.
	webcam bool
}

// shots is the filming vocabulary offered to the model. The frontend places the
// camera for each ID (frontend/src/lib/filming-setup.ts), so the two lists match.
var shots = []shot{
	{"direct", "chest up, eye level, facing the camera; default for speaking", true},
	{"close", "face, eye level; a key line or emotion, used briefly", true},
	{"three_quarter", "to the hips, from the side front; story or explanation", true},
	{"interview", "chest up, further to the side, looking at someone beside the camera", false},
	{"low", "slightly from below; a firm statement", false},
	{"high", "slightly from above; vulnerability or reaction", false},
	{"hands", "to the thighs; gestures and demonstrations stay in frame", true},
	{"product", "chest up with a product held beside the face", true},
	{"detail", "macro view of an object, texture or proof", false},
	{"overhead", "straight down at a table; steps, recipes, unboxing", false},
	{"over_shoulder", "from behind the creator towards a screen or their work", false},
	{"context", "full body and surroundings; a place or transformation", false},
	{"walk_in", "fixed camera, the creator walks closer while starting to speak", false},
	{"selfie", "arm's length, handheld; vlog moments", false},
}

// roleShots is the fallback when the model returns a shot outside the list.
var roleShots = map[string]string{
	"hook": "direct", "context": "hands", "explanation": "three_quarter", "demonstration": "product",
	"proof": "product", "emotion": "close", "cta": "direct",
}

func availableShots(device string) []shot {
	if device != "webcam" {
		return shots
	}
	available := []shot{}
	for _, candidate := range shots {
		if candidate.webcam {
			available = append(available, candidate)
		}
	}
	return available
}

func describeShots(device string) string {
	lines := []string{}
	for _, candidate := range availableShots(device) {
		lines = append(lines, fmt.Sprintf("- %s: %s", candidate.id, candidate.description))
	}
	return strings.Join(lines, "\n")
}

// normalizeShot returns the scene's role and shot. Scenes without either field
// predate the shot library and keep their free-text camera description.
func normalizeShot(scene map[string]any, device string) (role, id string, ok bool) {
	_, hasShot := scene["shot"]
	_, hasRole := scene["role"]
	if !hasShot && !hasRole {
		return "", "", false
	}
	role = strings.ReplaceAll(token(scene["role"]), " ", "_")
	id = strings.ReplaceAll(token(scene["shot"]), " ", "_")
	if roleShots[role] == "" {
		role = "explanation"
	}
	for _, candidate := range availableShots(device) {
		if candidate.id == id {
			return role, id, true
		}
	}
	return role, roleShots[role], true
}
