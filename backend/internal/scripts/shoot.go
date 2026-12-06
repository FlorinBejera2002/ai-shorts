package scripts

import (
	"cmp"
	"math"
	"slices"
	"strings"
	"unicode/utf8"
)

const (
	maxWardrobeIDLength = 40
	maxHazards          = 8
)

// shootFacts is what the derived flags of one scene are computed from.
type shootFacts struct {
	location   Location
	time       string
	source     string
	rig        string
	operator   string
	bystanders string
	minor      bool
	lightKit   bool
}

// motionInputs are the production limits a scene's motion must fit.
type motionInputs struct {
	place       string
	public      bool
	available   string
	avoidSelfie bool
	duration    float64
}

// shootSubjects is the subjects block of a scene in typed form.
type shootSubjects struct {
	bystanders string
	minor      bool
}

// motionBlock is a normalized motion block plus the fields other checks read.
type motionBlock struct {
	data     map[string]any
	rig      string
	operator string
	duration float64
}

// normalizeShoot returns a scene's shoot block checked against the production
// plan, and the scene's duration fitted to its motion. Derived flags are computed
// here; the model never sends them.
func normalizeShoot(raw map[string]any, production *Production, legacyLighting string, duration float64, counter *replacements) (map[string]any, float64) {
	location, locationID := resolveLocation(production, raw["location_id"], counter)
	group := placeGroup(location.Place)
	time := normalizeTimeOfDay(raw["time_of_day"], group, production, counter)
	source, exposure := normalizeLight(childMap(raw, "light"), group, time, skyOf(production), legacyLighting, counter)
	talent := talentCountOf(production)
	subjects := normalizeSubjects(childMap(raw, "subjects"), talent, talentMinor(production), allowedBystanders(production), counter)
	motion := normalizeMotion(childMap(raw, "motion"), motionInputs{
		place:       location.Place,
		public:      location.Public,
		available:   availableOperator(production),
		avoidSelfie: subjects.bystanders == "featured" || location.Crowd == "busy",
		duration:    duration,
	}, counter)
	shoot := map[string]any{
		"location_id": locationID,
		"time_of_day": time,
		"light":       map[string]any{"source": source, "exposure": exposure},
		"motion":      motion.data,
		"audio":       normalizeAudio(childMap(raw, "audio"), location, production, counter),
		"subjects":    map[string]any{"count": talent, "bystanders": subjects.bystanders, "minor_present": subjects.minor},
		"coverage":    counter.choice(raw["coverage"], catalog.Coverage, catalog.Defaults.Coverage),
		"hazards":     normalizeHazards(raw["hazards"], counter),
	}
	if wardrobe := wardrobeID(raw["wardrobe_id"]); wardrobe != "" {
		shoot["wardrobe_id"] = wardrobe
	}
	facts := shootFacts{
		location:   location,
		time:       time,
		source:     source,
		rig:        motion.rig,
		operator:   motion.operator,
		bystanders: subjects.bystanders,
		minor:      subjects.minor,
		lightKit:   production != nil && production.Equipment.LightKit,
	}
	for key, value := range derivedShootFlags(facts) {
		shoot[key] = value
	}
	return shoot, motion.duration
}

func childMap(raw map[string]any, key string) map[string]any {
	child, _ := raw[key].(map[string]any)
	return child
}

func skyOf(production *Production) string {
	if production == nil {
		return catalog.DefaultSky
	}
	return production.Sky
}

func talentMinor(production *Production) bool {
	return production != nil && production.TalentMinor
}

// talentCountOf is the number of presenters the plan records. Without a plan there is one.
func talentCountOf(production *Production) int {
	if production == nil {
		return catalog.DefaultTalent
	}
	return production.TalentCount
}

// legacyLightingToken returns the scene's old lighting token when it maps to a source.
func legacyLightingToken(scene map[string]any) string {
	token, _ := enumValue(scene["lighting"])
	if _, ok := catalog.LegacyLighting[token]; ok {
		return token
	}
	return ""
}

