package aicost

import (
	"context"
	"encoding/json"
	"time"
)

type Summary struct {
	Attempts          int64      `json:"attempts"`
	Unknown           int64      `json:"unknown"`
	Unattributed      int64      `json:"unattributed"`
	DeliveredClips    int64      `json:"deliveredClips"`
	TotalUSD          *float64   `json:"totalUsd"`
	CostPerClipUSD    *float64   `json:"costPerClipUsd"`
	GenerationUnknown int64      `json:"generationUnknown"`
	Providers         []Provider `json:"providers"`
}

type Provider struct {
	Name          string     `json:"name"`
	Attempts      int64      `json:"attempts"`
	Unknown       int64      `json:"unknown"`
	RecordedUSD   *float64   `json:"recordedUsd"`
	BilledUSD     *float64   `json:"billedUsd"`
	DifferenceUSD *float64   `json:"differenceUsd"`
	Reference     *string    `json:"reference"`
	UpdatedAt     *time.Time `json:"updatedAt"`
	Status        string     `json:"status"`
}

// Clip unit cost is the month's creation spend divided by the month's first
// deliveries. Failed jobs and reruns consume creation spend too. Editing and
// standalone AI tools are included only in the overall and user totals.
const monthlyAttempts = `
	SELECT * FROM ai_cost_attempts WHERE started_at >= $1 AND started_at < $2`
const monthlyDeliveries = `
	SELECT * FROM ai_cost_deliveries WHERE delivered_at >= $1 AND delivered_at < $2`
const generation = `job_id IS NOT NULL AND workflow <> 'clip_edit'`

func (l *Ledger) Summary(ctx context.Context, month time.Time) (Summary, error) {
	var summary Summary
	end := month.AddDate(0, 1, 0)
	err := l.db.QueryRowContext(ctx, `WITH attempts AS (`+monthlyAttempts+`),
		deliveries AS (SELECT count(*) AS clips FROM (`+monthlyDeliveries+`) delivered)
		SELECT count(*), count(*) FILTER (WHERE cost_nanos IS NULL), count(*) FILTER (WHERE user_id IS NULL),
			deliveries.clips, sum(cost_nanos)/1e9,
			sum(cost_nanos) FILTER (WHERE `+generation+`)/nullif(deliveries.clips,0)/1e9,
			count(*) FILTER (WHERE (`+generation+`) AND cost_nanos IS NULL)
		FROM attempts CROSS JOIN deliveries GROUP BY deliveries.clips
		UNION ALL SELECT 0,0,0,clips,NULL,NULL,0 FROM deliveries WHERE NOT EXISTS (SELECT 1 FROM attempts)`, month, end).
		Scan(&summary.Attempts, &summary.Unknown, &summary.Unattributed, &summary.DeliveredClips, &summary.TotalUSD, &summary.CostPerClipUSD, &summary.GenerationUnknown)
	if err != nil {
		return Summary{}, err
	}
	rows, err := l.db.QueryContext(ctx, `WITH totals AS (
			SELECT provider, count(*) AS attempts, count(*) FILTER (WHERE cost_nanos IS NULL) AS unknown, sum(cost_nanos) AS tracked
			FROM (`+monthlyAttempts+`) attempts GROUP BY provider
		)
		SELECT p.name, coalesce(t.attempts,0), coalesce(t.unknown,0), t.tracked/1e9, b.billed_nanos/1e9,
			(b.billed_nanos-coalesce(t.tracked,0))/1e9, b.reference, b.updated_at,
			CASE WHEN b.provider IS NULL THEN 'missing_billing'
			     WHEN coalesce(t.unknown,0)>0 THEN 'incomplete'
			     WHEN abs(b.billed_nanos-coalesce(t.tracked,0))>=5000000 THEN 'difference'
			     WHEN coalesce(t.attempts,0)=0 THEN 'no_activity'
			     ELSE 'matched' END
		FROM (VALUES ('openrouter',1),('gemini',2)) p(name,position)
		LEFT JOIN totals t ON t.provider=p.name
		LEFT JOIN ai_cost_billing b ON b.provider=p.name AND b.month=($1::timestamptz AT TIME ZONE 'UTC')::date
		ORDER BY p.position`, month, end)
	if err != nil {
		return Summary{}, err
	}
	defer rows.Close()
	summary.Providers = make([]Provider, 0, 2)
	for rows.Next() {
		var item Provider
		if err = rows.Scan(&item.Name, &item.Attempts, &item.Unknown, &item.RecordedUSD, &item.BilledUSD, &item.DifferenceUSD,
			&item.Reference, &item.UpdatedAt, &item.Status); err != nil {
			return Summary{}, err
		}
		summary.Providers = append(summary.Providers, item)
	}
	return summary, rows.Err()
}

