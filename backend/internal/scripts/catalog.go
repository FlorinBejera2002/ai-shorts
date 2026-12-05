package scripts

import (
	_ "embed"
	"encoding/json"
	"slices"
)

// shootCatalogJSON is the shared shooting vocabulary (prompts/shoot.json). The
// frontend mirrors it as SHOOT_CATALOG in frontend/src/lib/shoot.ts, and
// tests/shoot.test.mjs compares the two.
//
//go:embed prompts/shoot.json
var shootCatalogJSON []byte

type cityCatalog struct {
	ID       string  `json:"id"`
	Lat      float64 `json:"lat"`
	Lon      float64 `json:"lon"`
	Timezone string  `json:"timezone"`
}

type presetCatalog struct {
	Operator  string       `json:"operator"`
	Rigs      []string     `json:"rigs"`
	Groups    []string     `json:"groups"`
	Places    []string     `json:"places"`
	Limits    motionLimits `json:"limits"`
	OptIn     bool         `json:"optIn"`
	Keyframes bool         `json:"keyframes"`
}

// motionLimits bound one preset. A zero value is not enforced.
type motionLimits struct {
	MinDistanceM  float64 `json:"minDistanceM"`
	MaxDistanceM  float64 `json:"maxDistanceM"`
	MinAngleDeg   float64 `json:"minAngleDeg"`
	MaxAngleDeg   float64 `json:"maxAngleDeg"`
	MinDurationS  float64 `json:"minDurationS"`
	MaxDurationS  float64 `json:"maxDurationS"`
	MaxSpeedMps   float64 `json:"maxSpeedMps"`
	MaxAngleDegPS float64 `json:"maxAngleDegPerS"`
	PrivateOnly   bool    `json:"privateOnly"`
}

// rigLimit is what one rig can do with the camera. A zero value is not enforced.
type rigLimit struct {
	MaxSpeedMps   float64 `json:"maxSpeedMps"`
	MaxAngleDegPS float64 `json:"maxAngleDegPerS"`
}

type shootDefaults struct {
	Lighting      string `json:"lighting"`
	VoiceEmotion  string `json:"voiceEmotion"`
	Lens          string `json:"lens"`
	LensMm        int    `json:"lensMm"`
	Rig           string `json:"rig"`
	Operator      string `json:"operator"`
	AudioCapture  string `json:"audioCapture"`
	Wind          string `json:"wind"`
	Bystanders    string `json:"bystanders"`
	Coverage      string `json:"coverage"`
	Stabilisation string `json:"stabilisation"`
	Side          string `json:"side"`
}

type operatorsDefault struct {
	Solo        bool `json:"solo"`
	HelperCount int  `json:"helperCount"`
}

type fallbackPresets struct {
	CarParked string `json:"carParked"`
	Default   string `json:"default"`
}

