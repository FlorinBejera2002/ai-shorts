package scripts

import (
	"reflect"
	"testing"
)

// normalizeScene runs one raw scene through the generation normalizer.
func normalizeOneScene(t *testing.T, scene map[string]any, production map[string]any) map[string]any {
	t.Helper()
	result := NormalizeWithProduction(map[string]any{"scenes": []any{scene}}, defaultDevice, production)
	return result["scenes"].([]map[string]any)[0]
}

func warningsOf(t *testing.T, scene map[string]any, production map[string]any) int {
	t.Helper()
	result := NormalizeWithProduction(map[string]any{"scenes": []any{scene}}, defaultDevice, production)
	count, _ := result["warnings"].(int)
	return count
}

func shootOf(t *testing.T, scene map[string]any, production map[string]any) map[string]any {
	t.Helper()
	shoot, ok := normalizeOneScene(t, scene, production)["shoot"].(map[string]any)
	if !ok {
		t.Fatalf("scene has no shoot block: %+v", scene)
	}
	return shoot
}

// planWith returns a production with the given locations and operators.
func planWith(helpers int, locations ...map[string]any) map[string]any {
	list := []any{}
	for _, location := range locations {
		list = append(list, location)
	}
	return map[string]any{
		"city_id":             "bucharest",
		"sky":                 "clear",
		"locations":           list,
		"equipment":           map[string]any{"device": "phone", "mic": []any{"phone_internal", "lav_wired"}, "tripod": true},
		"operators_available": map[string]any{"solo": true, "helper_count": helpers},
	}
}

func location(id, place string, extra map[string]any) map[string]any {
	result := map[string]any{"id": id, "place": place}
	for key, value := range extra {
		result[key] = value
	}
	return result
}

func motionOf(shoot map[string]any) map[string]any {
	return shoot["motion"].(map[string]any)
}

func lightOf(shoot map[string]any) map[string]any {
	return shoot["light"].(map[string]any)
}

func TestShootEnumsFallBackAndAreCounted(t *testing.T) {
	plan := planWith(0, location("loc-1", "home", nil))
	scene := map[string]any{"shoot": map[string]any{
		"time_of_day": "midnight",
		"light":       map[string]any{"source": "sun_direct"},
		"audio":       map[string]any{"capture": "telepathy", "mic": "boom"},
	}}
	shoot := shootOf(t, scene, plan)
	if shoot["time_of_day"] != "indoor" {
		t.Fatalf("unknown time of day kept: %v", shoot["time_of_day"])
	}
	if lightOf(shoot)["source"] != "kit" {
		t.Fatalf("sun indoors not replaced by the indoor source: %v", lightOf(shoot))
	}
	audio := shoot["audio"].(map[string]any)
	if audio["capture"] != "live_sync" || audio["mic"] != "phone_internal" {
		t.Fatalf("audio fallbacks wrong: %v", audio)
	}
	// midnight, sun_direct indoors, telepathy and boom (not an equipment mic).
	if got := warningsOf(t, scene, plan); got != 4 {
		t.Fatalf("warnings = %d, want 4", got)
	}
}

func TestMissingShootFieldsAreNotCounted(t *testing.T) {
	scene := map[string]any{"shoot": map[string]any{}}
	if got := warningsOf(t, scene, planWith(0, location("loc-1", "home", nil))); got != 0 {
		t.Fatalf("missing fields counted as replacements: %d", got)
	}
}

func TestIndoorPlacesCannotUseSunOrNight(t *testing.T) {
	plan := planWith(0, location("loc-1", "office", nil))
	for _, tc := range []struct {
		time, source string
	}{{"day", "sun_direct"}, {"golden_evening", "golden"}, {"blue_hour", "blue"}, {"day", "night_street"}} {
		shoot := shootOf(t, map[string]any{"shoot": map[string]any{"time_of_day": tc.time, "light": map[string]any{"source": tc.source}}}, plan)
		if got := lightOf(shoot)["source"]; got == tc.source {
			t.Fatalf("%s kept at an office with time %s", tc.source, tc.time)
		}
	}
}