// resolveLocation returns the location a scene names, or the first location when
// the name is missing or unknown. Scripts without locations film in a studio.
func resolveLocation(production *Production, value any, counter *replacements) (Location, string) {
	id, present := idValue(value)
	if production == nil || len(production.Locations) == 0 {
		if present {
			counter.count++
		}
		return Location{Place: catalog.DefaultPlace, PermitStatus: "none_needed", Noise: catalog.DefaultNoise, Crowd: catalog.DefaultCrowd}, ""
	}
	for _, location := range production.Locations {
		if location.ID == id {
			return location, location.ID
		}
	}
	if present {
		counter.count++
	}
	first := production.Locations[0]
	return first, first.ID
}

// normalizeLight checks the light against the place group. Sources the place
// cannot use (for example sun_direct indoors) fall back and are counted.
func normalizeLight(raw map[string]any, group, time, sky, legacyLighting string, counter *replacements) (string, string) {
	allowed := catalog.LightSourcesByGroup[group]
	fallback := derivedLightSource(group, time, sky)
	if mapped := catalog.LegacyLighting[legacyLighting]; mapped != "" && slices.Contains(allowed, mapped) {
		fallback = mapped
	}
	source := counter.choice(raw["source"], allowed, fallback)
	exposure := counter.choice(raw["exposure"], catalog.LightExposures, catalog.ExposureBySource[source])
	return source, exposure
}

func derivedLightSource(group, time, sky string) string {
	if group == "indoor" {
		if time == "day" {
			return catalog.IndoorDayLight
		}
		return catalog.LightByTime["indoor"]
	}
	if source, ok := catalog.LightByTime[time]; ok {
		return source
	}
	return catalog.LightBySky[sky]
}

// normalizeTimeOfDay takes the scene's time when its place allows it. A missing or
// unusable time takes the brief's day time when the place allows that, and the
// place's default otherwise.
func normalizeTimeOfDay(value any, group string, production *Production, counter *replacements) string {
	allowed := catalog.TimeOfDayByGroup[group]
	fallback := catalog.DefaultTimeOfDayByGroup[group]
	if production != nil && slices.Contains(allowed, production.TimeOfDay) {
		fallback = production.TimeOfDay
	}
	return counter.choice(value, allowed, fallback)
}

// allowedBystanders are the bystander tokens a plan offers. Featured people need a
// declaration the brief does not have yet, so only incidental passers-by are
// offered, and only where a location has a crowd.
func allowedBystanders(production *Production) []string {
	if production != nil && hasCrowd(production.Locations) {
		return []string{"none", "incidental"}
	}
	return []string{"none"}
}

// normalizeSubjects takes the presenter count from the plan. A model count that
// disagrees with the plan is not used and is counted.
func normalizeSubjects(raw map[string]any, talent int, minorTalent bool, bystanders []string, counter *replacements) shootSubjects {
	if count, present := raw["count"]; present && count != nil && number(count, 1) != float64(talent) {
		counter.count++
	}
	return shootSubjects{
		bystanders: counter.choice(raw["bystanders"], bystanders, catalog.Defaults.Bystanders),
		minor:      boolean(raw["minor_present"]) || minorTalent,
	}
}

func normalizeAudio(raw map[string]any, location Location, production *Production, counter *replacements) map[string]any {
	mics, defaultMic := catalog.Mics, catalog.DefaultMic
	if production != nil && len(production.Equipment.Mic) > 0 {
		mics, defaultMic = production.Equipment.Mic, production.Equipment.Mic[0]
	}
	return map[string]any{
		"capture": counter.choice(raw["capture"], catalog.AudioCaptures, catalog.Defaults.AudioCapture),
		"mic":     counter.choice(raw["mic"], mics, defaultMic),
		"wind":    counter.choice(raw["wind"], catalog.Wind, catalog.Defaults.Wind),
		"noise":   counter.choice(raw["noise"], catalog.AudioNoise, catalog.AudioNoiseByLocationNoise[location.Noise]),
	}
}

