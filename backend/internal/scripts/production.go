package scripts

import (
	"encoding/json"
	"math"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

// Production is the client-owned filming plan stored beside a script (plan 2.1).
// The server normalizes it on generation and on save; it never calculates the sun.
type Production struct {
	SchemaVersion int                `json:"schema_version"`
	Date          string             `json:"date"`
	CityID        string             `json:"city_id"`
	Sky           string             `json:"sky"`
	TimeOfDay     string             `json:"time_of_day"`
	Locations     []Location         `json:"locations"`
	TalentCount   int                `json:"talent_count"`
	TalentMinor   bool               `json:"talent_minor"`
	Equipment     Equipment          `json:"equipment"`
	Operators     OperatorsAvailable `json:"operators_available"`
}

// Location is one place the script is filmed at.
type Location struct {
	ID           string `json:"id"`
	Label        string `json:"label"`
	Place        string `json:"place"`
	Public       bool   `json:"public"`
	PermitStatus string `json:"permit_status"`
	Noise        string `json:"noise"`
	Crowd        string `json:"crowd"`
}

// Equipment lists what the creator owns for the shoot.
type Equipment struct {
	Device       string   `json:"device"`
	Gimbal       bool     `json:"gimbal"`
	Tripod       bool     `json:"tripod"`
	Mic          []string `json:"mic"`
	Windscreen   bool     `json:"windscreen"`
	NDFilters    bool     `json:"nd_filters"`
	LightKit     bool     `json:"light_kit"`
	PowerBank    bool     `json:"power_bank"`
	SpareBattery bool     `json:"spare_battery"`
}

// OperatorsAvailable says who can handle the camera besides the creator.
type OperatorsAvailable struct {
	Solo        bool `json:"solo"`
	HelperCount int  `json:"helper_count"`
}

const maxLocationLabel = 80

// defaultProductionTimeOfDay is the brief default, mirrored in frontend/src/lib/shoot.ts.
const defaultProductionTimeOfDay = "indoor"

var locationIDPattern = regexp.MustCompile(`^[a-z0-9][a-z0-9_-]{0,39}$`)

// normalizeProduction returns the production block with every value on an
// allowlist, counting each replacement.
func normalizeProduction(raw map[string]any, counter *replacements) Production {
	production := Production{
		SchemaVersion: catalog.SchemaVersion,
		Date:          normalizeDate(raw["date"], counter),
		CityID:        counter.choiceID(raw["city_id"], cityIDs, catalog.DefaultCity),
		Sky:           counter.choice(raw["sky"], catalog.Sky, catalog.DefaultSky),
		TimeOfDay:     counter.choice(raw["time_of_day"], catalog.TimesOfDay, defaultProductionTimeOfDay),
		TalentCount:   normalizeTalentCount(raw["talent_count"], counter),
		TalentMinor:   boolean(raw["talent_minor"]),
		Equipment:     normalizeEquipment(raw["equipment"], counter),
		Operators:     normalizeOperators(raw["operators_available"], counter),
	}
	production.Locations = normalizeLocations(raw["locations"], counter)
	return production
}

// normalizeTalentCount keeps a presenter count from the catalog. An absent value
// is the default; any other value outside the list is replaced and counted.
func normalizeTalentCount(value any, counter *replacements) int {
	if value == nil {
		return catalog.DefaultTalent
	}
	count := number(value, 0)
	if count != math.Trunc(count) || !slices.Contains(catalog.TalentCounts, int(count)) {
		counter.count++
		return catalog.DefaultTalent
	}
	return int(count)
}

// normalizeSnapshot normalizes the production block of a saved snapshot and the
// shoot block of each scene against it. Snapshots without either are left as they are.
// The result is round-tripped through JSON so its types match what the database returns;
// the workspace compares saved snapshots with reflect.DeepEqual.
func normalizeSnapshot(snapshot map[string]any) map[string]any {
	rawProduction, hasProduction := snapshot["production"].(map[string]any)
	scenes, _ := snapshot["scenes"].([]any)
	if !hasProduction && !anySceneHasShoot(scenes) {
		return snapshot
	}
	counter := &replacements{}
	var production *Production
	if hasProduction {
		normalized := normalizeProduction(rawProduction, counter)
		production = &normalized
		snapshot["production"] = productionMap(normalized)
	}
	for _, value := range scenes {
		scene, _ := value.(map[string]any)
		if shoot, ok := scene["shoot"].(map[string]any); ok {
			seconds, _ := scene["duration_seconds"].(float64)
			var fitted float64
			scene["shoot"], fitted = normalizeShoot(shoot, production, legacyLightingToken(scene), seconds, counter)
			if _, present := scene["duration_seconds"]; present {
				scene["duration_seconds"] = fitted
			}
		}
	}
	return toJSONObject(snapshot)
}

// toJSONObject round-trips a value through JSON, yielding the types a stored document has.
func toJSONObject(value any) map[string]any {
	encoded, _ := json.Marshal(value)
	var result map[string]any
	_ = json.Unmarshal(encoded, &result)
	return result
}

func anySceneHasShoot(scenes []any) bool {
	for _, value := range scenes {
		if scene, _ := value.(map[string]any); scene != nil {
			if _, ok := scene["shoot"].(map[string]any); ok {
				return true
			}
		}
	}
	return false
}

func productionMap(production Production) map[string]any {
	return toJSONObject(production)
}

// normalizeDate keeps an ISO calendar date. Without a date no sun position is shown.
func normalizeDate(value any, counter *replacements) string {
	text, present := idValue(value)
	if !present {
		return ""
	}
	if _, err := time.Parse("2006-01-02", text); err != nil {
		counter.count++
		return ""
	}
	return text
}

func normalizeEquipment(value any, counter *replacements) Equipment {
	raw, _ := value.(map[string]any)
	equipment := Equipment{
		Device:       counter.choice(raw["device"], catalog.Devices, catalog.DefaultDevice),
		Gimbal:       boolean(raw["gimbal"]),
		Tripod:       boolean(raw["tripod"]),
		Windscreen:   boolean(raw["windscreen"]),
		NDFilters:    boolean(raw["nd_filters"]),
		LightKit:     boolean(raw["light_kit"]),
		PowerBank:    boolean(raw["power_bank"]),
		SpareBattery: boolean(raw["spare_battery"]),
	}
	equipment.Mic = counter.choiceList(raw["mic"], catalog.Mics, len(catalog.Mics))
	if len(equipment.Mic) == 0 {
		equipment.Mic = []string{catalog.DefaultMic}
	}
	return equipment
}

func normalizeOperators(value any, counter *replacements) OperatorsAvailable {
	raw, _ := value.(map[string]any)
	operators := OperatorsAvailable{Solo: catalog.OperatorsDefault.Solo, HelperCount: 0}
	if solo, present := raw["solo"]; present {
		operators.Solo = boolean(solo)
	}
	if helpers, present := raw["helper_count"]; present && helpers != nil {
		count := int(number(helpers, 0))
		if limit := maxHelperCount(); count < 0 || count > limit {
			counter.count++
			count = min(limit, max(0, count))
		}
		operators.HelperCount = count
	}
	return operators
}

func normalizeLocations(value any, counter *replacements) []Location {
	items, _ := value.([]any)
	locations := []Location{}
	for index, item := range items {
		block, ok := item.(map[string]any)
		if !ok {
			counter.count++
			continue
		}
		if len(locations) == catalog.MaxLocations {
			counter.count += len(items) - index
			break
		}
		location := normalizeLocation(block, locations, counter)
		if location == nil {
			continue
		}
		locations = append(locations, *location)
	}
	return locations
}

// normalizeLocation fills one location. Its id must be unique; an invalid or
// duplicate id is replaced by a generated one.
func normalizeLocation(raw map[string]any, existing []Location, counter *replacements) *Location {
	id, present := idValue(raw["id"])
	if !present || !locationIDPattern.MatchString(id) || hasLocationID(existing, id) {
		if present {
			counter.count++
		}
		id = nextLocationID(existing)
	}
	place := counter.choice(raw["place"], catalog.Places, catalog.DefaultPlace)
	public := boolean(raw["public"])
	outdoor := placeGroup(place) != "indoor" || public
	permitFallback := "none_needed"
	if outdoor {
		permitFallback = catalog.DefaultPermitStatus
	}
	return &Location{
		ID:           id,
		Label:        truncateLabel(raw["label"]),
		Place:        place,
		Public:       public,
		PermitStatus: counter.choice(raw["permit_status"], catalog.PermitStatuses, permitFallback),
		Noise:        counter.choice(raw["noise"], catalog.Noise, catalog.DefaultNoise),
		Crowd:        counter.choice(raw["crowd"], catalog.Crowd, catalog.DefaultCrowd),
	}
}

func hasLocationID(locations []Location, id string) bool {
	for _, location := range locations {
		if location.ID == id {
			return true
		}
	}
	return false
}

// nextLocationID returns the first free "loc-N" id.
func nextLocationID(existing []Location) string {
	for n := len(existing) + 1; ; n++ {
		id := "loc-" + strconv.Itoa(n)
		if !hasLocationID(existing, id) {
			return id
		}
	}
}

func truncateLabel(value any) string {
	text, _ := value.(string)
	text = strings.TrimSpace(text)
	if utf8.RuneCountInString(text) <= maxLocationLabel {
		return text
	}
	return string([]rune(text)[:maxLocationLabel])
}
