package openrouter

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestCreditIsTheSmallerOfBalanceAndKeyLimit(t *testing.T) {
	for name, test := range map[string]struct {
		key, credits string
		available    float64
		fails        bool
	}{
		"key limit":       {`{"data":{"limit_remaining":0.5,"usage_daily":1,"usage_monthly":7}}`, `{"data":{"total_credits":200,"total_usage":52}}`, .5, false},
		"account balance": {`{"data":{"limit_remaining":50,"usage_daily":1,"usage_monthly":7}}`, `{"data":{"total_credits":200,"total_usage":190}}`, 10, false},
		"unlimited key":   {`{"data":{"limit_remaining":null,"usage_daily":1,"usage_monthly":7}}`, `{"data":{"total_credits":200,"total_usage":52}}`, 148, false},
		"overdrawn":       {`{"data":{"limit_remaining":null,"usage_daily":1,"usage_monthly":7}}`, `{"data":{"total_credits":10,"total_usage":11}}`, 0, false},
		"no balance":      {`{"data":{"limit_remaining":5}}`, "", 0, true},
	} {
		server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			body := map[string]string{"/key": test.key, "/credits": test.credits}[r.URL.Path]
			if body == "" || r.Method != http.MethodGet || r.Header.Get("Authorization") != "Bearer secret" {
				w.WriteHeader(http.StatusForbidden)
				return
			}
			_, _ = w.Write([]byte(body))
		}))
		client := New("secret", "", "")
		client.BaseURL = server.URL
		credit, err := client.Credit(context.Background())
		server.Close()
		if (err != nil) != test.fails || credit.Available != test.available || !test.fails && (credit.SpentToday != 1 || credit.SpentMonth != 7) {
			t.Errorf("%s: %+v %v", name, credit, err)
		}
	}
}
