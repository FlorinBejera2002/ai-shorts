package aicost

import (
	"encoding/json"
	"math"
	"math/big"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// Metadata is the small, content-free subset of provider responses used for accounting.
type Metadata struct {
	RequestID string      `json:"requestId"`
	Model     string      `json:"model"`
	CostUSD   json.Number `json:"costUsd"`
	Usage     *Usage      `json:"usage"`
}

type Usage struct {
	Input       int64    `json:"inputTokens"`
	Output      int64    `json:"outputTokens"`
	Cached      int64    `json:"cachedTokens,omitempty"`
	Thinking    int64    `json:"thinkingTokens,omitempty"`
	Audio       *int64   `json:"audioInputTokens,omitempty"`
	CachedAudio *int64   `json:"cachedAudioTokens,omitempty"`
	Seconds     *float64 `json:"audioSeconds,omitempty"`
}

type openAIUsage struct {
	Cost          json.Number `json:"cost"`
	Prompt        *int64      `json:"prompt_tokens"`
	Completion    *int64      `json:"completion_tokens"`
	Input         *int64      `json:"input_tokens"`
	Output        *int64      `json:"output_tokens"`
	Seconds       *float64    `json:"seconds"`
	PromptDetails struct {
		Cached int64  `json:"cached_tokens"`
		Audio  *int64 `json:"audio_tokens"`
	} `json:"prompt_tokens_details"`
	CompletionDetails struct {
		Reasoning int64 `json:"reasoning_tokens"`
	} `json:"completion_tokens_details"`
}

type modalityTokens struct {
	Modality string `json:"modality"`
	Tokens   int64  `json:"tokenCount"`
}

type geminiUsage struct {
	Prompt        *int64           `json:"promptTokenCount"`
	Candidates    int64            `json:"candidatesTokenCount"`
	Thoughts      int64            `json:"thoughtsTokenCount"`
	Cached        int64            `json:"cachedContentTokenCount"`
	PromptDetails []modalityTokens `json:"promptTokensDetails"`
	CacheDetails  []modalityTokens `json:"cacheTokensDetails"`
}

func readMetadata(provider string, headers http.Header, payload []byte) Metadata {
	var envelope struct {
		ID       string       `json:"id"`
		Model    string       `json:"model"`
		Response string       `json:"responseId"`
		Version  string       `json:"modelVersion"`
		OpenAI   *openAIUsage `json:"usage"`
		Gemini   *geminiUsage `json:"usageMetadata"`
	}
	metadata := Metadata{RequestID: headers.Get("X-Generation-Id")}
	if provider == Gemini {
		metadata.RequestID = headers.Get("X-Goog-Request-Id")
	}
	if json.Unmarshal(payload, &envelope) != nil {
		return metadata
	}
	switch provider {
	case OpenRouter:
		if envelope.ID != "" {
			metadata.RequestID = envelope.ID
		}
		metadata.Model = envelope.Model
		if usage := envelope.OpenAI; usage != nil {
			metadata.CostUSD = usage.Cost
			input, output := usage.Prompt, usage.Completion
			if input == nil {
				input = usage.Input
			}
			if output == nil {
				output = usage.Output
			}
			if input != nil || output != nil || usage.Seconds != nil {
				metadata.Usage = &Usage{Input: number(input), Output: number(output), Cached: usage.PromptDetails.Cached,
					Thinking: usage.CompletionDetails.Reasoning, Audio: usage.PromptDetails.Audio, Seconds: usage.Seconds}
			}
		}
	case Gemini:
		if envelope.Response != "" {
			metadata.RequestID = envelope.Response
		}
		metadata.Model = envelope.Version
		if usage := envelope.Gemini; usage != nil && usage.Prompt != nil {
			metadata.Usage = &Usage{Input: *usage.Prompt, Output: usage.Candidates, Thinking: usage.Thoughts, Cached: usage.Cached,
				Audio: audioTokens(usage.PromptDetails, *usage.Prompt), CachedAudio: audioTokens(usage.CacheDetails, usage.Cached)}
		}
	}
	return metadata
}

func number(value *int64) int64 {
	if value == nil {
		return 0
	}
	return *value
}

func audioTokens(details []modalityTokens, total int64) *int64 {
	var audio, accounted int64
	for _, entry := range details {
		if entry.Tokens < 0 || entry.Tokens > 100_000_000 {
			return nil
		}
		accounted += entry.Tokens
		if entry.Modality == "AUDIO" {
			audio += entry.Tokens
		}
	}
	if accounted != total {
		return nil
	}
	return &audio
}

const NanosPerUSD = 1_000_000_000

func parseUSD(value json.Number) (*int64, bool) {
	raw := value.String()
	amount, err := strconv.ParseFloat(raw, 64)
	if len(raw) > 64 || err != nil || math.IsNaN(amount) || math.IsInf(amount, 0) || math.Abs(amount) > 10_000_000 {
		return nil, false
	}
	var nanos int64
	if math.Abs(amount) < 0.499/NanosPerUSD {
		return &nanos, true
	}
	exact, ok := new(big.Rat).SetString(raw)
	if !ok {
		return nil, false
	}
	exact.Mul(exact, big.NewRat(NanosPerUSD, 1))
	if exact.Sign() < 0 {
		exact.Sub(exact, big.NewRat(1, 2))
	} else {
		exact.Add(exact, big.NewRat(1, 2))
	}
	nanos = new(big.Int).Quo(exact.Num(), exact.Denom()).Int64()
	return &nanos, true
}

func (m Metadata) charge(attempt Attempt, model string) (*int64, string) {
	if attempt.Target.Provider == OpenRouter {
		if nanos, ok := parseUSD(m.CostUSD); ok && *nanos >= 0 {
			return nanos, "reported"
		}
		return nil, ""
	}
	if m.Usage == nil {
		return nil, ""
	}
	if nanos, ok := estimateGemini(model, attempt.StartedAt, *m.Usage); ok {
		return &nanos, "estimated"
	}
	return nil, ""
}

type geminiRate struct {
	input, output, cached, audio, cachedAudio int64
}

var flash2027 = time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC)