func normalizeHazards(value any, counter *replacements) []string {
	hazards := []string{}
	for _, hazard := range counter.choiceList(value, catalog.Hazards, maxHazards) {
		if hazard != "none" {
			hazards = append(hazards, hazard)
		}
	}
	return hazards
}

func wardrobeID(value any) string {
	text, _ := value.(string)
	text = strings.TrimSpace(text)
	if utf8.RuneCountInString(text) > maxWardrobeIDLength {
		return string([]rune(text)[:maxWardrobeIDLength])
	}
	return text
}

// availableOperator is the most who can handle the camera. Without a production
// block the creator films alone.
func availableOperator(production *Production) string {
	solo, helpers := catalog.OperatorsDefault.Solo, catalog.OperatorsDefault.HelperCount
	if production != nil {
		solo, helpers = production.Operators.Solo, production.Operators.HelperCount
	}
	switch {
	case helpers >= 2:
		return "two_helpers"
	case helpers == 1:
		return "helper"
	case solo:
		return "self"
	}
	return "none"
}

// motionReasonEquipment marks a move that the rig cannot make, so it became a static tripod shot.
const motionReasonEquipment = "equipment"

// normalizeMotion keeps a preset that the place, operators, rig and keyframes
// allow. Anything else falls back to a static tripod shot (or the car preset).
// A move whose speed or turn rate is beyond the rig falls back to a static tripod
// shot with the equipment reason, which the set-up card shows.
func normalizeMotion(raw map[string]any, in motionInputs, counter *replacements) motionBlock {
	presetID := counter.choice(raw["preset"], presetIDs, catalog.PresetFallback.Default)
	keyframes := normalizeKeyframes(raw["keyframes"], counter)
	if !presetFits(catalog.Presets[presetID], in, len(keyframes)) {
		counter.count++
		presetID = fallbackPreset(in.place)
	}
	preset := catalog.Presets[presetID]
	rig := counter.choice(raw["rig"], preset.Rigs, preset.Rigs[0])
	if in.avoidSelfie && isSelfie(presetID, rig) {
		counter.count++
		presetID = fallbackPreset(in.place)
		preset = catalog.Presets[presetID]
		rig = preset.Rigs[0]
	}
	duration := fitDuration(in.duration, preset, counter)
	params, onRig := normalizeMotionParams(childMap(raw, "params"), preset, rig, duration, counter)
	if !onRig {
		return equipmentFallback(raw, in, counter)
	}
	kind := normalizeOperatorKind(childMap(raw, "operator"), preset, in.available, counter)
	data := motionData(presetID, rig, params, kind, raw, counter)
	if preset.Keyframes {
		data["keyframes"] = keyframes
	}
	return motionBlock{data: data, rig: rig, operator: kind, duration: duration}
}

// equipmentFallback is the static tripod shot of a move the rig cannot make. Its
// replacement is already counted by the parameter check that failed.
func equipmentFallback(raw map[string]any, in motionInputs, counter *replacements) motionBlock {
	presetID := catalog.PresetFallback.Default
	preset := catalog.Presets[presetID]
	rig := preset.Rigs[0]
	params, _ := normalizeMotionParams(childMap(raw, "params"), preset, rig, in.duration, counter)
	kind := normalizeOperatorKind(childMap(raw, "operator"), preset, in.available, counter)
	data := motionData(presetID, rig, params, kind, raw, counter)
	data["reason"] = motionReasonEquipment
	return motionBlock{data: data, rig: rig, operator: kind, duration: in.duration}
}