func TestCarParkedHasNoNightWalkingOrDriverPreset(t *testing.T) {
	plan := planWith(1, location("loc-1", "car_parked", nil))
	scene := map[string]any{"shoot": map[string]any{
		"time_of_day": "night",
		"light":       map[string]any{"source": "night_street"},
		"motion":      map[string]any{"preset": "helper_follow_behind", "operator": map[string]any{"kind": "helper"}},
	}}
	shoot := shootOf(t, scene, plan)
	if shoot["time_of_day"] != "day" {
		t.Fatalf("night kept in a parked car: %v", shoot["time_of_day"])
	}
	if lightOf(shoot)["source"] == "night_street" {
		t.Fatal("night light kept in a parked car")
	}
	if motionOf(shoot)["preset"] != "car_parked_passenger" {
		t.Fatalf("walking preset kept in a parked car: %v", motionOf(shoot)["preset"])
	}
	if got := warningsOf(t, scene, plan); got < 3 {
		t.Fatalf("car replacements not counted: %d", got)
	}
}

func TestWalkingPresetNeedsAnOperator(t *testing.T) {
	scene := map[string]any{"shoot": map[string]any{"motion": map[string]any{"preset": "helper_side_track"}}}
	solo := shootOf(t, scene, planWith(0, location("loc-1", "street", nil)))
	if motionOf(solo)["preset"] != "static_tripod" {
		t.Fatalf("helper preset kept without a helper: %v", motionOf(solo))
	}
	withHelper := shootOf(t, scene, planWith(1, location("loc-1", "street", nil)))
	motion := motionOf(withHelper)
	if motion["preset"] != "helper_side_track" || motion["operator"].(map[string]any)["count"] != 1 {
		t.Fatalf("helper preset not kept with one helper: %v", motion)
	}
}

func TestHandoffNeedsTwoHelpers(t *testing.T) {
	scene := map[string]any{"shoot": map[string]any{"motion": map[string]any{"preset": "handoff"}}}
	shoot := shootOf(t, scene, planWith(1, location("loc-1", "park", nil)))
	if motionOf(shoot)["preset"] != "static_tripod" {
		t.Fatalf("handoff kept with one helper: %v", motionOf(shoot))
	}
	shoot = shootOf(t, scene, planWith(2, location("loc-1", "park", nil)))
	if motionOf(shoot)["preset"] != "handoff" || motionOf(shoot)["operator"].(map[string]any)["count"] != 2 {
		t.Fatalf("handoff not kept with two helpers: %v", motionOf(shoot))
	}
}

func TestHelperLeadOnlyInPrivateSpaces(t *testing.T) {
	scene := map[string]any{"shoot": map[string]any{"motion": map[string]any{"preset": "helper_lead"}}}
	if motionOf(shootOf(t, scene, planWith(1, location("loc-1", "home", nil))))["preset"] != "helper_lead" {
		t.Fatal("helper_lead rejected in a private home")
	}
	if motionOf(shootOf(t, scene, planWith(1, location("loc-1", "street", nil))))["preset"] != "static_tripod" {
		t.Fatal("helper_lead allowed on a street")
	}
}

func TestSelfieIsForbiddenWithFeaturedOrBusyCrowd(t *testing.T) {
	scene := map[string]any{"shoot": map[string]any{"motion": map[string]any{"preset": "walk_selfie", "rig": "selfie_stick"}}}
	shoot := shootOf(t, scene, planWith(0, location("loc-1", "street", map[string]any{"crowd": "busy"})))
	if motionOf(shoot)["preset"] != "static_tripod" || motionOf(shoot)["rig"] != "tripod" {
		t.Fatalf("selfie kept with a busy crowd: %v", motionOf(shoot))
	}
	// Featured people are not offered without a declaration, so the scene keeps none and is counted.
	featured := map[string]any{"shoot": map[string]any{"motion": map[string]any{"preset": "walk_selfie"}, "subjects": map[string]any{"bystanders": "featured"}}}
	featuredShoot := shootOf(t, featured, planWith(0, location("loc-1", "street", nil)))
	if subjects := featuredShoot["subjects"].(map[string]any); subjects["bystanders"] != "none" {
		t.Fatalf("featured people offered without a declaration: %v", subjects)
	}
	if warningsOf(t, featured, planWith(0, location("loc-1", "street", nil))) != 1 {
		t.Fatal("featured people replacement not counted")
	}
	if motionOf(shootOf(t, scene, planWith(0, location("loc-1", "street", nil))))["preset"] != "walk_selfie" {
		t.Fatal("selfie rejected without a crowd")
	}
}

