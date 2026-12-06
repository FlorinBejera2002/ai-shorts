package scripts

import (
	"math"
	"slices"
	"strings"
)

// replacements counts the values a script carried that were not allowed and
// fell back to a default. The count is the only report; it never carries text.
type replacements struct {
	count int
}

// choice returns value when it is on the allowlist. A missing value takes the
// fallback silently; a present value that is not allowed takes it and is counted.
func (r *replacements) choice(value any, allowed []string, fallback string) string {
	token, present := enumValue(value)
	if !present {
		return fallback
	}
	if slices.Contains(allowed, token) {
		return token
	}
	r.count++
	return fallback
}

// enumValue lowercases a token and joins its words with underscores. The second
// result is false only for a missing or blank value.
func enumValue(value any) (string, bool) {
	switch typed := value.(type) {
	case nil:
		return "", false
	case string:
		token := strings.Join(strings.Fields(strings.ToLower(typed)), "_")
		return strings.ReplaceAll(token, "-", "_"), token != ""
	default:
		return "", true
	}
}

// choiceID is choice for identifiers that keep hyphens, such as city ids.
func (r *replacements) choiceID(value any, allowed []string, fallback string) string {
	token, present := idValue(value)
	if !present {
		return fallback
	}
	if slices.Contains(allowed, token) {
		return token
	}
	r.count++
	return fallback
}

// choiceList keeps the allowed entries of a list, counting every other entry and
// removing duplicates. It is used for multi-value tokens such as hazards and mics.
func (r *replacements) choiceList(value any, allowed []string, limit int) []string {
	items, _ := value.([]any)
	result := []string{}
	for _, item := range items {
		token, present := enumValue(item)
		if !present {
			continue
		}
		if !slices.Contains(allowed, token) {
			r.count++
			continue
		}
		if slices.Contains(result, token) || len(result) == limit {
			continue
		}
		result = append(result, token)
	}
	return result
}

// nearestFocalLength snaps a lens to the frontend's lens list. Ties keep the
// shorter focal length, so the result does not depend on rounding direction.
func nearestFocalLength(mm float64) int {
	best := catalog.FocalLengths[0]
	for _, candidate := range catalog.FocalLengths[1:] {
		if math.Abs(float64(candidate)-mm) < math.Abs(float64(best)-mm) {
			best = candidate
		}
	}
	return best
}

// idValue normalizes an identifier such as a location id. Unlike enumValue it keeps
// hyphens and dots, so ids match the ones the client stored.
func idValue(value any) (string, bool) {
	text, _ := value.(string)
	id := strings.ToLower(strings.TrimSpace(text))
	return id, id != ""
}

func boolean(value any) bool {
	flag, _ := value.(bool)
	return flag
}

func clamp(value float64, limits [2]float64) float64 {
	return math.Min(limits[1], math.Max(limits[0], value))
}
