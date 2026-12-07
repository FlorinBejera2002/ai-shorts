package aicost

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"net/http"
	"strings"
	"time"

	"github.com/julienschmidt/httprouter"
	"sneepcut/backend-go/internal/httpx"
)

func (l *Ledger) StudioRegistration(secret string) func(*httprouter.Router) {
	expected := sha256.Sum256([]byte(secret))
	studioOnly := func(handler http.HandlerFunc) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			given := sha256.Sum256([]byte(r.Header.Get("X-Studio-Agent-Secret")))
			if len(strings.TrimSpace(secret)) < 32 || subtle.ConstantTimeCompare(given[:], expected[:]) != 1 {
				httpx.Error(w, http.StatusUnauthorized, "Studio authentication required")
				return
			}
			ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
			defer cancel()
			handler(w, r.WithContext(ctx))
		}
	}
	return func(router *httprouter.Router) {
		router.HandlerFunc(http.MethodPost, "/api/internal/ai-cost/studio", studioOnly(l.startStudio))
		router.HandlerFunc(http.MethodPut, "/api/internal/ai-cost/studio/:id", studioOnly(l.finishStudio))
	}
}

func (l *Ledger) startStudio(w http.ResponseWriter, r *http.Request) {
	var input struct{ Provider, Model, UserID, OperationID string }
	if !httpx.Read(w, r, &input, 4096) {
		return
	}
	if !ValidProvider(input.Provider) || !providerLabel.MatchString(input.Model) || !UUID.MatchString(input.UserID) {
		httpx.Error(w, http.StatusBadRequest, "Invalid Studio call")
		return
	}
	if !UUID.MatchString(input.OperationID) {
		input.OperationID = ""
	}
	scope := Attribution{UserID: input.UserID, OperationID: input.OperationID, Workflow: "studio"}
	attempt, err := l.Start(r.Context(), Target{input.Provider, input.Model, "studio_editing"}, scope)
	if err != nil {
		httpx.Error(w, http.StatusServiceUnavailable, "Studio cost ledger is unavailable")
		return
	}
	httpx.JSON(w, http.StatusCreated, map[string]string{"id": attempt.ID})
}

func (l *Ledger) finishStudio(w http.ResponseWriter, r *http.Request) {
	id := httprouter.ParamsFromContext(r.Context()).ByName("id")
	var input struct {
		Status   int      `json:"status"`
		Metadata Metadata `json:"metadata"`
	}
	if !httpx.Read(w, r, &input, 4096) {
		return
	}
	if !UUID.MatchString(id) || (input.Status != 0 && (input.Status < 100 || input.Status > 599)) {
		httpx.Error(w, http.StatusBadRequest, "Invalid Studio attempt")
		return
	}
	attempt, err := l.AttemptForStudio(r.Context(), id)
	if err == nil {
		err = l.Finish(r.Context(), attempt, input.Status, input.Metadata)
	}
	if err != nil {
		httpx.Error(w, http.StatusServiceUnavailable, "Studio cost ledger is unavailable")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
