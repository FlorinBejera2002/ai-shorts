package scripts

import (
	"reflect"
	"strings"
	"testing"
)

func TestProductionNormalizesAndCountsReplacements(t *testing.T) {
	counter := &replacements{}
	raw := map[string]any{
		"date":                "2026-02-30",
		"city_id":             "atlantis",
		"sky":                 "volcanic",
		"talent_count":        2,
		"talent_minor":        true,
		"equipment":           map[string]any{"device": "toaster", "mic": []any{"lav_wired", "lav_wired", "laser"}},
		"operators_available": map[string]any{"solo": false, "helper_count": 5},
		"locations": []any{
			map[string]any{"id": "Loc-1", "label": "  Kitchen  ", "place": "home"},
			map[string]any{"id": "loc-1", "place": "park"},
			map[string]any{"id": "bad id!", "place": "moon"},
			map[string]any{"place": "street", "public": true},
			map[string]any{"place": "beach"},
		},
	}
	plan := normalizeProduction(raw, counter)
	if plan.SchemaVersion != 2 || plan.CityID != "bucharest" || plan.Sky != "unknown" || plan.Date != "" {
		t.Fatalf("top level wrong: %+v", plan)
	}
	if plan.TalentCount != 1 || !plan.TalentMinor {
		t.Fatalf("talent wrong: %+v", plan)
	}
	if plan.Operators.Solo || plan.Operators.HelperCount != 2 {
		t.Fatalf("operators wrong: %+v", plan.Operators)
	}
	if !reflect.DeepEqual(plan.Equipment.Mic, []string{"lav_wired"}) || plan.Equipment.Device != "phone" {
		t.Fatalf("equipment wrong: %+v", plan.Equipment)
	}
	if len(plan.Locations) != 4 {
		t.Fatalf("locations = %d, want 4", len(plan.Locations))
	}
	first := plan.Locations[0]
	if first.ID != "loc-1" || first.Label != "Kitchen" || first.PermitStatus != "none_needed" {
		t.Fatalf("first location wrong: %+v", first)
	}
	if plan.Locations[1].ID != "loc-2" || plan.Locations[1].PermitStatus != "unknown" {
		t.Fatalf("duplicate id not regenerated or park permit not unknown: %+v", plan.Locations[1])
	}
	if plan.Locations[2].Place != "studio" || plan.Locations[2].ID != "loc-3" {
		t.Fatalf("invalid location not replaced: %+v", plan.Locations[2])
	}
	if plan.Locations[3].PermitStatus != "unknown" || !plan.Locations[3].Public {
		t.Fatalf("public street permit default wrong: %+v", plan.Locations[3])
	}
	// date, city, sky, talent count, mic, device, helper count, invalid id,
	// its invalid place, duplicate id and the fifth location.
	if counter.count != 11 {
		t.Fatalf("replacements = %d, want 11", counter.count)
	}
}

func TestProductionKeepsValidDateAndCity(t *testing.T) {
	plan := normalizeProduction(map[string]any{"date": "2026-12-05", "city_id": "cluj-napoca"}, &replacements{})
	if plan.Date != "2026-12-05" || plan.CityID != "cluj-napoca" {
		t.Fatalf("valid date or city dropped: %+v", plan)
	}
	if plan.Operators.Solo != true || plan.Operators.HelperCount != 0 || plan.Equipment.Mic[0] != "phone_internal" {
		t.Fatalf("defaults wrong: %+v", plan)
	}
}

func TestProductionNormalizationIsIdempotent(t *testing.T) {
	snapshot := map[string]any{
		"production": map[string]any{"locations": []any{map[string]any{"id": "loc-1", "place": "street", "public": true}}, "talent_minor": true},
		"scenes":     []any{map[string]any{"lighting": "flat_daylight", "shoot": map[string]any{"location_id": "loc-1", "motion": map[string]any{"preset": "helper_follow_behind"}}}},
	}
	first := normalizeSnapshot(snapshot)
	firstJSON := mustJSON(t, first)
	second := normalizeSnapshot(first)
	if mustJSON(t, second) != firstJSON {
		t.Fatalf("second pass changed the snapshot:\n%s\n%s", firstJSON, mustJSON(t, second))
	}
}

