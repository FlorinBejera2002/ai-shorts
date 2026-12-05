package scripts

import (
	"slices"
	"testing"
)

// TestCatalogIsInternallyConsistent guards the shared vocabulary that the frontend mirrors.
func TestCatalogIsInternallyConsistent(t *testing.T) {
	for group, places := range catalog.PlaceGroups {
		for _, place := range places {
			if !slices.Contains(catalog.Places, place) {
				t.Fatalf("group %s lists unknown place %s", group, place)
			}
		}
	}
	for _, place := range catalog.Places {
		if placeGroup(place) == "" || len(groupsOfPlace(place)) != 1 {
			t.Fatalf("place %s must belong to exactly one group", place)
		}
	}
	checkIn(t, "defaultPlace", catalog.DefaultPlace, catalog.Places)
	checkIn(t, "defaultSky", catalog.DefaultSky, catalog.Sky)
	checkIn(t, "defaultMic", catalog.DefaultMic, catalog.Mics)
	checkIn(t, "defaultDevice", catalog.DefaultDevice, catalog.Devices)
	checkIn(t, "defaultCity", catalog.DefaultCity, cityIDs)
	checkIn(t, "defaults.lighting", catalog.Defaults.Lighting, lightingTokens)
	checkIn(t, "defaults.voiceEmotion", catalog.Defaults.VoiceEmotion, catalog.VoiceEmotions)
	checkIn(t, "defaults.lens", catalog.Defaults.Lens, catalog.PhoneLenses)
	checkIn(t, "defaults.side", catalog.Defaults.Side, catalog.Sides)
	checkIn(t, "defaults.stabilisation", catalog.Defaults.Stabilisation, catalog.Stabilisation)
	checkIn(t, "defaults.coverage", catalog.Defaults.Coverage, catalog.Coverage)
	checkIn(t, "defaults.audioCapture", catalog.Defaults.AudioCapture, catalog.AudioCaptures)
	checkIn(t, "defaults.wind", catalog.Defaults.Wind, catalog.Wind)
	checkIn(t, "defaults.bystanders", catalog.Defaults.Bystanders, catalog.Bystanders)
	checkIn(t, "defaultOperators", catalog.OperatorKinds[0], catalog.OperatorKinds)
	for group, time := range catalog.DefaultTimeOfDayByGroup {
		checkIn(t, "defaultTimeOfDay "+group, time, catalog.TimeOfDayByGroup[group])
	}
	for group, sources := range catalog.LightSourcesByGroup {
		for _, source := range sources {
			checkIn(t, "light source of "+group, source, catalog.LightSources)
		}
	}
	for _, source := range []string{catalog.IndoorDayLight} {
		checkIn(t, "indoor day light", source, catalog.LightSources)
	}
	for _, source := range catalog.LightByTime {
		checkIn(t, "light by time", source, catalog.LightSources)
	}
	for _, source := range catalog.LightBySky {
		checkIn(t, "light by sky", source, catalog.LightSources)
	}
	for source, exposure := range catalog.ExposureBySource {
		checkIn(t, "exposure of "+source, exposure, catalog.LightExposures)
		checkIn(t, "exposure source", source, catalog.LightSources)
	}
	for legacy, source := range catalog.LegacyLighting {
		checkIn(t, "legacy lighting "+legacy, source, catalog.LightSources)
	}
	for id, preset := range catalog.Presets {
		checkIn(t, "operator of "+id, preset.Operator, catalog.OperatorKinds)
		if len(preset.Rigs) == 0 {
			t.Fatalf("preset %s has no rig", id)
		}
		for _, rig := range preset.Rigs {
			checkIn(t, "rig of "+id, rig, catalog.Rigs)
		}
		for _, group := range preset.Groups {
			checkIn(t, "group of "+id, group, keysOf(catalog.PlaceGroups))
		}
		for _, place := range preset.Places {
			checkIn(t, "place of "+id, place, catalog.Places)
		}
	}
	checkIn(t, "fallback", catalog.PresetFallback.Default, presetIDs)
	checkIn(t, "car fallback", catalog.PresetFallback.CarParked, presetIDs)
	if catalog.Presets[catalog.PresetFallback.Default].Operator != "none" {
		t.Fatal("the fallback preset must not need an operator")
	}
	for _, hazard := range catalog.HazardsForModel {
		checkIn(t, "model hazard", hazard, catalog.Hazards)
	}
}

// TestFocalLengthsMatchFrontendLensList pins the list that frontend/src/lib/filming-setup.ts
// exports as CAMERA_FOCAL_LENGTHS. Change both together.
func TestFocalLengthsMatchFrontendLensList(t *testing.T) {
	want := []int{10, 12, 16, 20, 24, 28, 35, 50, 70, 85, 100, 135}
	if !slices.Equal(catalog.FocalLengths, want) {
		t.Fatalf("focal lengths = %v, want %v", catalog.FocalLengths, want)
	}
}

func TestLegacyLightingTokensAreTheFive(t *testing.T) {
	want := []string{"dramatic_backlight", "flat_daylight", "product_softbox", "soft_key_left", "window_right"}
	if !slices.Equal(lightingTokens, want) {
		t.Fatalf("legacy lighting = %v", lightingTokens)
	}
}

func TestCatalogCitiesUseBucharestTimezone(t *testing.T) {
	for _, city := range catalog.Cities {
		if city.Timezone != "Europe/Bucharest" || city.Lat == 0 || city.Lon == 0 {
			t.Fatalf("city %s has no coordinates or timezone: %+v", city.ID, city)
		}
	}
}

func checkIn(t *testing.T, label, value string, allowed []string) {
	t.Helper()
	if !slices.Contains(allowed, value) {
		t.Fatalf("%s = %q is not in the catalog list %v", label, value, allowed)
	}
}

func groupsOfPlace(place string) []string {
	groups := []string{}
	for group, places := range catalog.PlaceGroups {
		if slices.Contains(places, place) {
			groups = append(groups, group)
		}
	}
	return groups
}

func keysOf(groups map[string][]string) []string {
	keys := []string{}
	for key := range groups {
		keys = append(keys, key)
	}
	return keys
}
