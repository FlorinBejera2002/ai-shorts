package story

import "testing"

func TestTakeMetadataValidateAcceptsTokens(t *testing.T) {
	valid := TakeMetadata{Place: "public_transport", TimeOfDay: "golden_evening", Operator: "helper", Bystanders: "incidental", Lens: "0.5x", Rig: "gimbal"}
	if err := valid.Validate(); err != nil {
		t.Fatalf("valid tokens rejected: %v", err)
	}
	if err := (TakeMetadata{}).Validate(); err != nil {
		t.Fatalf("empty metadata rejected: %v", err)
	}
}

func TestTakeMetadataValidateRejectsFreeText(t *testing.T) {
	for _, value := range []string{"Strada Lipscani", "rig with spaces", "UPPER", "a-b", string(make([]byte, 41))} {
		if err := (TakeMetadata{Place: value}).Validate(); err == nil {
			t.Fatalf("value %q accepted", value)
		}
	}
}