// motionData is the stored motion block that every preset shares.
func motionData(presetID, rig string, params map[string]any, kind string, raw map[string]any, counter *replacements) map[string]any {
	return map[string]any{
		"version":       1,
		"preset":        presetID,
		"params":        params,
		"rig":           rig,
		"operator":      map[string]any{"kind": kind, "count": catalog.OperatorHelpers[kind]},
		"lens":          counter.choice(raw["lens"], catalog.PhoneLenses, catalog.Defaults.Lens),
		"stabilisation": counter.choice(raw["stabilisation"], catalog.Stabilisation, defaultStabilisation(rig)),
	}
}

// presetFits checks one preset against the place, operators and keyframe rules.
// Walking presets are absent from vehicles, whip pans stay off until enabled, and
// private-only presets (a helper leading the creator) never run in a public place.
func presetFits(preset presetCatalog, in motionInputs, keyframes int) bool {
	if preset.OptIn {
		return false
	}
	if preset.Limits.PrivateOnly && in.public {
		return false
	}
	if !presetAllowedAt(preset, in.place) || operatorRank(preset.Operator) > operatorRank(in.available) {
		return false
	}
	return !preset.Keyframes || keyframes > 0
}

// limitTo keeps a value between a lower and an upper bound. A zero bound is not enforced.
func limitTo(value, lower, upper float64) float64 {
	if lower > 0 {
		value = math.Max(value, lower)
	}
	if upper > 0 {
		value = math.Min(value, upper)
	}
	return value
}

// fitDuration keeps a motion's seconds inside its preset's range, counting a change.
// A scene without a duration keeps none, so the motion is not fitted to a length it does not have.
func fitDuration(seconds float64, preset presetCatalog, counter *replacements) float64 {
	if seconds <= 0 {
		return seconds
	}
	fitted := limitTo(seconds, preset.Limits.MinDurationS, preset.Limits.MaxDurationS)
	if fitted != seconds {
		counter.count++
	}
	return fitted
}

// speedCap is the fastest the camera may travel for a preset on a rig, in m/s.
// Zero means no cap. Presets without limits are static and never capped.
func speedCap(preset presetCatalog, rig string) float64 {
	return lowestPositive(preset.Limits.MaxSpeedMps, catalog.RigLimits[rig].MaxSpeedMps, preset.Limits != motionLimits{})
}

// angleRateCap is the fastest a pan or tilt may turn for a preset on a rig, in degrees per second.
func angleRateCap(preset presetCatalog, rig string) float64 {
	return lowestPositive(preset.Limits.MaxAngleDegPS, catalog.RigLimits[rig].MaxAngleDegPS, preset.Limits != motionLimits{})
}

func lowestPositive(presetLimit, rigLimit float64, limited bool) float64 {
	if !limited {
		return 0
	}
	switch {
	case presetLimit <= 0:
		return rigLimit
	case rigLimit <= 0:
		return presetLimit
	}
	return math.Min(presetLimit, rigLimit)
}

// capRate reduces an amount so that it is covered at most at the rate over the duration,
// rounded to thousandths so that float products read as the values a person would plan.
func capRate(amount, rate, seconds float64) float64 {
	if rate <= 0 || seconds <= 0 || amount <= rate*seconds {
		return amount
	}
	return math.Round(rate*seconds*1000) / 1000
}

func fallbackPreset(place string) string {
	if place == "car_parked" {
		return catalog.PresetFallback.CarParked
	}
	return catalog.PresetFallback.Default
}

func isSelfie(presetID, rig string) bool {
	return slices.Contains(catalog.SelfiePresets, presetID) || slices.Contains(catalog.SelfieRigs, rig)
}

// normalizeOperatorKind raises a kind to what the preset needs and lowers it to
// what is available. Each change is counted.
func normalizeOperatorKind(raw map[string]any, preset presetCatalog, available string, counter *replacements) string {
	kind := counter.choice(raw["kind"], catalog.OperatorKinds, preset.Operator)
	if operatorRank(kind) < operatorRank(preset.Operator) {
		counter.count++
		kind = preset.Operator
	}
	if operatorRank(kind) > operatorRank(available) {
		counter.count++
		kind = available
	}
	return kind
}

