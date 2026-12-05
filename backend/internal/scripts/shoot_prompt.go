package scripts

import (
	"fmt"
	"slices"
	"strings"
)

// legacyMovementRule is the camera rule of scripts without a filming plan.
const legacyMovementRule = "Use a movement only when it has a reason and one person can do it."

// planMovementRule replaces the legacy camera rule when a plan names the operators.
const planMovementRule = "Use a movement only when a preset in the SHOOT rules fits the operators present."

// shootPrompt holds the prompt fragments that describe a filming plan. Rules and
// output are empty for scripts without a plan, and the movement rule keeps its
// legacy wording, so their prompt does not change.
type shootPrompt struct {
	rules    string
	output   string
	movement string
}

// buildShootPrompt lists only the tokens this setup allows. Labels, dates, cities,
// names and budgets never reach the model.
func buildShootPrompt(production map[string]any) shootPrompt {
	if production == nil {
		return shootPrompt{movement: legacyMovementRule}
	}
	setup := newShootSetup(normalizeProduction(production, &replacements{}))
	return shootPrompt{
		rules:    "\n\n" + setup.rules(),
		output:   setup.output(),
		movement: planMovementRule,
	}
}

// shootSetup is the subset of the vocabulary that one filming plan allows.
type shootSetup struct {
	plan       Production
	places     []string
	groups     []string
	times      []string
	sources    []string
	operators  []string
	rigs       []string
	presets    []string
	bystanders []string
}

func newShootSetup(plan Production) shootSetup {
	places := plannedPlaces(plan)
	groups := groupsOf(places)
	available := availableOperator(&plan)
	setup := shootSetup{
		plan:       plan,
		places:     places,
		groups:     groups,
		times:      tokensAt(catalog.TimesOfDay, groups, catalog.TimeOfDayByGroup),
		sources:    tokensAt(catalog.LightSources, groups, catalog.LightSourcesByGroup),
		operators:  catalog.OperatorKinds[:operatorRank(available)+1],
		bystanders: allowedBystanders(&plan),
	}
	for _, id := range presetIDs {
		preset := catalog.Presets[id]
		if preset.OptIn || preset.Keyframes || operatorRank(preset.Operator) > operatorRank(available) || !anyPlaceAllows(preset, places) {
			continue
		}
		setup.presets = append(setup.presets, id)
		for _, rig := range preset.Rigs {
			if !slices.Contains(setup.rigs, rig) {
				setup.rigs = append(setup.rigs, rig)
			}
		}
	}
	return setup
}

// plannedPlaces returns the place of each location, or the studio when none is declared.
func plannedPlaces(plan Production) []string {
	if len(plan.Locations) == 0 {
		return []string{catalog.DefaultPlace}
	}
	places := []string{}
	for _, location := range plan.Locations {
		places = append(places, location.Place)
	}
	return places
}

func groupsOf(places []string) []string {
	groups := []string{}
	for _, place := range places {
		if group := placeGroup(place); !slices.Contains(groups, group) {
			groups = append(groups, group)
		}
	}
	return groups
}

// tokensAt returns the entries of ordered that any of the groups allows.
func tokensAt(ordered, groups []string, allowedByGroup map[string][]string) []string {
	allowed := []string{}
	for _, group := range groups {
		allowed = append(allowed, allowedByGroup[group]...)
	}
	result := []string{}
	for _, token := range ordered {
		if slices.Contains(allowed, token) {
			result = append(result, token)
		}
	}
	return result
}

func anyPlaceAllows(preset presetCatalog, places []string) bool {
	for _, place := range places {
		if presetAllowedAt(preset, place) {
			return true
		}
	}
	return false
}

func hasCrowd(locations []Location) bool {
	for _, location := range locations {
		if location.Crowd != catalog.DefaultCrowd {
			return true
		}
	}
	return false
}

