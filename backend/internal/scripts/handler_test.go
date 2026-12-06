package scripts

import (
	"context"
	"encoding/json"
	"errors"
	"net/http/httptest"
	"strings"
	"testing"

	"sneepcut/backend-go/internal/gemini"
)

type generatorFunc func(context.Context, string) (string, error)

func (f generatorFunc) Generate(ctx context.Context, prompt string) (string, error) {
	return f(ctx, prompt)
}
func TestGenerateKeepsScriptEnvelopeDefaultsAndZeroCredits(t *testing.T) {
	h := New(nil, generatorFunc(func(ctx context.Context, prompt string) (string, error) {
		for _, text := range []string{"30-second TikTok", "general audience", "Language for ALL text output: English", "Visual style: talking_head"} {
			if !strings.Contains(prompt, text) {
				t.Fatalf("missing default %q", text)
			}
		}
		return "```json\n{\"title\":\"Script\",\"scenes\":[{\"duration_seconds\":8,\"camera_movement\":\"Filmare din mână\"}]}\n```", nil
	}))
	r := httptest.NewRequest("POST", "/api/scripts/generate", strings.NewReader(`{"topic":"Interesting story"}`))
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	h.generate(w, r)
	if w.Code != 200 {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
	var body map[string]any
	if e := json.Unmarshal(w.Body.Bytes(), &body); e != nil {
		t.Fatal(e)
	}
	script := body["script"].(map[string]any)
	if body["credits_charged"] != float64(0) || script["total_duration_seconds"] != float64(8) {
		t.Fatal(body)
	}
	scene := script["scenes"].([]any)[0].(map[string]any)
	if scene["camera_movement_type"] != "handheld" || scene["camera_movement_direction"] != "none" {
		t.Fatal(scene)
	}
}
func TestGenerateValidationAndProviderFailure(t *testing.T) {
	for _, tc := range []struct {
		input  string
		status int
	}{{`{"topic":"hi"}`, 422}, {`{"topic":"good topic","duration":14}`, 422}, {`{"topic":"good topic","duration":181}`, 422}, {`{"topic":"good topic","user_id":"foreign"}`, 400}, {`{"topic":"` + strings.Repeat("x", 17000) + `"}`, 413}} {
		h := New(nil, generatorFunc(func(context.Context, string) (string, error) {
			t.Fatal("provider called for invalid input")
			return "", nil
		}))
		r := httptest.NewRequest("POST", "/api/scripts/generate", strings.NewReader(tc.input))
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		h.generate(w, r)
		if w.Code != tc.status {
			t.Fatalf("validation got %d want %d", w.Code, tc.status)
		}
	}
	for _, tc := range []struct {
		raw    string
		err    error
		status int
	}{{"", gemini.ErrNotConfigured, 503}, {"", errors.New("sensitive upstream failure"), 502}, {`[{"title":"nested"}]`, nil, 502}, {"plain prose", nil, 502}} {
		h := New(nil, generatorFunc(func(context.Context, string) (string, error) { return tc.raw, tc.err }))
		r := httptest.NewRequest("POST", "/api/scripts/generate", strings.NewReader(`{"topic":"Good topic"}`))
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		h.generate(w, r)
		if w.Code != tc.status || strings.Contains(w.Body.String(), "sensitive") {
			t.Fatalf("provider error %d %s", w.Code, w.Body.String())
		}
	}
}

func TestGenerateRejectsUnsupportedPlatformsBeforeProviderCall(t *testing.T) {
	h := New(nil, generatorFunc(func(context.Context, string) (string, error) {
		t.Fatal("unsupported platform reached the generator")
		return "", nil
	}))
	for _, platform := range []string{"linkedin", "twitter", "x", "other", ""} {
		body, err := json.Marshal(map[string]string{"topic": "A useful story", "platform": platform})
		if err != nil {
			t.Fatal(err)
		}
		request := httptest.NewRequest("POST", "/api/scripts/generate", strings.NewReader(string(body)))
		request.Header.Set("Content-Type", "application/json")
		response := httptest.NewRecorder()
		h.generate(response, request)
		if response.Code != 422 {
			t.Fatalf("platform %q received %d: %s", platform, response.Code, response.Body.String())
		}
	}
	for _, platform := range []string{"instagram", "facebook", "tiktok", "youtube"} {
		if err := (Request{Topic: "A useful story", Platform: platform, Duration: 30}).Validate(); err != nil {
			t.Fatalf("supported platform %q rejected: %v", platform, err)
		}
	}
}

func TestGenerateRejectsUnknownLanguageAndStyle(t *testing.T) {
	if err := (Request{Topic: "good topic", Platform: "tiktok", Duration: 30, Language: "en", Style: "talking_head"}).Validate(); err != nil {
		t.Fatal(err)
	}
	if err := (Request{Topic: "good topic", Platform: "tiktok", Duration: 30, Language: "xx"}).Validate(); err == nil {
		t.Fatal("unknown language accepted")
	}
	if err := (Request{Topic: "good topic", Platform: "tiktok", Duration: 30, Style: "Talking head"}).Validate(); err == nil {
		t.Fatal("unknown style accepted")
	}
}

// A production plan reaches the prompt and comes back normalized with each scene's shoot block.
func TestGenerateWithProductionReturnsNormalizedShoot(t *testing.T) {
	h := New(nil, generatorFunc(func(ctx context.Context, prompt string) (string, error) {
		if !strings.Contains(prompt, "loc-1 home private") || strings.Contains(prompt, "Ana kitchen") {
			t.Fatalf("prompt does not carry only the allowed plan tokens")
		}
		return `{"title":"Script","scenes":[{"duration_seconds":6,"shoot":{"location_id":"loc-9","time_of_day":"midnight","motion":{"preset":"helper_push_in"}}}]}`, nil
	}))
	body := `{"topic":"Interesting story","production":{"locations":[{"id":"loc-1","label":"Ana kitchen","place":"home"}],"operators_available":{"solo":true,"helper_count":0}}}`
	r := httptest.NewRequest("POST", "/api/scripts/generate", strings.NewReader(body))
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	h.generate(w, r)
	if w.Code != 200 {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
	var response struct {
		Script map[string]any `json:"script"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &response); err != nil {
		t.Fatal(err)
	}
	if response.Script["warnings"] != float64(3) {
		t.Fatalf("warnings = %v, want 3 (unknown location, time, preset)", response.Script["warnings"])
	}
	scene := response.Script["scenes"].([]any)[0].(map[string]any)
	shoot := scene["shoot"].(map[string]any)
	if shoot["location_id"] != "loc-1" || shoot["time_of_day"] != "indoor" || shoot["motion"].(map[string]any)["preset"] != "static_tripod" {
		t.Fatalf("shoot not normalized against the plan: %v", shoot)
	}
	if _, ok := response.Script["production"].(map[string]any); !ok {
		t.Fatal("normalized production missing from the response")
	}
}
