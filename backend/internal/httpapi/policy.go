package httpapi

import (
	"context"
	"net"
	"net/http"
	"sneepcut/backend-go/internal/httpx"
	"strings"
	"time"
)

type PolicyConfig struct{ AllowedHosts []string }

func Policy(next http.Handler, cfg PolicyConfig) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		host := r.Host
		if parsed, _, err := net.SplitHostPort(host); err == nil {
			host = parsed
		}
		host = strings.TrimSuffix(strings.ToLower(host), ".")
		valid := false
		for _, allowed := range cfg.AllowedHosts {
			if strings.ToLower(allowed) == host {
				valid = true
				break
			}
		}
		if !valid {
			httpx.Error(w, 400, "Host is not allowed")
			return
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		duration := 20 * time.Second
		readDuration := 15 * time.Second
		if r.URL.Path == "/api/scripts/generate" || r.URL.Path == "/api/assistant/chat" {
			duration = 100 * time.Second
		}
		if r.URL.Path == "/api/upload" || r.URL.Path == "/api/upload/direct" || r.URL.Path == "/api/user/brand/logo" || r.URL.Path == "/api/brand/logo" || r.URL.Path == "/api/publishing/media" && r.Method == http.MethodPost || r.URL.Path == "/api/feedback" && r.Method == http.MethodPost {
			duration = 10 * time.Minute
			readDuration = 10 * time.Minute
		}
		if r.URL.Path == "/api/upload" || r.URL.Path == "/api/upload/direct" {
			// Phone uploads of large originals over mobile data regularly exceed
			// ten minutes; match the browser's 30-minute transfer allowance.
			duration = 30 * time.Minute
			readDuration = 30 * time.Minute
		}
		if r.Method == http.MethodPost && strings.HasPrefix(r.URL.Path, "/api/stories/") && strings.HasSuffix(r.URL.Path, "/assets") && strings.Count(r.URL.Path, "/") == 4 {
			// Registration reads every packet and hashes the original after upload.
			// Its handler cannot extend an earlier middleware deadline; a normal
			// 20-second API budget rejected valid large/high-resolution videos.
			// Keep the short read deadline for this small JSON request.
			duration = 15 * time.Minute
		}
		if strings.HasPrefix(r.URL.Path, "/media/publish/") {
			// TikTok and phones download whole videos from here, so the response
			// needs more time than a normal API request.
			duration = 10 * time.Minute
		}
		if r.URL.Path == "/api/user/data" && r.Method == http.MethodDelete {
			duration = 2 * time.Minute
		}
		controller := http.NewResponseController(w)
		_ = controller.SetReadDeadline(time.Now().Add(readDuration))
		_ = controller.SetWriteDeadline(time.Now().Add(duration))
		ctx, cancel := context.WithTimeout(r.Context(), duration)
		defer cancel()
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}