func (setup shootSetup) rules() string {
	lines := []string{
		"SHOOT (the creator films at these places; the app works out the camera, light and safety checks from your tokens):",
		"- Locations (location_id, place, access): " + setup.locationList(),
		"- Keep every location_id exactly as listed, and give every scene a shoot object.",
		setup.timeLine(),
		"- Light sources: " + strings.Join(setup.sources, ", "),
		"- Sky: " + setup.plan.Sky,
		"- Operators: " + strings.Join(setup.operators, ", ") + " (the creator always films; helpers are extra people)",
		"- Motion presets (preset: operator, rig):",
	}
	for _, id := range setup.presets {
		preset := catalog.Presets[id]
		lines = append(lines, fmt.Sprintf("  - %s: operator %s, rig %s", id, preset.Operator, strings.Join(preset.Rigs, " or ")))
	}
	lines = append(lines,
		"- Microphones: "+strings.Join(setup.plan.Equipment.Mic, ", "),
		"- Talent: "+talentLine(setup.plan.TalentCount)+"; minor on camera: "+yesNo(setup.plan.TalentMinor),
		"- Bystanders: "+strings.Join(setup.bystanders, ", "),
		"- Hazards: "+strings.Join(catalog.HazardsForModel, ", "),
		"RULES:",
		"- Do not invent crowds, passers-by, brands, minors, vehicles or featured people beyond what is listed.",
		"- No scene on a road, in traffic, near water, at height or on a building site, and no scene where the creator drives.",
		"- Use golden or blue light only when the time of day allows it.",
		"- Keep the camera static unless the operators allow a preset. The preset is the only movement, so camera_movement_type is ignored for scenes with a shoot motion.",
		"- Outdoors keep dialogue short because of wind and noise.",
		"- Start each location with an establishing shot and an insert before its first dialogue scene.",
		"- Never output coordinates, distances, times, permits or budgets; output only the tokens of the shoot object.",
	)
	return strings.Join(lines, "\n")
}

// timeLine lists the scene times the places allow. The day's time is named only
// when those places allow it, because the server falls back to it.
func (setup shootSetup) timeLine() string {
	choices := "Scene time_of_day must be one of: " + strings.Join(setup.times, ", ")
	if slices.Contains(setup.times, setup.plan.TimeOfDay) {
		choices = "Time of day for the day: " + setup.plan.TimeOfDay + "; a scene without time_of_day takes it. " + choices
	}
	return "- " + choices
}

func (setup shootSetup) locationList() string {
	if len(setup.plan.Locations) == 0 {
		return "none declared; use an empty location_id"
	}
	items := []string{}
	for _, location := range setup.plan.Locations {
		access := "private"
		if location.Public {
			access = "public"
		}
		items = append(items, fmt.Sprintf("%s %s %s", location.ID, location.Place, access))
	}
	return strings.Join(items, "; ")
}

func (setup shootSetup) output() string {
	return strings.Join([]string{
		`,`,
		`      "shoot": {`,
		`        "location_id": "<one of the location ids, or an empty string>",`,
		`        "time_of_day": "<one of: ` + strings.Join(setup.times, ", ") + `>",`,
		`        "light": { "source": "<one of: ` + strings.Join(setup.sources, ", ") + `>" },`,
		`        "motion": { "preset": "<one of the presets above>", "rig": "<one of: ` + strings.Join(setup.rigs, ", ") + `>", "operator": { "kind": "<one of: ` + strings.Join(setup.operators, ", ") + `>" }, "lens": "<one of: ` + strings.Join(catalog.PhoneLenses, ", ") + `>", "stabilisation": "<one of: ` + strings.Join(catalog.Stabilisation, ", ") + `>" },`,
		`        "audio": { "capture": "<one of: ` + strings.Join(catalog.AudioCaptures, ", ") + `>", "mic": "<one of the microphones above>", "wind": "<one of: ` + strings.Join(catalog.Wind, ", ") + `>" },`,
		`        "subjects": { "bystanders": "<one of: ` + strings.Join(setup.bystanders, ", ") + `>", "minor_present": <true or false> },`,
		`        "coverage": "<one of: ` + strings.Join(catalog.Coverage, ", ") + `>",`,
		`        "hazards": ["<one of: ` + strings.Join(catalog.HazardsForModel, ", ") + `>"]`,
		`      }`,
	}, "\n")
}

func yesNo(value bool) string {
	if value {
		return "yes"
	}
	return "no"
}

// talentLine describes the presenters on camera for the model.
func talentLine(count int) string {
	if count == 2 {
		return "two people"
	}
	return "one person"
}
