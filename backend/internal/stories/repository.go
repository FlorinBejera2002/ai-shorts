// Package stories persists multi-source projects and fenced, resumable executions.
package stories

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	creditledger "sneepcut/backend-go/internal/credits"
	"sneepcut/backend-go/internal/story"
)

var (
	ErrConflict  = errors.New("The story changed or is still processing; refresh and try again")
	ErrOwnership = errors.New("Story execution ownership lost")
	ErrCredits   = errors.New("Insufficient credits; each story clip costs 10 credits including automatic repairs")
	ErrInactive  = creditledger.ErrInactive
	ErrInvalid   = errors.New("Invalid story request")
	scenePattern = regexp.MustCompile(`^[A-Za-z0-9-]{1,64}$`)
	idPattern    = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)
)

type Repository struct {
	db     *sql.DB
	limits story.Limits
}

func NewRepository(db *sql.DB, limits story.Limits) *Repository { return &Repository{db, limits} }
func newID() string {
	var b [16]byte
	if _, e := rand.Read(b[:]); e != nil {
		panic(e)
	}
	b[6] = b[6]&15 | 64
	b[8] = b[8]&63 | 128
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[:4], b[4:6], b[6:8], b[8:10], b[10:])
}
func encoded(v any) string { b, _ := json.Marshal(v); return string(b) }

type Project struct {
	ID              string          `json:"id"`
	Options         story.Options   `json:"options"`
	Status          string          `json:"status"`
	OperationStatus string          `json:"operation_status,omitempty"`
	Message         string          `json:"message"`
	CurrentVersion  int             `json:"current_version"`
	Assets          []story.Asset   `json:"assets"`
	Versions        []story.Version `json:"versions"`
	Attempts        []story.Attempt `json:"attempts"`
	Limits          story.Limits    `json:"limits"`
	AICalls         int             `json:"ai_calls"`
	Metrics         json.RawMessage `json:"metrics"`
	ScriptID        *string         `json:"script_id,omitempty"`
	ScriptVersion   *int            `json:"script_version,omitempty"`
}

func (r *Repository) Create(ctx context.Context, user, id string, options story.Options) error {
	return r.CreateFromScript(ctx, user, id, "", options)
}

