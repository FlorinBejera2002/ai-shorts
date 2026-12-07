package identity

import (
	"context"
	"net/http"
	"strings"
	"time"

	"sneepcut/backend-go/internal/aicost"
	"sneepcut/backend-go/internal/entitlements"
)

type principalKey struct{}

// Current is populated by Require and its variants. Features never accept a
// browser-supplied user ID as authentication.
func Current(r *http.Request) AuthResponse {
	principal, _ := r.Context().Value(principalKey{}).(AuthResponse)
	return principal
}

func bearer(r *http.Request) string {
	scheme, token, found := strings.Cut(r.Header.Get("Authorization"), " ")
	if !found || !strings.EqualFold(scheme, "Bearer") || strings.ContainsAny(token, " \t\r\n") {
		return ""
	}
	return token
}

func (h *Handler) require(next http.HandlerFunc, member, recent, allowDeletion bool) http.Handler {
	return h.originPolicy(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var principal AuthResponse
		var err error
		if allowDeletion {
			principal, err = h.service.currentUserForDeletion(r.Context(), bearer(r))
		} else {
			principal, err = h.service.CurrentUser(r.Context(), bearer(r))
		}
		if err != nil {
			h.authError(w, err)
			return
		}
		if member && principal.User.AccessRole != "member" && principal.User.AccessRole != "admin" {
			h.writeError(w, http.StatusForbidden, "This account has read-only access")
			return
		}
		if entitlements.RequiresClipCreation(r.Method, r.URL.Path) && !entitlements.ClipCreation(principal.User.Plan, principal.User.AccessRole) {
			h.write(w, http.StatusPaymentRequired, map[string]any{"error": "clip_plan_required", "message": "Creating clips requires a clip plan"})
			return
		}
		now := h.service.tokens.now().Unix()
		if recent && (principal.AuthenticatedAt > now || now-principal.AuthenticatedAt > int64((10*time.Minute).Seconds())) {
			h.write(w, http.StatusForbidden, map[string]any{"error": "reauthentication_required", "message": "Sign in again to continue"})
			return
		}
		ctx := aicost.WithAttribution(r.Context(), aicost.Attribution{UserID: principal.User.ID})
		next.ServeHTTP(w, r.WithContext(context.WithValue(ctx, principalKey{}, principal)))
	}))
}

func (h *Handler) Require(next http.HandlerFunc) http.Handler {
	return h.require(next, false, false, false)
}
func (h *Handler) RequireMember(next http.HandlerFunc) http.Handler {
	return h.require(next, true, false, false)
}
func (h *Handler) RequireRecent(next http.HandlerFunc) http.Handler {
	return h.require(next, false, true, false)
}

// RequireAdmin protects the separate operations console. Authorization is
// checked from the current database-backed session on every request, so role
// changes and suspensions take effect without trusting browser state.
func (h *Handler) RequireAdmin(next http.HandlerFunc) http.Handler {
	return h.requireAdmin(next, false)
}

func (h *Handler) RequireRecentAdmin(next http.HandlerFunc) http.Handler {
	return h.requireAdmin(next, true)
}

func (h *Handler) requireAdmin(next http.HandlerFunc, recent bool) http.Handler {
	return h.require(func(w http.ResponseWriter, r *http.Request) {
		if Current(r).User.AccessRole != "admin" {
			h.writeError(w, http.StatusForbidden, "Administrator access is required")
			return
		}
		next(w, r)
	}, false, recent, false)
}

// Account deletion needs a valid recent session even after its durable marker
// blocks ordinary access, so a failed billing/media step can be retried.
func (h *Handler) RequireForDeletion(next http.HandlerFunc) http.Handler {
	return h.require(next, false, true, true)
}

// RequireDeletionAuth permits the account service to select the proof required
// by the existing account: password for credentials or recent OAuth login.
func (h *Handler) RequireDeletionAuth(next http.HandlerFunc) http.Handler {
	return h.require(next, false, false, true)
}
func (h *Handler) Policy(next http.Handler) http.Handler { return h.originPolicy(next) }

// WithPrincipal returns a context carrying principal as the current user. Feature
// packages use it in tests that replace the session middleware.
func WithPrincipal(ctx context.Context, principal AuthResponse) context.Context {
	return context.WithValue(ctx, principalKey{}, principal)
}