type shootCatalog struct {
	SchemaVersion int           `json:"schemaVersion"`
	DefaultCity   string        `json:"defaultCity"`
	Cities        []cityCatalog `json:"cities"`
	Sky           []string      `json:"sky"`
	DefaultSky    string        `json:"defaultSky"`
	MaxLocations  int           `json:"maxLocations"`
	TalentCounts  []int         `json:"talentCounts"`
	DefaultTalent int           `json:"defaultTalentCount"`

	PlaceGroups  map[string][]string `json:"placeGroups"`
	Places       []string            `json:"places"`
	DefaultPlace string              `json:"defaultPlace"`

	PermitStatuses      []string         `json:"permitStatus"`
	DefaultPermitStatus string           `json:"defaultPermitStatus"`
	Noise               []string         `json:"noise"`
	DefaultNoise        string           `json:"defaultNoise"`
	Crowd               []string         `json:"crowd"`
	DefaultCrowd        string           `json:"defaultCrowd"`
	Mics                []string         `json:"mics"`
	DefaultMic          string           `json:"defaultMic"`
	Devices             []string         `json:"devices"`
	DefaultDevice       string           `json:"defaultDevice"`
	OperatorsDefault    operatorsDefault `json:"defaultOperators"`

	TimesOfDay              []string            `json:"timesOfDay"`
	TimeOfDayByGroup        map[string][]string `json:"timeOfDayByGroup"`
	DefaultTimeOfDayByGroup map[string]string   `json:"defaultTimeOfDayByGroup"`
	LightSources            []string            `json:"lightSources"`
	LightSourcesByGroup     map[string][]string `json:"lightSourcesByGroup"`
	LightByTime             map[string]string   `json:"lightByTime"`
	LightBySky              map[string]string   `json:"lightBySky"`
	IndoorDayLight          string              `json:"indoorDayLight"`
	LightExposures          []string            `json:"lightExposures"`
	ExposureBySource        map[string]string   `json:"exposureBySource"`
	LegacyLighting          map[string]string   `json:"legacyLighting"`
	Defaults                shootDefaults       `json:"defaults"`
	VoiceEmotions           []string            `json:"voiceEmotions"`

	Rigs                      []string                 `json:"rigs"`
	OperatorKinds             []string                 `json:"operatorKinds"`
	OperatorHelpers           map[string]int           `json:"operatorHelpers"`
	Stabilisation             []string                 `json:"stabilisation"`
	PhoneLenses               []string                 `json:"phoneLenses"`
	FocalLengths              []int                    `json:"focalLengths"`
	AudioCaptures             []string                 `json:"audioCaptures"`
	Wind                      []string                 `json:"wind"`
	AudioNoise                []string                 `json:"audioNoise"`
	AudioNoiseByLocationNoise map[string]string        `json:"audioNoiseByLocationNoise"`
	Bystanders                []string                 `json:"bystanders"`
	Coverage                  []string                 `json:"coverage"`
	Hazards                   []string                 `json:"hazards"`
	HazardsForModel           []string                 `json:"hazardsForModel"`
	Sides                     []string                 `json:"sides"`
	MotionLimits              map[string][2]float64    `json:"motionLimits"`
	KeyframeLimit             int                      `json:"keyframeLimit"`
	KeyframeFields            map[string][2]float64    `json:"keyframeFields"`
	RigLimits                 map[string]rigLimit      `json:"rigLimits"`
	Presets                   map[string]presetCatalog `json:"presets"`
	PresetFallback            fallbackPresets          `json:"presetFallback"`
	SelfiePresets             []string                 `json:"selfiePresets"`
	SelfieRigs                []string                 `json:"selfieRigs"`
}

var catalog shootCatalog

// Sorted ids keep prompt lines and allowlists independent of map iteration.
var (
	presetIDs      []string
	cityIDs        []string
	lightingTokens []string
)

func init() {
	if err := json.Unmarshal(shootCatalogJSON, &catalog); err != nil {
		panic(err)
	}
	for id := range catalog.Presets {
		presetIDs = append(presetIDs, id)
	}
	slices.Sort(presetIDs)
	for _, city := range catalog.Cities {
		cityIDs = append(cityIDs, city.ID)
	}
	for token := range catalog.LegacyLighting {
		lightingTokens = append(lightingTokens, token)
	}
	slices.Sort(lightingTokens)
}

// placeGroup returns indoor, vehicle or outdoor for a place; unknown places are outdoor.
func placeGroup(place string) string {
	for _, group := range []string{"indoor", "vehicle"} {
		if slices.Contains(catalog.PlaceGroups[group], place) {
			return group
		}
	}
	return "outdoor"
}

// presetAllowedAt reports whether a preset can be filmed at a place of this group.
func presetAllowedAt(preset presetCatalog, place string) bool {
	if slices.Contains(preset.Places, place) {
		return true
	}
	return slices.Contains(preset.Groups, placeGroup(place))
}

func operatorRank(kind string) int {
	return slices.Index(catalog.OperatorKinds, kind)
}

// maxHelperCount is the largest number of helpers any operator kind needs.
func maxHelperCount() int {
	most := 0
	for _, helpers := range catalog.OperatorHelpers {
		most = max(most, helpers)
	}
	return most
}