// CreateFromScript links the project to the script it films; an empty scriptID
// creates an unlinked project.
func (r *Repository) CreateFromScript(ctx context.Context, user, id, scriptID string, options story.Options) error {
	if !idPattern.MatchString(id) || scriptID != "" && !idPattern.MatchString(scriptID) {
		return ErrInvalid
	}
	var script sql.NullString
	var scriptVersion sql.NullInt64
	if scriptID != "" {
		if err := r.db.QueryRowContext(ctx, `SELECT id,revision FROM scripts WHERE id=$1 AND user_id=$2`, scriptID, user).Scan(&script, &scriptVersion); err != nil {
			return err
		}
	}
	result, err := r.db.ExecContext(ctx, `INSERT INTO story_projects(id,user_id,options,script_id,script_version) SELECT $1,$2,$3,$4::uuid,$5::integer WHERE EXISTS(SELECT 1 FROM users WHERE id=$2 AND access_role IN ('member','admin') AND NOT EXISTS(SELECT 1 FROM account_deletion_requests WHERE user_id=$2)) ON CONFLICT(id) DO NOTHING`, id, user, encoded(options), script, scriptVersion)
	if err != nil {
		return err
	}
	n, _ := result.RowsAffected()
	if n > 0 {
		return nil
	}
	var exists bool
	if err = r.db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM story_projects WHERE id=$1 AND user_id=$2 AND options=$3::jsonb AND script_id IS NOT DISTINCT FROM $4::uuid)`, id, user, encoded(options), script).Scan(&exists); err != nil {
		return err
	}
	if !exists {
		return ErrConflict
	}
	return nil
}

type projectReader interface {
	stateReader
	QueryContext(context.Context, string, ...any) (*sql.Rows, error)
}

func (r *Repository) Get(ctx context.Context, user, id string) (Project, error) {
	return readProject(ctx, r.db, r.limits, user, id)
}
func readProject(ctx context.Context, q projectReader, limits story.Limits, user, id string) (Project, error) {
	p := Project{Assets: []story.Asset{}, Versions: []story.Version{}, Attempts: []story.Attempt{}, Limits: limits}
	var options []byte
	err := q.QueryRowContext(ctx, `SELECT id,options,status,message,current_version,ai_calls,stage_metrics,coalesce(request->>'outcome',''),script_id,script_version FROM story_projects WHERE id=$1 AND user_id=$2`, id, user).Scan(&p.ID, &options, &p.Status, &p.Message, &p.CurrentVersion, &p.AICalls, &p.Metrics, &p.OperationStatus, &p.ScriptID, &p.ScriptVersion)
	if err != nil {
		return p, err
	}
	if err = json.Unmarshal(options, &p.Options); err != nil {
		return p, err
	}
	rows, err := q.QueryContext(ctx, `SELECT asset FROM story_assets WHERE project_id=$1 ORDER BY (asset->>'order')::int,id`, id)
	if err != nil {
		return p, err
	}
	for rows.Next() {
		var raw []byte
		var a story.Asset
		if err = rows.Scan(&raw); err == nil {
			err = json.Unmarshal(raw, &a)
		}
		if err != nil {
			rows.Close()
			return p, err
		}
		p.Assets = append(p.Assets, a)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return p, err
	}
	rows, err = q.QueryContext(ctx, `SELECT v.version FROM story_versions v WHERE v.project_id=$1 ORDER BY v.number`, id)
	if err != nil {
		return p, err
	}
	for rows.Next() {
		var raw []byte
		var v story.Version
		if err = rows.Scan(&raw); err == nil {
			err = json.Unmarshal(raw, &v)
		}
		if err != nil {
			rows.Close()
			return p, err
		}
		p.Versions = append(p.Versions, v)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return p, err
	}
	// Resolve the current published clips instead of retaining stale identities in
	// historical version JSON. Each identity opens the existing editable Studio project.
	clipIDs, err := readClipIDs(ctx, q, id, user)
	if err != nil {
		return p, err
	}
	attachClipIDs(p.Versions, clipIDs)
	rows, err = q.QueryContext(ctx, `SELECT attempt FROM story_attempts WHERE project_id=$1 ORDER BY created_at`, id)
	if err != nil {
		return p, err
	}
	for rows.Next() {
		var raw []byte
		var a story.Attempt
		if err = rows.Scan(&raw); err == nil {
			err = json.Unmarshal(raw, &a)
		}
		if err != nil {
			rows.Close()
			return p, err
		}
		p.Attempts = append(p.Attempts, a)
	}
	err = rows.Err()
	rows.Close()
	return p, err
}

func (r *Repository) List(ctx context.Context, user string) ([]map[string]any, error) {
	return r.ListForScript(ctx, user, "")
}

// ListForScript returns the latest projects filmed from one script, or every
// project when scriptID is empty.
func (r *Repository) ListForScript(ctx context.Context, user, scriptID string) ([]map[string]any, error) {
	rows, err := r.db.QueryContext(ctx, `SELECT id,status,message,current_version,options,updated_at,script_id FROM story_projects WHERE user_id=$1 AND status<>'deleting' AND ($2::text='' OR script_id=nullif($2::text,'')::uuid) ORDER BY updated_at DESC LIMIT 100`, user, scriptID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	result := []map[string]any{}
	for rows.Next() {
		var id, status, message string
		var version int
		var options json.RawMessage
		var updated any
		var script *string
		if err = rows.Scan(&id, &status, &message, &version, &options, &updated, &script); err != nil {
			return nil, err
		}
		result = append(result, map[string]any{"id": id, "status": status, "message": message, "current_version": version, "options": options, "updated_at": updated, "script_id": script})
	}
	return result, rows.Err()
}

// All mutations lock the project first. The worker never takes a job lock
// before this one, avoiding inversions with edits and cancellation.
func lockProject(ctx context.Context, tx *sql.Tx, user, id string) (string, error) {
	var status string
	err := tx.QueryRowContext(ctx, `SELECT status FROM story_projects p WHERE id=$1 AND user_id=$2 AND NOT EXISTS(SELECT 1 FROM account_deletion_requests WHERE user_id=p.user_id) FOR UPDATE`, id, user).Scan(&status)
	return status, err
}
func idle(status string) bool {
	return status == "draft" || status == "ready" || status == "needs_review" || status == "failed" || status == "cancelled"
}

// Called only while holding the project lock. Recover a stopped first attempt
// within the caller's transaction, so invalid edits leave its status unchanged.
func editableDraftTx(ctx context.Context, tx *sql.Tx, id, status string) error {
	if status == "draft" {
		return nil
	}
	if status != "failed" && status != "cancelled" {
		return ErrConflict
	}
	var current int
	var leased bool
	if err := tx.QueryRowContext(ctx, `SELECT current_version,lease_token IS NOT NULL FROM story_projects WHERE id=$1`, id).Scan(&current, &leased); err != nil {
		return err
	}
	if current != 0 || leased {
		return ErrConflict
	}
	_, err := tx.ExecContext(ctx, `UPDATE story_projects SET status='draft',message='',updated_at=now() WHERE id=$1`, id)
	return err
}

func (r *Repository) AddAsset(ctx context.Context, user, id string, a story.Asset) (story.Asset, error) {
	return r.AddOrReplaceAsset(ctx, user, id, a, "")
}

// The project lock makes voice replacement atomic with uploads, mode changes
// and generation. Failed validation never removes the previous recording.
func (r *Repository) AddOrReplaceAsset(ctx context.Context, user, id string, a story.Asset, replaceID string) (story.Asset, error) {
	if !idPattern.MatchString(a.ID) || a.Hash == "" || replaceID != "" && (a.Kind != "narration" || !idPattern.MatchString(replaceID) || replaceID == a.ID) {
		return a, ErrInvalid
	}
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return a, err
	}
	defer tx.Rollback()
	status, err := lockProject(ctx, tx, user, id)
	if err != nil {
		return a, err
	}
	if err = editableDraftTx(ctx, tx, id, status); err != nil {
		return a, err
	}
	var options story.Options
	var raw []byte
	if err = tx.QueryRowContext(ctx, `SELECT options FROM story_projects WHERE id=$1`, id).Scan(&raw); err != nil {
		return a, err
	}
	if err = json.Unmarshal(raw, &options); err != nil {
		return a, err
	}
	if a.Kind == "narration" && !options.Narration {
		return a, fmt.Errorf("%w: enable narration before adding a recording", ErrInvalid)
	}
	assets, err := readDraftAssets(ctx, tx, id)
	if err != nil {
		return a, err
	}
	// Prefer the stable asset ID when checking retries; a hash match on a
	// different row must not conceal an attempt to mutate an existing ID.
	for _, old := range assets {
		if old.ID == a.ID {
			if old.Hash != a.Hash || old.Key != a.Key || (old.Kind == "narration") != (a.Kind == "narration") {
				return a, ErrConflict
			}
			return old, tx.Commit()
		}
	}
	kept := make([]story.Asset, 0, len(assets)+1)
	var replaced bool
	var duplicate *story.Asset
	videoCount := 0
	var earlierTakes []string
	for _, old := range assets {
		if old.ID == replaceID {
			if old.Kind != "narration" {
				return a, ErrInvalid
			}
			replaced = true
		} else if a.SceneID != "" && old.SceneID == a.SceneID && old.Hash != a.Hash {
			// A scene keeps its latest take.
			earlierTakes = append(earlierTakes, old.ID)
		} else {
			kept = append(kept, old)
			if old.Kind == "narration" && a.Kind == "narration" && old.Hash != a.Hash {
				return a, ErrConflict
			}
		}
		if old.Kind != "narration" {
			videoCount++
		}
		if old.Hash == a.Hash {
			if (old.Kind == "narration") != (a.Kind == "narration") {
				return a, ErrConflict
			}
			copy := old
			duplicate = &copy
		}
	}
	if replaceID != "" && !replaced {
		return a, ErrConflict
	}
	if duplicate != nil && duplicate.SceneID != a.SceneID && a.SceneID != "" {
		return a, fmt.Errorf("%w: this video is already used in the project", ErrInvalid)
	}
	if duplicate != nil {
		return *duplicate, tx.Commit()
	}
	if a.Order < 0 {
		a.Order = videoCount
	}
	if a.Order > 1000000 {
		return a, ErrInvalid
	}
	a.Include = "auto"
	a.Role = "auto"
	if err = story.ValidateAssets(append(kept, a), r.limits); err != nil {
		return a, fmt.Errorf("%w: %s", ErrInvalid, err)
	}
	if replaced {
		if _, err = tx.ExecContext(ctx, `DELETE FROM story_assets WHERE project_id=$1 AND id=$2`, id, replaceID); err != nil {
			return a, err
		}
	}
	for _, take := range earlierTakes {
		if _, err = tx.ExecContext(ctx, `DELETE FROM story_assets WHERE project_id=$1 AND id=$2`, id, take); err != nil {
			return a, err
		}
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO story_assets(project_id,id,hash,asset) VALUES($1,$2,$3,$4)`, id, a.ID, a.Hash, encoded(a))
	if err != nil {
		return a, err
	}
	if a.SceneID != "" {
		if _, err = tx.ExecContext(ctx, `UPDATE story_projects p SET script_version=s.revision,updated_at=now() FROM scripts s WHERE p.id=$1 AND s.id=p.script_id`, id); err != nil {
			return a, err
		}
	}
	return a, tx.Commit()
}

func readDraftAssets(ctx context.Context, tx *sql.Tx, id string) ([]story.Asset, error) {
	rows, err := tx.QueryContext(ctx, `SELECT asset FROM story_assets WHERE project_id=$1 ORDER BY (asset->>'order')::int,id`, id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	assets := []story.Asset{}
	for rows.Next() {
		var raw []byte
		var a story.Asset
		if err = rows.Scan(&raw); err != nil {
			return nil, err
		}
		if err = json.Unmarshal(raw, &a); err != nil {
			return nil, err
		}
		assets = append(assets, a)
	}
	return assets, rows.Err()
}

func (r *Repository) RemoveAsset(ctx context.Context, user, id, asset string) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err = r.removeAssetTx(ctx, tx, user, id, asset); err != nil {
		return err
	}
	return tx.Commit()
}

func (r *Repository) removeAssetTx(ctx context.Context, tx *sql.Tx, user, id, asset string) error {
	status, err := lockProject(ctx, tx, user, id)
	if err != nil {
		return err
	}
	if err = editableDraftTx(ctx, tx, id, status); err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, `DELETE FROM story_assets WHERE project_id=$1 AND id=$2`, id, asset)
	if err != nil {
		return err
	}
	return nil
}