func TestCustomPresetNeedsKeyframesAndClampsThem(t *testing.T) {
	plan := planWith(0, location("loc-1", "park", nil))
	without := shootOf(t, map[string]any{"shoot": map[string]any{"motion": map[string]any{"preset": "custom"}}}, plan)
	if motionOf(without)["preset"] != "static_tripod" {
		t.Fatalf("custom without keyframes kept: %v", motionOf(without))
	}
	withFrames := map[string]any{"shoot": map[string]any{"motion": map[string]any{"preset": "custom", "keyframes": []any{
		map[string]any{"t": 1.0, "camera_x": 40.0},
		map[string]any{"camera_x": 1.0},
	}}}}
	motion := motionOf(shootOf(t, withFrames, plan))
	frames := motion["keyframes"].([]map[string]any)
	if motion["preset"] != "custom" || len(frames) != 1 || frames[0]["camera_x"] != 6.0 {
		t.Fatalf("keyframes not kept and clamped: %v", motion)
	}
}

func TestMotionParamsAreClamped(t *testing.T) {
	scene := map[string]any{"shoot": map[string]any{"motion": map[string]any{"params": map[string]any{"distance_m": 40, "angle_deg": -500, "side": "up"}}}}
	params := motionOf(shootOf(t, scene, planWith(0, location("loc-1", "park", nil))))["params"].(map[string]any)
	if params["distance_m"] != 6.0 || params["angle_deg"] != 0.0 || params["side"] != "right" {
		t.Fatalf("params not clamped: %v", params)
	}
}

func TestMinorInPublicPlaceNeedsGuardianConsent(t *testing.T) {
	plan := planWith(0, location("loc-1", "street", map[string]any{"public": true}))
	plan["talent_minor"] = true
	flags := shootOf(t, map[string]any{}, plan)
	if flags["guardian_consent_required"] != true || flags["requires_release"] != true || flags["bystander_risk"] != true {
		t.Fatalf("minor in public not flagged: %v", flags)
	}
	private := planWith(0, location("loc-1", "home", nil))
	private["talent_minor"] = true
	if shootOf(t, map[string]any{}, private)["guardian_consent_required"] != false {
		t.Fatal("guardian consent required at a private home")
	}
}

func TestOutdoorUnknownPermitIsFlagged(t *testing.T) {
	plan := planWith(0, location("loc-1", "park", nil))
	shoot := shootOf(t, map[string]any{"shoot": map[string]any{"motion": map[string]any{"rig": "tripod"}}}, plan)
	if shoot["permit_unknown"] != true || shoot["requires_permit"] != true {
		t.Fatalf("unknown permit outdoors not flagged: %v", shoot)
	}
	granted := planWith(0, location("loc-1", "park", map[string]any{"permit_status": "granted"}))
	if shootOf(t, map[string]any{"shoot": map[string]any{}}, granted)["requires_permit"] != false {
		t.Fatal("granted permit still required")
	}
}

func TestLowLightNeedsKitOrPractical(t *testing.T) {
	plan := planWith(0, location("loc-1", "street", nil))
	night := map[string]any{"shoot": map[string]any{"time_of_day": "night"}}
	if shootOf(t, night, plan)["low_light"] != true {
		t.Fatal("night street without a kit is not low light")
	}
	plan["equipment"].(map[string]any)["light_kit"] = true
	if shootOf(t, night, plan)["low_light"] != false {
		t.Fatal("night with a light kit flagged as low light")
	}
}

