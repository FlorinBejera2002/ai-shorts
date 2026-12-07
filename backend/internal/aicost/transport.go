package aicost

import (
	"bytes"
	"context"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"sync"
	"time"
)

type recorder interface {
	Start(context.Context, Target, Attribution) (Attempt, error)
	Finish(context.Context, Attempt, int, Metadata) error
}

// Wrap is installed only on billed inference clients. The ledger row is durable
// before dispatch, so a crash or network timeout leaves a visible unknown cost.
func (l *Ledger) Wrap(client *http.Client, target Target) *http.Client {
	if l == nil {
		return client
	}
	wrapped := *client
	next := wrapped.Transport
	if next == nil {
		next = http.DefaultTransport
	}
	wrapped.Transport = &meteredTransport{next: next, recorder: l, target: target}
	return &wrapped
}

type meteredTransport struct {
	next     http.RoundTripper
	recorder recorder
	target   Target
}

func (t *meteredTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	ctx, cancel := context.WithTimeout(req.Context(), 3*time.Second)
	attempt, err := t.recorder.Start(ctx, t.target, attribution(ctx))
	cancel()
	if err != nil {
		if req.Body != nil {
			_ = req.Body.Close()
		}
		slog.Error("Record AI request before dispatch", "provider", t.target.Provider, "task", t.target.Task, "error", err)
		return nil, errors.New("AI cost ledger is unavailable")
	}
	finish := func(status int, metadata Metadata) {
		var finishErr error
		for range 2 {
			ctx, cancel := context.WithTimeout(context.WithoutCancel(req.Context()), 2*time.Second)
			finishErr = t.recorder.Finish(ctx, attempt, status, metadata)
			cancel()
			if finishErr == nil {
				return
			}
		}
		slog.Error("Finalize AI request accounting", "attempt", attempt.ID, "error", finishErr)
	}
	response, err := t.next.RoundTrip(req)
	if err != nil {
		finish(0, Metadata{})
		return response, err
	}
	body := &meteredResponseBody{ReadCloser: response.Body}
	body.finish = func() {
		finish(response.StatusCode, readMetadata(t.target.Provider, response.Header, body.captured.Bytes()))
	}
	response.Body = body
	return response, nil
}

type meteredResponseBody struct {
	io.ReadCloser
	captured bytes.Buffer
	once     sync.Once
	finish   func()
}

func (b *meteredResponseBody) Read(p []byte) (int, error) {
	n, err := b.ReadCloser.Read(p)
	if remaining := (2 << 20) - b.captured.Len(); n > 0 && remaining > 0 {
		b.captured.Write(p[:min(n, remaining)])
	}
	return n, err
}

func (b *meteredResponseBody) Close() error {
	err := b.ReadCloser.Close()
	b.once.Do(b.finish)
	return err
}
