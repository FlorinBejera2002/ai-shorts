package aicost

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
	"testing"
	"time"

	"sneepcut/backend-go/internal/testdb"
)

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(req *http.Request) (*http.Response, error) { return f(req) }

func TestLedgerRetriesDeliveriesAndReconciliation(t *testing.T) {
	db := testdb.Open(t)
	ctx := context.Background()
	const userID = "00000000-0000-0000-0000-000000000101"
	const jobID = "00000000-0000-0000-0000-000000000102"
	const monthID = "2026-12-01"
	month, _ := time.Parse("2006-01-02", monthID)
	_, err := db.Exec(`INSERT INTO users(id,email,provider,credits,plan) VALUES($1,'ledger-fixture@example.test','credentials',0,'free')`, userID)
	if err != nil {
		t.Fatal(err)
	}
	_, err = db.Exec(`INSERT INTO jobs(id,user_id,source_type,status,progress,num_clips_requested,aspect_ratio,subtitle_style,include_brand,credits_charged)
		VALUES($1,$2,'youtube','done',100,2,'9:16','clean',false,0)`, jobID, userID)
	if err != nil {
		t.Fatal(err)
	}
	_, err = db.Exec(`INSERT INTO clips(id,job_id,user_id,title,viral_score,start_time,end_time,duration,file_path,file_size,resolution,aspect_ratio,has_subtitles)
		VALUES('00000000-0000-0000-0000-000000000103',$1,$2,'Fixture',0,0,10,10,'synthetic',1,'1080x1920','9:16',false),
		('00000000-0000-0000-0000-000000000104',$1,$2,'Fixture',0,0,10,10,'synthetic',1,'1080x1920','9:16',false)`, jobID, userID)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = db.Exec(`DELETE FROM clips WHERE id = '00000000-0000-0000-0000-000000000103'`); err != nil {
		t.Fatal(err)
	}
	ledger := New(db)
	scope := Attribution{UserID: userID, JobID: jobID, Workflow: "youtube"}
	seen := 0
	client := ledger.Wrap(&http.Client{Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
		seen++
		var count int
		if err := db.QueryRow(`SELECT count(*) FROM ai_cost_attempts WHERE job_id=$1`, jobID).Scan(&count); err != nil || count != seen {
			t.Fatalf("dispatch preceded persistence count=%d, error=%v", count, err)
		}
		if seen == 1 {
			return nil, errors.New("fixture timeout")
		}
		body := `{"choices":[{"message":{"content":"private fixture text"}}],"usage":{"cost":0.18},"id":"gen-paid"}`
		if seen == 3 {
			body = `{"choices":[],"id":"gen-to-verify"}`
		}
		return &http.Response{StatusCode: http.StatusOK, Header: http.Header{}, Body: io.NopCloser(strings.NewReader(body)), Request: r}, nil
	})}, Target{OpenRouter, "vendor/fixture", "highlights"})
	for i := 0; i < 3; i++ {
		req, err := http.NewRequestWithContext(WithAttribution(ctx, scope), http.MethodPost, "https://provider.invalid", nil)
		if err != nil {
			t.Fatal(err)
		}
		response, err := client.Do(req)
		if i == 0 {
			if err == nil {
				t.Fatal("expected transport timeout")
			}
			continue
		}
		if err != nil {
			t.Fatal(err)
		}
		_, _ = io.Copy(io.Discard, response.Body)
		_ = response.Body.Close()
	}
	gemini, err := ledger.Start(ctx, Target{Gemini, "gemini-2.5-flash", "scripts"}, Attribution{UserID: userID})
	if err != nil {
		t.Fatal(err)
	}
	metadata := readMetadata(Gemini, nil, []byte(`{"responseId":"gem-synthetic","usageMetadata":{"promptTokenCount":1000,
		"promptTokensDetails":[{"modality":"TEXT","tokenCount":1000}],"candidatesTokenCount":100,"thoughtsTokenCount":100}}`))
	if err = ledger.Finish(ctx, gemini, 200, metadata); err != nil {
		t.Fatal(err)
	}
	if _, err = db.Exec(`UPDATE ai_cost_attempts SET started_at='2026-12-11 UTC'; UPDATE ai_cost_deliveries SET delivered_at='2026-12-12 UTC'`); err != nil {
		t.Fatal(err)
	}
	status, err := ledger.VerifyOpenRouter(ctx, month, func(_ context.Context, id string) (json.Number, error) {
		if id != "gen-to-verify" {
			t.Fatalf("looked up unexpected ID %s", id)
		}
		return "0.02", nil
	})
	if err != nil || status != (Verification{Checked: 1, Updated: 1}) {
		t.Fatalf("verification %+v, error %v", status, err)
	}
	for _, entry := range []struct{ provider, amount string }{{OpenRouter, "0.20"}, {Gemini, "0.030"}} {
		for range 2 {
			if err = ledger.SaveBilling(ctx, month, entry.provider, entry.amount, "Synthetic billing export", userID); err != nil {
				t.Fatal(err)
			}
		}
	}
	summary, err := ledger.Summary(ctx, month)
	if err != nil {
		t.Fatal(err)
	}
	if summary.Attempts != 4 || summary.Unknown != 1 || summary.DeliveredClips != 2 || numberUSD(summary.CostPerClipUSD) != .1 ||
		numberUSD(summary.TotalUSD) != .2008 || summary.Providers[0].Status != "incomplete" ||
		summary.Providers[1].Status != "difference" || numberUSD(summary.Providers[1].DifferenceUSD) != .0292 {
		t.Fatalf("unexpected report %+v providers %+v", summary, summary.Providers)
	}
	users, err := ledger.Users(ctx, month, 1, 25, "LEDGER-FIXTURE")
	if err != nil || users.Total != 1 || len(users.Items) != 1 || users.Items[0].Unknown != 1 ||
		users.Items[0].DeliveredClips != 2 || numberUSD(users.Items[0].CostPerClipUSD) != .1 {
		t.Fatalf("unexpected users %+v error %v", users, err)
	}
	users, err = ledger.Users(ctx, month, 2, 25, "")
	if err != nil || users.Total != 1 || len(users.Items) != 0 {
		t.Fatalf("unexpected empty page %+v error %v", users, err)
	}
	calls, err := ledger.Calls(ctx, month, 1, 25, OpenRouter)
	if err != nil || calls.Total != 3 || len(calls.Items) != 3 {
		t.Fatalf("unexpected calls page %+v error %v", calls, err)
	}
	clips, err := ledger.Clips(ctx, month, 1, 25)
	if err != nil || clips.Total != 2 || len(clips.Items) != 2 {
		t.Fatalf("unexpected clips page %+v error %v", clips, err)
	}
	for _, clip := range clips.Items {
		if numberUSD(clip.USD) != .1 || clip.Unknown != 1 || clip.JobID != jobID {
			t.Fatalf("unexpected clip allocation %+v", clip)
		}
	}
	clips, err = ledger.Clips(ctx, month, 2, 25)
	if err != nil || clips.Total != 2 || len(clips.Items) != 0 {
		t.Fatalf("unexpected empty clips page %+v error %v", clips, err)
	}
	var auditEntries, privateContent int
	if err = db.QueryRow(`SELECT (SELECT count(*) FROM admin_audit_events WHERE action='ai_cost_billing'),
		(SELECT count(*) FROM ai_cost_attempts WHERE usage::text LIKE '%private fixture%')`).Scan(&auditEntries, &privateContent); err != nil ||
		auditEntries != 2 || privateContent != 0 {
		t.Fatalf("audit entries=%d private content=%d error=%v", auditEntries, privateContent, err)
	}
	summary, err = ledger.Summary(ctx, month.AddDate(0, 1, 0))
	if err != nil || summary.Attempts != 0 || summary.CostPerClipUSD != nil || summary.DeliveredClips != 0 {
		t.Fatalf("unexpected empty period %+v error=%v", summary, err)
	}
}

func numberUSD(value *float64) float64 {
	if value == nil {
		return -1
	}
	return *value
}