func TestLegacyLightingMapsToSource(t *testing.T) {
	scene := map[string]any{"lighting": "window_right"}
	shoot := shootOf(t, scene, planWith(0, location("loc-1", "home", nil)))
	if lightOf(shoot)["source"] != "window" {
		t.Fatalf("legacy window_right not mapped: %v", lightOf(shoot))
	}
	outdoorLegacy := shootOf(t, map[string]any{"lighting": "flat_daylight"}, planWith(0, location("loc-1", "park", nil)))
	if lightOf(outdoorLegacy)["source"] != "sky_overcast" {
		t.Fatalf("legacy flat_daylight not mapped outdoors: %v", lightOf(outdoorLegacy))
	}
}

func TestUnknownLocationFallsBackToFirst(t *testing.T) {
	plan := planWith(0, location("loc-1", "home", nil), location("loc-2", "park", nil))
	shoot := shootOf(t, map[string]any{"shoot": map[string]any{"location_id": "loc-9"}}, plan)
	if shoot["location_id"] != "loc-1" {
		t.Fatalf("unknown location kept: %v", shoot["location_id"])
	}
	if got := warningsOf(t, map[string]any{"shoot": map[string]any{"location_id": "loc-9"}}, plan); got != 1 {
		t.Fatalf("unknown location not counted: %d", got)
	}
}

func TestShootWithoutProductionUsesStudioDefaults(t *testing.T) {
	shoot := shootOf(t, map[string]any{"shoot": map[string]any{}}, nil)
	if shoot["location_id"] != "" || shoot["time_of_day"] != "indoor" || lightOf(shoot)["source"] != "kit" {
		t.Fatalf("studio defaults wrong: %v", shoot)
	}
	if motionOf(shoot)["preset"] != "static_tripod" || motionOf(shoot)["rig"] != "tripod" {
		t.Fatalf("studio motion wrong: %v", motionOf(shoot))
	}
	if shoot["permit_unknown"] != false || shoot["low_light"] != false {
		t.Fatalf("studio flags wrong: %v", shoot)
	}
}

func TestSceneDurationKeepsTenthsOnlyForMotion(t *testing.T) {
	legacy := normalizeOneScene(t, map[string]any{"duration_seconds": 7.6}, nil)
	if legacy["duration_seconds"] != 7.0 {
		t.Fatalf("legacy duration changed: %v", legacy["duration_seconds"])
	}
	moving := normalizeOneScene(t, map[string]any{"duration_seconds": 7.36, "shoot": map[string]any{"motion": map[string]any{"preset": "static_tripod"}}}, planWith(0))
	if moving["duration_seconds"] != 7.4 {
		t.Fatalf("motion duration not tenths: %v", moving["duration_seconds"])
	}
	long := normalizeOneScene(t, map[string]any{"duration_seconds": 30, "shoot": map[string]any{"motion": map[string]any{}}}, planWith(0))
	if long["duration_seconds"] != 12.0 {
		t.Fatalf("motion duration not clamped: %v", long["duration_seconds"])
	}
}

func TestLensSnapsToFrontendList(t *testing.T) {
	cases := map[any]int{42.5: 35, 0: 10, 200: 135, "NaN": 35, 60: 50, 61: 70}
	for input, want := range cases {
		scene := normalizeOneScene(t, map[string]any{"lens_mm": input}, nil)
		if scene["lens_mm"] != want {
			t.Errorf("lens_mm %v = %v, want %d", input, scene["lens_mm"], want)
		}
	}
}

