package admin

import (
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/julienschmidt/httprouter"
	"sneepcut/backend-go/internal/aicost"
	"sneepcut/backend-go/internal/identity"
)

func TestAICostRoutesProtectReadAndBillingActions(t *testing.T) {
	tests := []struct {
		method, path, role string
		age                time.Duration
		status             int
	}{
		{"GET", "", "", 0, http.StatusUnauthorized},
		{"GET", "", "member", 0, http.StatusForbidden},
		{"GET", "/clips", "viewer", 0, http.StatusForbidden},
		{"GET", "/users", "member", 0, http.StatusForbidden},
		{"GET", "/calls", "member", 0, http.StatusForbidden},
		{"POST", "/verify-openrouter", "member", 0, http.StatusForbidden},
		{"PUT", "/billing", "admin", time.Hour, http.StatusForbidden},
		{"GET", "", "admin", time.Hour, http.StatusBadRequest},
	}
	for _, test := range tests {
		t.Run(test.method+test.path+"/"+test.role, func(t *testing.T) {
			tokens, err := identity.NewTokens(identity.TokenConfig{Secret: routingTestSecret, Issuer: "routing-test", Audience: "routing-test", AccessLifetime: time.Hour, RefreshLifetime: 2 * time.Hour})
			if err != nil {
				t.Fatal(err)
			}
			auth := identity.NewHandler(identity.NewService(routingIdentityRepository{role: test.role}, tokens), identity.HTTPConfig{}, slog.New(slog.NewTextHandler(io.Discard, nil)))
			router := httprouter.New()
			New(nil, auth).WithAICost(aicost.New(nil), "").Register(router)
			request := httptest.NewRequest(test.method, "/api/admin/ai-cost"+test.path, strings.NewReader(`{}`))
			request.Header.Set("Content-Type", "application/json")
			if test.role != "" {
				request.Header.Set("Authorization", "Bearer "+routingToken(t, test.age))
			}
			response := httptest.NewRecorder()
			router.ServeHTTP(response, request)
			if response.Code != test.status {
				t.Fatalf("status %d, want %d: %s", response.Code, test.status, response.Body)
			}
		})
	}
}
