package aiprovider

import (
	"errors"
	"net/http"
	"testing"
)

type failingTransport struct{ err error }

func (t failingTransport) RoundTrip(*http.Request) (*http.Response, error) { return nil, t.err }

type connectionTimeout struct{}

func (connectionTimeout) Error() string { return "dial timeout" }
func (connectionTimeout) Timeout() bool { return true }

func TestMediaConnectionTimeoutIsRetried(t *testing.T) {
	client := &http.Client{Transport: failingTransport{connectionTimeout{}}}
	_, err := MediaJSON(t.Context(), client, "https://provider.test/media", nil, map[string]any{})
	if !RetryableRequest(err) || !errors.Is(SafeFailure(err), ErrUnavailable) {
		t.Fatalf("connection timeout became a permanent failure: %v", err)
	}
	if !errors.Is(SafeFailure(ErrMediaTimeout), ErrMediaTimeout) {
		t.Fatal("an unfinished answer lost its failure category")
	}
}
