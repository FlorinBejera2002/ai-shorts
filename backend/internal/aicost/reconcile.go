package aicost

import (
	"context"
	"encoding/json"
	"errors"
	"regexp"
	"strings"
	"time"
)

var statementAmount = regexp.MustCompile(`^-?[0-9]{1,8}(\.[0-9]{1,9})?$`)
var ErrInvalidBilling = errors.New("invalid provider billing total")

func ValidProvider(provider string) bool { return provider == OpenRouter || provider == Gemini }

func (l *Ledger) SaveBilling(ctx context.Context, month time.Time, provider, amount, reference, actor string) error {
	reference = strings.TrimSpace(reference)
	if !ValidProvider(provider) || !statementAmount.MatchString(amount) || reference == "" || len(reference) > 160 {
		return ErrInvalidBilling
	}
	nanos, ok := parseUSD(json.Number(amount))
	if !ok {
		return ErrInvalidBilling
	}
	tx, err := l.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	period := month.Format("2006-01-02")
	res, err := tx.ExecContext(ctx, `INSERT INTO ai_cost_billing(provider,month,billed_nanos,reference,updated_by)
		VALUES($1,$2,$3,$4,$5)
		ON CONFLICT (provider,month) DO UPDATE SET billed_nanos=excluded.billed_nanos,reference=excluded.reference,
			updated_at=clock_timestamp(),updated_by=excluded.updated_by
		WHERE (ai_cost_billing.billed_nanos,ai_cost_billing.reference) IS DISTINCT FROM (excluded.billed_nanos,excluded.reference)`,
		provider, period, *nanos, reference, actor)
	if err != nil {
		return err
	}
	changed, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if changed > 0 {
		_, err = tx.ExecContext(ctx, `INSERT INTO admin_audit_events(actor_user_id,action,reason,after_state)
			VALUES($1,'ai_cost_billing',$2,jsonb_build_object('provider',$3::text,'month',$4::text,'billed_usd',$5::text))`,
			actor, reference, provider, month.Format("2006-01"), amount)
		if err != nil {
			return err
		}
	}
	return tx.Commit()
}

type Verification struct {
	Checked int `json:"checked"`
	Updated int `json:"updated"`
}

// VerifyOpenRouter fills missing request costs from OpenRouter's generation
// records. Authorization failures or late records leave the costs unknown.
func (l *Ledger) VerifyOpenRouter(ctx context.Context, month time.Time, get func(context.Context, string) (json.Number, error)) (Verification, error) {
	type candidate struct{ id, providerID string }
	var result Verification
	rows, err := l.db.QueryContext(ctx, `WITH candidates AS (
			SELECT id FROM ai_cost_attempts WHERE provider='openrouter' AND cost_nanos IS NULL
			AND provider_request_id IS NOT NULL AND started_at >= $1 AND started_at < $2
			AND (verification_checked_at IS NULL OR verification_checked_at < now()-interval '10 minutes')
			ORDER BY started_at,id LIMIT 4 FOR UPDATE SKIP LOCKED
		)
		UPDATE ai_cost_attempts a SET verification_checked_at=clock_timestamp()
		FROM candidates WHERE a.id=candidates.id RETURNING a.id,a.provider_request_id`, month, month.AddDate(0, 1, 0))
	if err != nil {
		return result, err
	}
	pending := make([]candidate, 0, 4)
	for rows.Next() {
		var row candidate
		if err = rows.Scan(&row.id, &row.providerID); err != nil {
			rows.Close()
			return result, err
		}
		pending = append(pending, row)
	}
	rows.Close()
	if err = rows.Err(); err != nil {
		return result, err
	}
	for _, row := range pending {
		amount, err := get(ctx, row.providerID)
		result.Checked++
		if err != nil {
			return result, err
		}
		nanos, ok := parseUSD(amount)
		if !ok || *nanos < 0 {
			continue
		}
		if _, err = l.db.ExecContext(ctx, `UPDATE ai_cost_attempts SET cost_nanos=$2,cost_source='verified' WHERE id=$1 AND cost_nanos IS NULL`, row.id, *nanos); err != nil {
			return result, err
		}
		result.Updated++
	}
	return result, nil
}
