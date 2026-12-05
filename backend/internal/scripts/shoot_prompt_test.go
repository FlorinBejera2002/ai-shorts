package scripts

import (
	"os"
	"strings"
	"testing"
)

var promptInput = Request{Topic: "Coffee brewing at home", Platform: "tiktok", Duration: 30, Tone: "entertaining", Language: "ro", Style: "b_roll", Format: "9:16", Device: "phone", Audience: "home cooks"}

// The prompt without a production plan must stay byte-identical to the prompt
// before filming plans existed (testdata/prompt-without-production.txt).
func TestPromptWithoutProductionIsUnchanged(t *testing.T) {
	want, err := os.ReadFile("testdata/prompt-without-production.txt")
	if err != nil {
		t.Fatal(err)
	}
	if got := BuildPrompt(promptInput); got != string(want) {
		t.Fatal("prompt without production changed")
	}
}

func TestPromptWithProductionOnlySendsAllowedTokens(t *testing.T) {
	input := promptInput
	input.Production = map[string]any{
		"date":    "2026-12-05",
		"city_id": "cluj-napoca",
		"sky":     "overcast",
		"locations": []any{
			map[string]any{"id": "loc-1", "label": "Ana kitchen Strada Lalelelor 4", "place": "home"},
			map[string]any{"id": "loc-2", "label": "Piata Centrala", "place": "street", "public": true, "crowd": "busy"},
		},
		"talent_minor":        true,
		"equipment":           map[string]any{"mic": []any{"lav_wired", "phone_internal"}},
		"operators_available": map[string]any{"solo": true, "helper_count": 0},
	}
	prompt := BuildPrompt(input)
	for _, secret := range []string{"Ana kitchen", "Strada", "Piata", "2026-12-05", "cluj", "Cluj", "Rs."} {
		if strings.Contains(prompt, secret) {
			t.Fatalf("prompt leaks %q", secret)
		}
	}
	for _, want := range []string{
		"loc-1 home private; loc-2 street public",
		"Sky: overcast",
		"Operators: none, self",
		"static_tripod: operator none",
		"walk_selfie: operator self",
		"Microphones: lav_wired, phone_internal",
		"minor on camera: yes",
		"Bystanders: none, incidental",
		"Hazards: none, heat, cold, low_light, animals",
		`"shoot": {`,
	} {
		if !strings.Contains(prompt, want) {
			t.Fatalf("prompt misses %q", want)
		}
	}
	for _, forbidden := range []string{"helper_push_in", "handoff", "Bystanders: none, featured", "helper_lead", "{shoot"} {
		if strings.Contains(prompt, forbidden) {
			t.Fatalf("prompt offers %q with a solo creator", forbidden)
		}
	}
}

func TestPromptNamesNoLocationsWhenNoneDeclared(t *testing.T) {
	input := promptInput
	input.Production = map[string]any{}
	prompt := BuildPrompt(input)
	if !strings.Contains(prompt, "none declared; use an empty location_id") {
		t.Fatal("empty plan does not say so")
	}
}

// The prompt asks for the operator as an object, the shape the normalizer reads.
func TestPromptAsksForOperatorObjectAndReadsIt(t *testing.T) {
	input := promptInput
	input.Production = planWith(1, location("loc-1", "park", nil))
	prompt := BuildPrompt(input)
	if !strings.Contains(prompt, `"operator": { "kind": "<one of: none, self, helper>" }`) {
		t.Fatal("prompt does not ask for the operator object")
	}
	scene := map[string]any{"shoot": map[string]any{"motion": map[string]any{"preset": "helper_push_in", "operator": map[string]any{"kind": "helper"}}}}
	operator := motionOf(shootOf(t, scene, input.Production))["operator"].(map[string]any)
	if operator["kind"] != "helper" || operator["count"] != 1 {
		t.Fatalf("model operator discarded: %v", operator)
	}
}

// A plan without a crowd offers no incidental passers-by, and the prompt says so.
func TestPromptOffersBystandersOnlyWhereAllowed(t *testing.T) {
	input := promptInput
	input.Production = planWith(0, location("loc-1", "park", nil))
	if prompt := BuildPrompt(input); !strings.Contains(prompt, "Bystanders: none\n") {
		t.Fatal("prompt offers bystanders without a crowd")
	}
}
