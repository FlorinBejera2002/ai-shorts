package aicost

import (
	"net/http"
	"testing"
	"time"
)

func TestOpenRouterTranscriptionExtractsChargeAndGenerationHeader(t *testing.T) {
	headers := http.Header{"X-Generation-Id": {"gen-audio"}}
	metadata := readMetadata(OpenRouter, headers, []byte(`{"text":"private audio text","usage":{"seconds":19,"input_tokens":11,"output_tokens":5,"cost":0.001234567}}`))
	amount, source := metadata.charge(Attempt{Target: Target{Provider: OpenRouter}}, "")
	if metadata.RequestID != "gen-audio" || amount == nil || *amount != 1234567 || source != "reported" ||
		metadata.Usage == nil || metadata.Usage.Input != 11 || metadata.Usage.Output != 5 {
		t.Fatalf("unexpected metadata=%+v charge=%v source=%q", metadata, amount, source)
	}
}

func TestGeminiEstimateAccountsForAudioCacheAndThinking(t *testing.T) {
	response := `{"usageMetadata":{"promptTokenCount":1000,"cachedContentTokenCount":100,"candidatesTokenCount":100,
		"thoughtsTokenCount":200,"promptTokensDetails":[{"modality":"TEXT","tokenCount":800},{"modality":"AUDIO","tokenCount":200}],
		"cacheTokensDetails":[{"modality":"TEXT","tokenCount":50},{"modality":"AUDIO","tokenCount":50}]}}`
	metadata := readMetadata(Gemini, nil, []byte(response))
	before := flash2027.Add(-time.Hour)
	for _, item := range []struct {
		model string
		at    time.Time
		want  int64
	}{
		{"gemini-2.5-flash", before, 1131500},
		{"gemini-3.8-flash", before, 1807500},
		{"gemini-3.8-flash", flash2027, 3615000},
	} {
		amount, known := estimateGemini(item.model, item.at, *metadata.Usage)
		if !known || amount != item.want {
			t.Fatalf("%s at %s got %d,%t want %d", item.model, item.at, amount, known, item.want)
		}
	}
	for _, model := range []string{"gemini-2.5-flash", "unknown"} {
		if _, known := estimateGemini(model, before, Usage{Input: 1000}); known {
			t.Fatalf("priced unknown modality or route for %s", model)
		}
	}
}
