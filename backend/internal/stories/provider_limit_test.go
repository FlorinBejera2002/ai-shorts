package stories

import (
	"fmt"
	"net/http"
	"testing"

	"sneepcut/backend-go/internal/aiprovider"
)

// Source analysis wraps a transcription failure twice before the run ends; the
// spending limit must still reach the persisted message.
func TestProviderLimitSurvivesTheSourceAnalysisChain(t *testing.T) {
	limit := aiprovider.SafeFailure(&aiprovider.RequestError{StatusCode: http.StatusForbidden, LimitSource: "openrouter_key_limit"})
	err := fmt.Errorf("analyze source s1: %w", fmt.Errorf("aligned transcription is unavailable: %w", limit))
	if got := providerFailureMessage(err); got != "AI provider API-key spending limit was reached" {
		t.Fatalf("message: %q", got)
	}
}