// Normalized snapshots must match what the database decodes, because saves compare them with reflect.DeepEqual.
func TestNormalizedSnapshotUsesStoredJSONTypes(t *testing.T) {
	snapshot := map[string]any{"production": map[string]any{"locations": []any{map[string]any{"id": "loc-1", "place": "street"}}}, "scenes": []any{map[string]any{"shoot": map[string]any{"hazards": []any{"heat"}, "motion": map[string]any{"preset": "static_tripod"}}}}}
	normalized := normalizeSnapshot(snapshot)
	if !reflect.DeepEqual(normalized, toJSONObject(normalized)) {
		t.Fatal("normalized snapshot holds Go-only types")
	}
}

func TestSnapshotWithoutShootLeftAsItIs(t *testing.T) {
	snapshot := map[string]any{"scenes": []any{map[string]any{"lighting": "soft_key_left"}}}
	before := mustJSON(t, snapshot)
	if mustJSON(t, normalizeSnapshot(snapshot)) != before {
		t.Fatal("legacy snapshot rewritten")
	}
}

func TestSnapshotShootFollowsEditedLocations(t *testing.T) {
	snapshot := map[string]any{
		"production": map[string]any{"locations": []any{map[string]any{"id": "loc-2", "place": "park"}}},
		"scenes":     []any{map[string]any{"shoot": map[string]any{"location_id": "loc-1"}}},
	}
	scene := normalizeSnapshot(snapshot)["scenes"].([]any)[0].(map[string]any)
	if scene["shoot"].(map[string]any)["location_id"] != "loc-2" {
		t.Fatalf("shoot still points at a removed location: %v", scene["shoot"])
	}
}

func TestSnapshotProductionIsPersistedNormalized(t *testing.T) {
	input := WorkspaceInput{Title: "Plan", Snapshot: map[string]any{"production": map[string]any{"sky": "rain", "locations": []any{}}}}
	input.defaults()
	production := input.Snapshot["production"].(map[string]any)
	if production["sky"] != "rain" || production["city_id"] != "bucharest" || production["schema_version"] != float64(2) {
		t.Fatalf("production not normalized on save: %v", production)
	}
	if strings.Contains(mustJSON(t, production), "warnings") {
		t.Fatal("production carries warnings text")
	}
}

func TestProductionKeepsTimeOfDayAndDefaultsUnknownValues(t *testing.T) {
	counter := &replacements{}
	plan := normalizeProduction(map[string]any{"time_of_day": "golden_evening"}, counter)
	if plan.TimeOfDay != "golden_evening" || counter.count != 0 {
		t.Fatalf("valid time of day changed: %q (replacements %d)", plan.TimeOfDay, counter.count)
	}
	plan = normalizeProduction(map[string]any{"time_of_day": "midnight"}, counter)
	if plan.TimeOfDay != "indoor" || counter.count != 1 {
		t.Fatalf("unknown time of day kept: %q (replacements %d)", plan.TimeOfDay, counter.count)
	}
}

// The client types label and date as strings, so an empty value is still stored as a key.
func TestEmptyLabelAndDateAreStoredAsKeys(t *testing.T) {
	snapshot := normalizeSnapshot(map[string]any{"production": map[string]any{"locations": []any{map[string]any{"id": "loc-1", "place": "home"}}}})
	production := snapshot["production"].(map[string]any)
	if label, ok := production["date"]; !ok || label != "" {
		t.Fatalf("date not stored as an empty string: %v", production)
	}
	location := production["locations"].([]any)[0].(map[string]any)
	if label, ok := location["label"]; !ok || label != "" {
		t.Fatalf("label not stored as an empty string: %v", location)
	}
}