type Page[T any] struct {
	Items    []T   `json:"items"`
	Total    int64 `json:"total"`
	Page     int   `json:"page"`
	PageSize int   `json:"pageSize"`
}

type UserCost struct {
	ID             string   `json:"id"`
	Email          string   `json:"email"`
	Name           *string  `json:"name"`
	Attempts       int64    `json:"attempts"`
	Unknown        int64    `json:"unknown"`
	DeliveredClips int64    `json:"deliveredClips"`
	TotalUSD       *float64 `json:"totalUsd"`
	CostPerClipUSD *float64 `json:"costPerClipUsd"`
}

type ClipCost struct {
	ID          string    `json:"id"`
	JobID       string    `json:"jobId"`
	Title       *string   `json:"title"`
	UserEmail   *string   `json:"userEmail"`
	Workflow    string    `json:"workflow"`
	DeliveredAt time.Time `json:"deliveredAt"`
	USD         *float64  `json:"usd"`
	Unknown     int64     `json:"unknown"`
}

// Clips allocates shared generation spend across the actual outputs of a job.
// The allocation includes earlier attempts and is independent of the month
// filter, which selects deliveries. Subsequent clip editing is a separate cost.
func (l *Ledger) Clips(ctx context.Context, month time.Time, page, size int) (Page[ClipCost], error) {
	result := Page[ClipCost]{Items: []ClipCost{}, Page: page, PageSize: size}
	rows, err := l.db.QueryContext(ctx, `WITH delivered AS (`+monthlyDeliveries+`),
		visible AS (
			SELECT * FROM delivered ORDER BY delivered_at DESC,clip_id DESC LIMIT $3 OFFSET $4
		), job_scope AS (
			SELECT DISTINCT job_id FROM visible
		), job_counts AS (
			SELECT d.job_id,count(*) AS clips FROM ai_cost_deliveries d JOIN job_scope j USING(job_id) GROUP BY d.job_id
		), job_costs AS (
			SELECT a.job_id,sum(a.cost_nanos) AS total,count(*) FILTER (WHERE a.cost_nanos IS NULL) AS unknown
			FROM ai_cost_attempts a JOIN job_scope j USING(job_id) WHERE a.workflow<>'clip_edit' GROUP BY a.job_id
		)
		SELECT v.clip_id,v.job_id,c.title,u.email,v.workflow,v.delivered_at,
			costs.total/nullif(n.clips,0)/1e9,coalesce(costs.unknown,0),totals.total
		FROM (SELECT count(*) AS total FROM delivered) totals LEFT JOIN visible v ON true
		LEFT JOIN clips c ON c.id=v.clip_id LEFT JOIN users u ON u.id=v.user_id
		LEFT JOIN job_counts n ON n.job_id=v.job_id LEFT JOIN job_costs costs ON costs.job_id=v.job_id
		ORDER BY v.delivered_at DESC,v.clip_id DESC`, month, month.AddDate(0, 1, 0), size, (page-1)*size)
	if err != nil {
		return result, err
	}
	defer rows.Close()
	for rows.Next() {
		var item ClipCost
		var id, job, workflow *string
		var delivered *time.Time
		if err = rows.Scan(&id, &job, &item.Title, &item.UserEmail, &workflow, &delivered, &item.USD, &item.Unknown, &result.Total); err != nil {
			return result, err
		}
		if id != nil {
			item.ID, item.JobID, item.Workflow, item.DeliveredAt = *id, *job, *workflow, *delivered
			result.Items = append(result.Items, item)
		}
	}
	return result, rows.Err()
}

