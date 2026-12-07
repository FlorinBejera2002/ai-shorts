// Package aicost records paid inference attempts and compares them with provider billing.
package aicost

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/json"
	"fmt"
	"regexp"
	"time"
)

const (
	OpenRouter = "openrouter"
	Gemini     = "gemini"
)

var UUID = regexp.MustCompile(`^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$`)
var providerLabel = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9_./:+-]{0,199}$`)

type Attribution struct {
	UserID, JobID, ClipID, OperationID, Workflow string
}

type attributionKey struct{}

func WithAttribution(ctx context.Context, value Attribution) context.Context {
	return context.WithValue(ctx, attributionKey{}, value)
}

func attribution(ctx context.Context) Attribution {
	value, _ := ctx.Value(attributionKey{}).(Attribution)
	return value
}

type Target struct {
	Provider, Model, Task string
}

type Attempt struct {
	ID        string
	Target    Target
	StartedAt time.Time
}

type Ledger struct{ db *sql.DB }

func New(db *sql.DB) *Ledger { return &Ledger{db: db} }

func newAttemptID() (string, error) {
	var raw [16]byte
	if _, err := rand.Read(raw[:]); err != nil {
		return "", err
	}
	raw[6] = raw[6]&0x0f | 0x40
	raw[8] = raw[8]&0x3f | 0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", raw[:4], raw[4:6], raw[6:8], raw[8:10], raw[10:]), nil
}

func (l *Ledger) Start(ctx context.Context, target Target, scope Attribution) (Attempt, error) {
	id, err := newAttemptID()
	if err != nil {
		return Attempt{}, err
	}
	attempt := Attempt{ID: id, Target: target}
	err = l.db.QueryRowContext(ctx, `INSERT INTO ai_cost_attempts(id,provider,model,task,user_id,job_id,clip_id,operation_id,workflow)
		VALUES($1,$2,$3,$4,nullif($5,'')::uuid,nullif($6,'')::uuid,nullif($7,'')::uuid,nullif($8,'')::uuid,$9)
		RETURNING started_at`, id, target.Provider, target.Model, target.Task, scope.UserID, scope.JobID, scope.ClipID, scope.OperationID, scope.Workflow).Scan(&attempt.StartedAt)
	return attempt, err
}

func (l *Ledger) Finish(ctx context.Context, attempt Attempt, status int, metadata Metadata) error {
	model := attempt.Target.Model
	if providerLabel.MatchString(metadata.Model) {
		model = metadata.Model
	}
	if !providerLabel.MatchString(metadata.RequestID) {
		metadata.RequestID = ""
	}
	usage, err := json.Marshal(metadata.Usage)
	if err != nil {
		return err
	}
	charge, source := metadata.charge(attempt, model)
	_, err = l.db.ExecContext(ctx, `UPDATE ai_cost_attempts
		SET finished_at=clock_timestamp(),http_status=nullif($2,0),provider_request_id=nullif($3,''),
		    model=$4,usage=nullif($5::jsonb,'null'),cost_nanos=$6,cost_source=nullif($7,'')
		WHERE id=$1 AND finished_at IS NULL`, attempt.ID, status, metadata.RequestID, model, usage, charge, source)
	return err
}

func (l *Ledger) AttemptForStudio(ctx context.Context, id string) (Attempt, error) {
	attempt := Attempt{ID: id, Target: Target{Task: "studio_editing"}}
	err := l.db.QueryRowContext(ctx, `SELECT provider,model,started_at FROM ai_cost_attempts WHERE id=$1 AND task='studio_editing'`, id).
		Scan(&attempt.Target.Provider, &attempt.Target.Model, &attempt.StartedAt)
	return attempt, err
}