// Standard paid-tier Developer API rates in nanodollars per token.
// https://ai.google.dev/gemini-api/docs/pricing
func geminiRates(model string, at time.Time, input int64) (geminiRate, bool) {
	switch strings.TrimPrefix(model, "models/") {
	case "gemini-2.5-flash":
		return geminiRate{input: 300, output: 2500, cached: 30, audio: 1000, cachedAudio: 100}, true
	case "gemini-2.5-pro":
		if input > 200_000 {
			return geminiRate{input: 2500, output: 15000, cached: 250}, true
		}
		return geminiRate{input: 1250, output: 10000, cached: 125}, true
	case "gemini-3.8-flash":
		if !at.Before(flash2027) {
			return geminiRate{input: 1500, output: 7500, cached: 150}, true
		}
		return geminiRate{input: 750, output: 3750, cached: 75}, true
	case "gemini-4-argon", "gemini-4-carbon":
		return geminiRate{input: 4000, output: 20000, cached: 200}, true
	default:
		return geminiRate{}, false
	}
}

func estimateGemini(model string, at time.Time, u Usage) (int64, bool) {
	for _, count := range []int64{u.Input, u.Output, u.Cached, u.Thinking, number(u.Audio), number(u.CachedAudio)} {
		if count < 0 || count > 100_000_000 {
			return 0, false
		}
	}
	rate, ok := geminiRates(model, at, u.Input)
	if !ok || u.Cached > u.Input {
		return 0, false
	}
	nanos := (u.Input-u.Cached)*rate.input + u.Cached*rate.cached + (u.Output+u.Thinking)*rate.output
	if rate.audio != 0 {
		audio, cachedAudio := number(u.Audio), number(u.CachedAudio)
		if (u.Input > 0 && u.Audio == nil) || (u.Cached > 0 && u.CachedAudio == nil) ||
			cachedAudio > audio || cachedAudio > u.Cached || audio-cachedAudio > u.Input-u.Cached {
			return 0, false
		}
		nanos += (audio-cachedAudio)*(rate.audio-rate.input) + cachedAudio*(rate.cachedAudio-rate.cached)
	}
	return nanos, true
}
