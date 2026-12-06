package scripts

import (
	"encoding/json"
	"testing"
)

func mustJSON(t *testing.T, value any) string {
	t.Helper()
	encoded, err := json.Marshal(value)
	if err != nil {
		t.Fatal(err)
	}
	return string(encoded)
}

func TestEnumValueKeepsIdentifiersIntact(t *testing.T) {
	if got, _ := enumValue("Soft key-left"); got != "soft_key_left" {
		t.Fatalf("enumValue = %q", got)
	}
	if got, _ := idValue(" Loc-1 "); got != "loc-1" {
		t.Fatalf("idValue = %q", got)
	}
}