func defaultStabilisation(rig string) string {
	if rig == "gimbal" {
		return "gimbal"
	}
	return catalog.Defaults.Stabilisation
}

// normalizeMotionParams clamps the move to the catalog ranges, then to the preset's
// distance and angle ranges. A change is counted. onRig is false when the rig cannot
// cover the move in the duration at its speed or turn rate; the move is then not
// made by this rig and the caller falls back to a static shot.
func normalizeMotionParams(raw map[string]any, preset presetCatalog, rig string, duration float64, counter *replacements) (params map[string]any, onRig bool) {
	distance := clamp(number(raw["distance_m"], 0), catalog.MotionLimits["distance_m"])
	angle := clamp(number(raw["angle_deg"], 0), catalog.MotionLimits["angle_deg"])
	rangedDistance := limitTo(distance, preset.Limits.MinDistanceM, preset.Limits.MaxDistanceM)
	rangedAngle := limitTo(angle, preset.Limits.MinAngleDeg, preset.Limits.MaxAngleDeg)
	fittedDistance := capRate(rangedDistance, speedCap(preset, rig), duration)
	fittedAngle := capRate(rangedAngle, angleRateCap(preset, rig), duration)
	if fittedDistance != distance || fittedAngle != angle {
		counter.count++
	}
	params = map[string]any{
		"distance_m": fittedDistance,
		"angle_deg":  fittedAngle,
		"side":       counter.choice(raw["side"], catalog.Sides, catalog.Defaults.Side),
	}
	return params, fittedDistance == rangedDistance && fittedAngle == rangedAngle
}

// normalizeKeyframes keeps keyframes whose time is valid and whose values are
// clamped to the catalog ranges, in time order. Invalid keyframes are counted and dropped.
func normalizeKeyframes(value any, counter *replacements) []map[string]any {
	items, _ := value.([]any)
	frames := []map[string]any{}
	for _, item := range items {
		block, _ := item.(map[string]any)
		frame := keyframe(block)
		if frame == nil || len(frames) == catalog.KeyframeLimit {
			counter.count++
			continue
		}
		frames = append(frames, frame)
	}
	slices.SortStableFunc(frames, func(first, second map[string]any) int {
		return cmp.Compare(first["t"].(float64), second["t"].(float64))
	})
	return frames
}

// keyframe returns nil when the block has no valid time.
func keyframe(block map[string]any) map[string]any {
	frame := map[string]any{}
	for field, limits := range catalog.KeyframeFields {
		parsed := number(block[field], math.NaN())
		if math.IsNaN(parsed) {
			if field == "t" {
				return nil
			}
			continue
		}
		frame[field] = clamp(parsed, limits)
	}
	return frame
}

// derivedShootFlags are the checks of plan 2.3, computed from the normalized facts.
func derivedShootFlags(facts shootFacts) map[string]any {
	outdoor := placeGroup(facts.location.Place) != "indoor" || facts.location.Public
	permit := facts.location.PermitStatus
	equipment := slices.Contains([]string{"tripod", "slider", "fixed_stand"}, facts.rig) ||
		facts.operator == "helper" || facts.operator == "two_helpers" ||
		slices.Contains([]string{"kit", "night_street", "night_practical"}, facts.source)
	night := facts.time == "night" || facts.time == "blue_hour"
	return map[string]any{
		"requires_permit":           outdoor && equipment && permit != "granted" && permit != "none_needed",
		"permit_unknown":            outdoor && permit == "unknown",
		"requires_release":          facts.bystanders == "featured" || facts.minor,
		"guardian_consent_required": facts.minor && facts.location.Public,
		"low_light":                 night && !facts.lightKit && facts.source != "night_practical",
		"bystander_risk":            facts.location.Crowd == "busy" || facts.location.Public,
	}
}