func TestLightingAndVoiceEmotionAreAllowlisted(t *testing.T) {
	scene := map[string]any{"lighting": "neon_glow", "voice_emotion": "sarcastic"}
	normalized := normalizeOneScene(t, scene, nil)
	if normalized["lighting"] != "soft_key_left" || normalized["voice_emotion"] != "confident" {
		t.Fatalf("unknown tokens kept: %v %v", normalized["lighting"], normalized["voice_emotion"])
	}
	if got := warningsOf(t, scene, nil); got != 2 {
		t.Fatalf("warnings = %d, want 2", got)
	}
	valid := normalizeOneScene(t, map[string]any{"lighting": "product_softbox", "voice_emotion": "calm"}, nil)
	if valid["lighting"] != "product_softbox" || valid["voice_emotion"] != "calm" {
		t.Fatalf("valid tokens changed: %v %v", valid["lighting"], valid["voice_emotion"])
	}
}

func TestDerivedFlagsAreNotTakenFromTheModel(t *testing.T) {
	scene := map[string]any{"shoot": map[string]any{"requires_permit": true, "low_light": true, "guardian_consent_required": true}}
	shoot := shootOf(t, scene, planWith(0, location("loc-1", "home", nil)))
	if shoot["requires_permit"] != false || shoot["low_light"] != false || shoot["guardian_consent_required"] != false {
		t.Fatalf("model-supplied flags kept: %v", shoot)
	}
}

func TestShootOutputMatchesLayoutKeys(t *testing.T) {
	shoot := shootOf(t, map[string]any{"shoot": map[string]any{"wardrobe_id": "  look-a  ", "hazards": []any{"heat", "none", "heat", "water"}}}, planWith(0, location("loc-1", "park", nil)))
	if shoot["wardrobe_id"] != "look-a" {
		t.Fatalf("wardrobe not trimmed: %v", shoot["wardrobe_id"])
	}
	if !reflect.DeepEqual(shoot["hazards"], []string{"heat", "water"}) {
		t.Fatalf("hazards = %v", shoot["hazards"])
	}
}

func TestSceneWithoutTimeTakesTheDayTimeWhenThePlaceAllowsIt(t *testing.T) {
	cases := []struct {
		name    string
		dayTime string
		place   string
		scene   map[string]any
		want    string
	}{
		{"outdoor day time", "golden_evening", "street", nil, "golden_evening"},
		{"outdoor day time not allowed indoors", "golden_evening", "home", nil, "indoor"},
		{"indoor plan time is the indoor default", "indoor", "street", nil, "day"},
		{"scene time wins over the day time", "golden_evening", "street", map[string]any{"time_of_day": "blue_hour"}, "blue_hour"},
		{"unknown scene time takes the day time", "night", "park", map[string]any{"time_of_day": "noon"}, "night"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			plan := planWith(0, location("loc-1", tc.place, nil))
			plan["time_of_day"] = tc.dayTime
			scene := map[string]any{"shoot": map[string]any{"location_id": "loc-1"}}
			if tc.scene != nil {
				scene["shoot"] = mergeMaps(map[string]any{"location_id": "loc-1"}, tc.scene)
			}
			if got := shootOf(t, scene, plan)["time_of_day"]; got != tc.want {
				t.Fatalf("time_of_day = %v, want %v", got, tc.want)
			}
		})
	}
}

func TestBystandersAreOfferedOnlyWhereThePlanAllowsThem(t *testing.T) {
	scene := map[string]any{"shoot": map[string]any{"subjects": map[string]any{"bystanders": "incidental"}}}
	quiet := planWith(0, location("loc-1", "park", nil))
	if got := shootOf(t, scene, quiet)["subjects"].(map[string]any)["bystanders"]; got != "none" {
		t.Fatalf("incidental passers-by offered without a crowd: %v", got)
	}
	busy := planWith(0, location("loc-1", "park", map[string]any{"crowd": "busy"}))
	if got := shootOf(t, scene, busy)["subjects"].(map[string]any)["bystanders"]; got != "incidental" {
		t.Fatalf("incidental passers-by dropped at a busy place: %v", got)
	}
}

func mergeMaps(base map[string]any, extra map[string]any) map[string]any {
	for key, value := range extra {
		base[key] = value
	}
	return base
}
