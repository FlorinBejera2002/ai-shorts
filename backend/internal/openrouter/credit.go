package openrouter

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"sneepcut/backend-go/internal/aiprovider"
)

var ErrCreditUnavailable = errors.New("AI credit is unavailable")
var errGenerationNotFound = errors.New("AI generation is not available")

// Credit is what the configured key can still spend and has spent, in USD.
type Credit struct {
	Available  float64 `json:"available"`
	SpentToday float64 `json:"spentToday"`
	SpentMonth float64 `json:"spentMonth"`
}

// GenerationCost looks up the amount billed for a particular request.
func (c *Client) GenerationCost(ctx context.Context, id string) (json.Number, error) {
	if c.Key == "" {
		return "", aiprovider.ErrNotConfigured
	}
	var generation struct {
		ID   string      `json:"id"`
		Cost json.Number `json:"total_cost"`
	}
	err := c.account(ctx, "/generation?"+url.Values{"id": {id}}.Encode(), &generation)
	if errors.Is(err, errGenerationNotFound) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	if generation.ID != id {
		return "", ErrCreditUnavailable
	}
	return generation.Cost, nil
}

// Credit reads the account balance and the key's own limit; the smaller one
// stops the work. Reading them costs nothing.
func (c *Client) Credit(ctx context.Context) (Credit, error) {
	if c.Key == "" {
		return Credit{}, aiprovider.ErrNotConfigured
	}
	var key struct {
		Remaining *float64 `json:"limit_remaining"`
		Today     float64  `json:"usage_daily"`
		Month     float64  `json:"usage_monthly"`
	}
	if err := c.account(ctx, "/key", &key); err != nil {
		return Credit{}, err
	}
	var balance struct {
		Bought *float64 `json:"total_credits"`
		Used   float64  `json:"total_usage"`
	}
	if err := c.account(ctx, "/credits", &balance); err != nil || balance.Bought == nil {
		// A key limit alone would promise money that the account may not have.
		return Credit{}, ErrCreditUnavailable
	}
	available := *balance.Bought - balance.Used
	if key.Remaining != nil {
		available = min(available, *key.Remaining)
	}
	return Credit{Available: max(0, available), SpentToday: key.Today, SpentMonth: key.Month}, nil
}

func (c *Client) account(ctx context.Context, path string, result any) error {
	ctx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, strings.TrimRight(c.BaseURL, "/")+path, nil)
	if err != nil {
		return ErrCreditUnavailable
	}
	request.Header.Set("Authorization", "Bearer "+c.Key)
	client := http.Client{}
	if c.HTTP != nil {
		client = *c.HTTP
	}
	client.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	response, err := client.Do(request)
	if err != nil {
		return ErrCreditUnavailable
	}
	defer func() { _ = response.Body.Close() }()
	if response.StatusCode == http.StatusNotFound && strings.HasPrefix(path, "/generation?") {
		return errGenerationNotFound
	}
	if response.StatusCode != http.StatusOK {
		return ErrCreditUnavailable
	}
	if json.NewDecoder(io.LimitReader(response.Body, 64<<10)).Decode(&struct {
		Data any `json:"data"`
	}{result}) != nil {
		return ErrCreditUnavailable
	}
	return nil
}
