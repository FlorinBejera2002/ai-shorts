package scripts

import (
	"strings"
	"testing"
)

func TestPromptDescribesTheChosenSetup(t *testing.T) {
	base := Request{Topic: "Use {braces} & camera", Platform: "instagram", Duration: 30, Tone: "warm", Language: "ro", Style: "tutorial"}
	prompt := BuildPrompt(base)
	for _, want := range []string{"Use {braces} & camera", "30-second Instagram Reels", "at most 69", "vertical 9:16", "a phone", "- overhead:", "natural Romanian", `"shot": "<exact token from SHOTS>"`} {
		if !strings.Contains(prompt, want) {
			t.Errorf("default prompt misses %q", want)
		}
	}
	for _, placeholder := range []string{"{shots}", "{format}", "{device}", "{word_budget}", "{{", "}}", "camera_distance"} {
		if strings.Contains(prompt, placeholder) {
			t.Errorf("prompt still contains %q", placeholder)
		}
	}

	base.Format, base.Device = "16:9", "webcam"
	prompt = BuildPrompt(base)
	if !strings.Contains(prompt, "horizontal 16:9") || !strings.Contains(prompt, "- product:") || strings.Contains(prompt, "- overhead:") {
		t.Error("webcam prompt must offer only shots possible at a desk")
	}
}

func TestSetupIsOptionalButValidated(t *testing.T) {
	valid := Request{Topic: "A useful story", Platform: "youtube", Duration: 30}
	if err := valid.Validate(); err != nil {
		t.Fatal(err)
	}
	valid.Format, valid.Device = "4:5", "camera"
	if err := valid.Validate(); err != nil {
		t.Fatal(err)
	}
	for _, setup := range [][2]string{{"21:9", "phone"}, {"9:16", "drone"}} {
		input := valid
		input.Format, input.Device = setup[0], setup[1]
		if input.Validate() == nil {
			t.Errorf("accepted setup %v", setup)
		}
	}
}

func TestShotReplacesTheFreeTextCamera(t *testing.T) {
	scene := func(device string, fields map[string]any) map[string]any {
		fields["camera_height"] = 2.2
		result := Normalize(map[string]any{"scenes": []any{fields}}, device)
		return result["scenes"].([]map[string]any)[0]
	}
	for _, tc := range []struct {
		device, role, shot, wantRole, wantShot string
	}{
		{"phone", "explanation", "Three_Quarter", "explanation", "three_quarter"},
		{"phone", "emotion", "crane", "emotion", "close"},
		{"phone", "unknown", "", "explanation", "three_quarter"},
		{"webcam", "demonstration", "overhead", "demonstration", "product"},
	} {
		got := scene(tc.device, map[string]any{"role": tc.role, "shot": tc.shot})
		if got["role"] != tc.wantRole || got["shot"] != tc.wantShot {
			t.Errorf("%+v: got role %v shot %v", tc, got["role"], got["shot"])
		}
		if _, exists := got["camera_height"]; exists {
			t.Errorf("%+v: kept a contradicting camera height", tc)
		}
	}
	legacy := scene("phone", map[string]any{"shot_type": "close_up"})
	if _, exists := legacy["shot"]; exists || legacy["camera_height"] != 2.2 {
		t.Errorf("legacy scene changed: %+v", legacy)
	}
	for role, fallback := range roleShots {
		found := false
		for _, candidate := range availableShots("webcam") {
			found = found || candidate.id == fallback
		}
		if !found {
			t.Errorf("fallback %q for %q is not possible with a webcam", fallback, role)
		}
	}
}
