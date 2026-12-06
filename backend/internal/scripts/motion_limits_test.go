package scripts

import "testing"

// movingScene is a scene that asks for one preset, its rig and its params.
func movingScene(seconds float64, preset, rig string, params map[string]any) map[string]any {
	motion := map[string]any{"preset": preset, "params": params}
	if rig != "" {
		motion["rig"] = rig
	}
	return map[string]any{"duration_seconds": seconds, "shoot": map[string]any{"motion": motion}}
}

// assertEquipmentFallback checks that a move the rig cannot make became a static tripod shot with its reason.
func assertEquipmentFallback(t *testing.T, motion map[string]any) {
	t.Helper()
	if motion["preset"] != "static_tripod" || motion["reason"] != "equipment" {
		t.Fatalf("move beyond the rig kept: %v", motion)
	}
}

func TestPrivateOnlyPresetNeedsPrivatePlace(t *testing.T) {
	scene := movingScene(5, "helper_lead", "", nil)
	public := planWith(1, location("loc-1", "studio", map[string]any{"public": true}))
	if motionOf(shootOf(t, scene, public))["preset"] != "static_tripod" {
		t.Fatal("helper_lead kept in a public studio")
	}
	private := planWith(1, location("loc-1", "studio", nil))
	if motionOf(shootOf(t, scene, private))["preset"] != "helper_lead" {
		t.Fatal("helper_lead dropped in a private studio")
	}
}

func TestSelfieWalkBeyondTheRigFallsBackToTripod(t *testing.T) {
	plan := planWith(0, location("loc-1", "park", nil))
	scene := movingScene(2, "walk_selfie", "selfie_stick", map[string]any{"distance_m": 3})
	shoot := shootOf(t, scene, plan)
	assertEquipmentFallback(t, motionOf(shoot))
	if warningsOf(t, scene, plan) == 0 {
		t.Fatal("equipment fallback not counted as a replacement")
	}
}

func TestSelfieWalkWithinTheRigKeepsItsMove(t *testing.T) {
	plan := planWith(0, location("loc-1", "park", nil))
	scene := movingScene(2, "walk_selfie", "selfie_stick", map[string]any{"distance_m": 1.8})
	motion := motionOf(shootOf(t, scene, plan))
	if motion["preset"] != "walk_selfie" {
		t.Fatalf("selfie walk at 0.9 m/s replaced: %v", motion)
	}
	if _, reasoned := motion["reason"]; reasoned {
		t.Fatalf("move within the rig carries a reason: %v", motion)
	}
}

func TestSliderBeyondItsSpeedFallsBackToTripod(t *testing.T) {
	plan := planWith(1, location("loc-1", "park", nil))
	scene := movingScene(3, "helper_push_in", "slider", map[string]any{"distance_m": 3})
	assertEquipmentFallback(t, motionOf(shootOf(t, scene, plan)))
}

func TestMotionDurationFitsThePreset(t *testing.T) {
	plan := planWith(1, location("loc-1", "park", nil))
	long := normalizeOneScene(t, movingScene(8, "helper_push_in", "handheld", map[string]any{"distance_m": 2}), plan)
	if long["duration_seconds"] != 6.0 {
		t.Fatalf("push-in kept %v seconds, want 6", long["duration_seconds"])
	}
	short := normalizeOneScene(t, movingScene(1.5, "helper_push_in", "handheld", map[string]any{"distance_m": 2}), plan)
	if short["duration_seconds"] != 3.0 {
		t.Fatalf("push-in kept %v seconds, want 3", short["duration_seconds"])
	}
}

func TestTripodTiltBeyondItsRateFallsBackToTripod(t *testing.T) {
	plan := planWith(1, location("loc-1", "studio", nil))
	tilt := movingScene(1, "tripod_tilt", "tripod", map[string]any{"angle_deg": 45})
	assertEquipmentFallback(t, motionOf(shootOf(t, tilt, plan)))
}

func TestTripodPanAngleBelowItsRangeIsRaised(t *testing.T) {
	plan := planWith(1, location("loc-1", "studio", nil))
	pan := movingScene(2, "tripod_pan", "tripod", map[string]any{"angle_deg": 10})
	motion := motionOf(shootOf(t, pan, plan))
	if motion["preset"] != "tripod_pan" || motion["params"].(map[string]any)["angle_deg"] != 15.0 {
		t.Fatalf("pan angle below the preset range not raised to 15 degrees: %v", motion)
	}
}

func TestSceneWithoutDurationKeepsNoDuration(t *testing.T) {
	plan := planWith(1, location("loc-1", "park", nil))
	scene := map[string]any{
		"shoot": map[string]any{"motion": map[string]any{
			"preset": "helper_push_in",
			"rig":    "handheld",
			"params": map[string]any{"distance_m": 2},
		}},
	}
	snapshot := normalizeSnapshot(map[string]any{"production": plan, "scenes": []any{scene}})
	first := snapshot["scenes"].([]any)[0].(map[string]any)
	if _, present := first["duration_seconds"]; present {
		t.Fatalf("scene without a duration gained one: %v", first["duration_seconds"])
	}
	motion := motionOf(first["shoot"].(map[string]any))
	if motion["preset"] != "helper_push_in" || motion["params"].(map[string]any)["distance_m"] != 2.0 {
		t.Fatalf("motion without a duration was fitted to a length: %v", motion)
	}
}

func TestStaticShotsAreNotCapped(t *testing.T) {
	plan := planWith(0, location("loc-1", "studio", nil))
	scene := movingScene(1, "static_tripod", "tripod", map[string]any{"angle_deg": 90, "distance_m": 4})
	shoot := shootOf(t, scene, plan)
	params := motionOf(shoot)["params"].(map[string]any)
	if params["angle_deg"] != 90.0 || params["distance_m"] != 4.0 {
		t.Fatalf("tripod shot changed by a rate limit: %v", params)
	}
	if warningsOf(t, scene, plan) != 0 {
		t.Fatal("static shot counted a replacement")
	}
}

func TestCustomKeyframesAreKeptInTimeOrder(t *testing.T) {
	counter := &replacements{}
	frames := normalizeKeyframes([]any{
		map[string]any{"t": 2.0, "camera_x": 1.0},
		map[string]any{"t": 0.0, "camera_x": 0.0},
		map[string]any{"t": 1.0, "camera_x": 0.5},
	}, counter)
	for index, want := range []float64{0, 1, 2} {
		if frames[index]["t"] != want {
			t.Fatalf("keyframe %d at %v, want %v", index, frames[index]["t"], want)
		}
	}
	if counter.count != 0 {
		t.Fatalf("sorting counted %d replacements", counter.count)
	}
}