func (l *Ledger) Users(ctx context.Context, month time.Time, page, size int, query string) (Page[UserCost], error) {
	result := Page[UserCost]{Items: []UserCost{}, Page: page, PageSize: size}
	rows, err := l.db.QueryContext(ctx, `WITH costs AS (
			SELECT user_id, count(*) AS attempts, count(*) FILTER (WHERE cost_nanos IS NULL) AS unknown,
				sum(cost_nanos) AS spend, sum(cost_nanos) FILTER (WHERE `+generation+`) AS generation_spend
			FROM (`+monthlyAttempts+`) attempts WHERE user_id IS NOT NULL GROUP BY user_id
		), counts AS (
			SELECT user_id, count(*) AS clips FROM (`+monthlyDeliveries+`) deliveries WHERE user_id IS NOT NULL GROUP BY user_id
		), eligible AS (
			SELECT u.id,u.email,u.name,coalesce(c.attempts,0) AS attempts,coalesce(c.unknown,0) AS unknown,
				coalesce(d.clips,0) AS clips,c.spend,c.generation_spend/nullif(d.clips,0)/1e9 AS cost_per_clip
			FROM costs c FULL OUTER JOIN counts d ON d.user_id=c.user_id
			JOIN users u ON u.id=coalesce(c.user_id,d.user_id)
			WHERE $3='' OR strpos(lower(u.email),lower($3))>0 OR strpos(lower(coalesce(u.name,'')),lower($3))>0
		), visible AS (
			SELECT * FROM eligible ORDER BY spend DESC NULLS LAST, id LIMIT $4 OFFSET $5
		)
		SELECT id,email,name,attempts,unknown,clips,spend/1e9,cost_per_clip,total
		FROM (SELECT count(*) AS total FROM eligible) totals LEFT JOIN visible ON true
		ORDER BY spend DESC NULLS LAST, id`, month, month.AddDate(0, 1, 0), query, size, (page-1)*size)
	if err != nil {
		return result, err
	}
	defer rows.Close()
	for rows.Next() {
		var item UserCost
		var id, email *string
		var attempts, unknown, clips *int64
		if err = rows.Scan(&id, &email, &item.Name, &attempts, &unknown, &clips, &item.TotalUSD, &item.CostPerClipUSD, &result.Total); err != nil {
			return result, err
		}
		if id != nil {
			item.ID, item.Email = *id, *email
			item.Attempts, item.Unknown, item.DeliveredClips = *attempts, *unknown, *clips
			result.Items = append(result.Items, item)
		}
	}
	return result, rows.Err()
}

type Call struct {
	ID         string     `json:"id"`
	Provider   string     `json:"provider"`
	Model      string     `json:"model"`
	Task       string     `json:"task"`
	UserEmail  *string    `json:"userEmail"`
	JobID      *string    `json:"jobId"`
	ClipID     *string    `json:"clipId"`
	ProviderID *string    `json:"providerId"`
	StartedAt  time.Time  `json:"startedAt"`
	FinishedAt *time.Time `json:"finishedAt"`
	HTTPStatus *int       `json:"httpStatus"`
	CostSource *string    `json:"costSource"`
	CostUSD    *float64   `json:"costUsd"`
	Usage      *Usage     `json:"usage"`
}

func (l *Ledger) Calls(ctx context.Context, month time.Time, page, size int, provider string) (Page[Call], error) {
	result := Page[Call]{Items: []Call{}, Page: page, PageSize: size}
	end := month.AddDate(0, 1, 0)
	err := l.db.QueryRowContext(ctx, `SELECT count(*) FROM (`+monthlyAttempts+`) a WHERE $3='' OR provider=$3`, month, end, provider).Scan(&result.Total)
	if err != nil {
		return result, err
	}
	rows, err := l.db.QueryContext(ctx, `SELECT a.id,a.provider,a.model,a.task,u.email,a.job_id,a.clip_id,a.provider_request_id,
			a.started_at,a.finished_at,a.http_status,a.cost_source,a.cost_nanos/1e9,a.usage
		FROM (`+monthlyAttempts+`) a LEFT JOIN users u ON u.id=a.user_id
		WHERE $3='' OR a.provider=$3 ORDER BY a.started_at DESC,a.id DESC LIMIT $4 OFFSET $5`, month, end, provider, size, (page-1)*size)
	if err != nil {
		return result, err
	}
	defer rows.Close()
	for rows.Next() {
		var item Call
		var usage []byte
		if err = rows.Scan(&item.ID, &item.Provider, &item.Model, &item.Task, &item.UserEmail, &item.JobID, &item.ClipID,
			&item.ProviderID, &item.StartedAt, &item.FinishedAt, &item.HTTPStatus, &item.CostSource, &item.CostUSD, &usage); err != nil {
			return result, err
		}
		if len(usage) != 0 {
			if err = json.Unmarshal(usage, &item.Usage); err != nil {
				return result, err
			}
		}
		result.Items = append(result.Items, item)
	}
	return result, rows.Err()
}
