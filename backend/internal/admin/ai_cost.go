package admin

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/julienschmidt/httprouter"
	"sneepcut/backend-go/internal/aicost"
	"sneepcut/backend-go/internal/aiprovider"
	"sneepcut/backend-go/internal/httpx"
	"sneepcut/backend-go/internal/identity"
	"sneepcut/backend-go/internal/openrouter"
)

func (h *Handler) WithAICost(ledger *aicost.Ledger, openRouterKey string) *Handler {
	h.aiCost = ledger
	h.openRouter = openrouter.New(openRouterKey, "", "")
	return h
}

func (h *Handler) registerAICost(router *httprouter.Router) {
	if h.aiCost == nil {
		return
	}
	router.Handler(http.MethodGet, "/api/admin/ai-cost", h.auth.RequireAdmin(h.costSummary))
	router.Handler(http.MethodGet, "/api/admin/ai-cost/users", h.auth.RequireAdmin(h.costUsers))
	router.Handler(http.MethodGet, "/api/admin/ai-cost/clips", h.auth.RequireAdmin(h.costClips))
	router.Handler(http.MethodGet, "/api/admin/ai-cost/calls", h.auth.RequireAdmin(h.costCalls))
	router.Handler(http.MethodPut, "/api/admin/ai-cost/billing", h.auth.RequireRecentAdmin(h.saveCostBilling))
	router.Handler(http.MethodPost, "/api/admin/ai-cost/verify-openrouter", h.auth.RequireAdmin(h.verifyOpenRouter))
}

func costMonth(w http.ResponseWriter, value string) (time.Time, bool) {
	month, err := time.Parse("2006-01", value)
	if err != nil || month.Format("2006-01") != value || month.Year() < 2026 || month.After(time.Now().UTC()) {
		httpx.Error(w, http.StatusBadRequest, "Alege o lună validă.")
		return time.Time{}, false
	}
	return month, true
}

func (h *Handler) costSummary(w http.ResponseWriter, r *http.Request) {
	month, ok := costMonth(w, r.URL.Query().Get("month"))
	if !ok {
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	summary, err := h.aiCost.Summary(ctx, month)
	if err != nil {
		h.costError(w, "read AI costs", err)
		return
	}
	httpx.JSON(w, http.StatusOK, summary)
}

func (h *Handler) costUsers(w http.ResponseWriter, r *http.Request) {
	params := r.URL.Query()
	month, ok := costMonth(w, params.Get("month"))
	if !ok {
		return
	}
	query := strings.TrimSpace(params.Get("q"))
	if len(query) > 120 {
		httpx.Error(w, http.StatusBadRequest, "Căutarea este prea lungă.")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	result, err := h.aiCost.Users(ctx, month, boundedInt(params.Get("page"), 1, 1, 100000), 25, query)
	if err != nil {
		h.costError(w, "read user AI costs", err)
		return
	}
	httpx.JSON(w, http.StatusOK, result)
}

func (h *Handler) costCalls(w http.ResponseWriter, r *http.Request) {
	params := r.URL.Query()
	month, ok := costMonth(w, params.Get("month"))
	if !ok {
		return
	}
	provider := params.Get("provider")
	if provider != "" && !aicost.ValidProvider(provider) {
		httpx.Error(w, http.StatusBadRequest, "Alege un furnizor valid.")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	result, err := h.aiCost.Calls(ctx, month, boundedInt(params.Get("page"), 1, 1, 100000), 25, provider)
	if err != nil {
		h.costError(w, "read AI calls", err)
		return
	}
	httpx.JSON(w, http.StatusOK, result)
}

func (h *Handler) costClips(w http.ResponseWriter, r *http.Request) {
	params := r.URL.Query()
	month, ok := costMonth(w, params.Get("month"))
	if !ok {
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	result, err := h.aiCost.Clips(ctx, month, boundedInt(params.Get("page"), 1, 1, 100000), 25)
	if err != nil {
		h.costError(w, "read delivered clip AI costs", err)
		return
	}
	httpx.JSON(w, http.StatusOK, result)
}

func (h *Handler) saveCostBilling(w http.ResponseWriter, r *http.Request) {
	var input struct{ Month, Provider, Amount, Reference string }
	if !httpx.Read(w, r, &input, 4096) {
		return
	}
	month, ok := costMonth(w, input.Month)
	if !ok {
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	err := h.aiCost.SaveBilling(ctx, month, input.Provider, input.Amount, input.Reference, identity.Current(r).User.ID)
	if errors.Is(err, aicost.ErrInvalidBilling) {
		httpx.Error(w, http.StatusBadRequest, "Verifică suma în USD și referința raportului.")
		return
	}
	if err != nil {
		h.costError(w, "record AI billing total", err)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]bool{"saved": true})
}

func (h *Handler) verifyOpenRouter(w http.ResponseWriter, r *http.Request) {
	month, ok := costMonth(w, r.URL.Query().Get("month"))
	if !ok {
		return
	}
	if h.openRouter.Key == "" {
		httpx.Error(w, http.StatusServiceUnavailable, "Verificarea OpenRouter nu este configurată.")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 18*time.Second)
	defer cancel()
	result, err := h.aiCost.VerifyOpenRouter(ctx, month, h.openRouter.GenerationCost)
	if errors.Is(err, aiprovider.ErrNotConfigured) || errors.Is(err, openrouter.ErrCreditUnavailable) {
		httpx.Error(w, http.StatusServiceUnavailable, "Verificarea OpenRouter nu este disponibilă acum.")
		return
	}
	if err != nil {
		h.costError(w, "verify OpenRouter calls", err)
		return
	}
	httpx.JSON(w, http.StatusOK, result)
}

func (h *Handler) costError(w http.ResponseWriter, operation string, err error) {
	slog.Error(operation, "error", err)
	httpx.Error(w, http.StatusInternalServerError, "Datele de cost nu sunt disponibile acum.")
}
