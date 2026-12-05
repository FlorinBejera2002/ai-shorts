package story

import (
	"errors"
	"regexp"
)

// TakeMetadata records how a filmed take was made, so a later filter can find
// takes by place, light, crew or gear. Every value is a short token from the
// filming plan; free text is never stored here.
type TakeMetadata struct {
	Place      string `json:"place,omitempty"`
	TimeOfDay  string `json:"time_of_day,omitempty"`
	Operator   string `json:"operator,omitempty"`
	Bystanders string `json:"bystanders,omitempty"`
	Lens       string `json:"lens,omitempty"`
	Rig        string `json:"rig,omitempty"`
}

var takeTokenPattern = regexp.MustCompile(`^[a-z0-9_.]{0,40}$`)

// ErrInvalidTakeMetadata reports a take whose metadata is not made of plain tokens.
var ErrInvalidTakeMetadata = errors.New("invalid take metadata")

// Validate accepts only short lowercase tokens for every field.
func (m TakeMetadata) Validate() error {
	for _, token := range []string{m.Place, m.TimeOfDay, m.Operator, m.Bystanders, m.Lens, m.Rig} {
		if !takeTokenPattern.MatchString(token) {
			return ErrInvalidTakeMetadata
		}
	}
	return nil
}
