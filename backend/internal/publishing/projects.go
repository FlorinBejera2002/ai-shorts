package publishing

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"strings"
	"unicode/utf8"

	"github.com/lib/pq"
	"sneepcut/backend-go/internal/data"
	"sneepcut/backend-go/internal/entitlements"
	"sneepcut/backend-go/internal/identity"
)

// Project groups one connected account per network.
type Project struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Locked bool   `json:"locked"`
}

// Access tells the Publish page what the current plan includes.
type Access struct {
	// ProjectLimit is null when the plan has no fixed number of projects.
	ProjectLimit *int       `json:"projectLimit"`
	FreePosts    *FreePosts `json:"freePosts"`
}
type FreePosts struct {
	Used  int `json:"used"`
	Limit int `json:"limit"`
}

const projectNameLimit = 40

func (h *Handler) projects(ctx context.Context, user, plan, role string) ([]Project, Access, error) {
	projects, access := []Project{}, Access{}
	limit := entitlements.PublishingProjects(plan, role)
	if limit != entitlements.UnlimitedProjects {
		access.ProjectLimit = &limit
	}
	rows, err := h.db.QueryContext(ctx, `SELECT id,name FROM publishing_projects WHERE user_id=$1 ORDER BY created_at,id`, user)
	if err != nil {
		return nil, access, err
	}
	defer rows.Close()
	for rows.Next() {
		var project Project
		if err = rows.Scan(&project.ID, &project.Name); err != nil {
			return nil, access, err
		}
		project.Locked = access.ProjectLimit != nil && len(projects) >= limit
		projects = append(projects, project)
	}
	if err = rows.Err(); err != nil {
		return nil, access, err
	}
	if !entitlements.PublishingUnlimited(plan, role) {
		free := FreePosts{Limit: entitlements.FreePublishingPosts}
		if err = h.db.QueryRowContext(ctx, `SELECT count(*) FROM publishing_free_posts WHERE user_id=$1 AND counted`, user).Scan(&free.Used); err != nil {
			return nil, access, err
		}
		access.FreePosts = &free
	}
	return projects, access, nil
}

func projectFailure(w http.ResponseWriter, err error) {
	var access *AccessError
	if errors.As(err, &access) {
		respond(w, access.Status, access)
		return
	}
	fail(w, http.StatusServiceUnavailable, "Projects are temporarily unavailable.")
}

func decodeProjectName(w http.ResponseWriter, r *http.Request) (string, bool) {
	var input struct {
		Name string `json:"name"`
	}
	if !decode(w, r, &input) {
		return "", false
	}
	name := strings.Join(strings.Fields(input.Name), " ")
	if name == "" || utf8.RuneCountInString(name) > projectNameLimit || strings.ContainsRune(name, 0) {
		projectFailure(w, errProjectName)
		return "", false
	}
	return name, true
}

func projectWriteError(err error) error {
	var duplicate *pq.Error
	if errors.As(err, &duplicate) && duplicate.Code == "23505" {
		return errProjectNameTaken
	}
	return err
}

func (h *Handler) createProject(w http.ResponseWriter, r *http.Request) {
	name, ok := decodeProjectName(w, r)
	if !ok {
		return
	}
	project, err := h.insertProject(r.Context(), identity.Current(r).User.ID, name)
	if err != nil {
		projectFailure(w, err)
		return
	}
	respond(w, http.StatusCreated, map[string]any{"project": project})
}

func (h *Handler) insertProject(ctx context.Context, user, name string) (Project, error) {
	project := Project{Name: name}
	tx, err := h.db.BeginTx(ctx, nil)
	if err != nil {
		return project, err
	}
	defer tx.Rollback()
	// The owner row lock keeps parallel requests within the plan's limit.
	if err = lockOwner(ctx, tx, user); err != nil {
		return project, err
	}
	plan, role, err := effectivePlan(ctx, tx, user)
	if err != nil {
		return project, err
	}
	var count int
	if err = tx.QueryRowContext(ctx, `SELECT count(*) FROM publishing_projects WHERE user_id=$1`, user).Scan(&count); err != nil {
		return project, err
	}
	if limit := entitlements.PublishingProjects(plan, role); limit != entitlements.UnlimitedProjects && count >= limit {
		return project, errProjectLimit
	}
	if err = tx.QueryRowContext(ctx, `INSERT INTO publishing_projects(user_id,name) VALUES($1,$2) RETURNING id`, user, name).Scan(&project.ID); err != nil {
		return project, projectWriteError(err)
	}
	return project, tx.Commit()
}

func lockOwner(ctx context.Context, tx *sql.Tx, user string) error {
	var active bool
	err := tx.QueryRowContext(ctx, `SELECT NOT EXISTS(SELECT 1 FROM account_deletion_requests d WHERE d.user_id=u.id) FROM users u WHERE id=$1 FOR UPDATE`, user).Scan(&active)
	if err == nil && !active {
		return errInvalid
	}
	return err
}

func (h *Handler) renameProject(w http.ResponseWriter, r *http.Request) {
	name, ok := decodeProjectName(w, r)
	if !ok {
		return
	}
	id := param(r, "id")
	if !data.ValidUUID(id) {
		projectFailure(w, errProjectNotFound)
		return
	}
	result, err := h.db.ExecContext(r.Context(), `UPDATE publishing_projects SET name=$3,updated_at=now() WHERE id=$1 AND user_id=$2`, id, identity.Current(r).User.ID, name)
	if err != nil {
		projectFailure(w, projectWriteError(err))
		return
	}
	if count, countErr := result.RowsAffected(); countErr != nil || count == 0 {
		projectFailure(w, errProjectNotFound)
		return
	}
	respond(w, http.StatusOK, map[string]any{"project": map[string]string{"id": id, "name": name}})
}

func (h *Handler) deleteProject(w http.ResponseWriter, r *http.Request) {
	if err := h.removeProject(r.Context(), identity.Current(r).User.ID, param(r, "id")); err != nil {
		projectFailure(w, err)
		return
	}
	respond(w, http.StatusOK, map[string]bool{"deleted": true})
}

// removeProject disconnects the project's accounts first. Every step is safe to
// repeat, so an interrupted removal can be retried.
func (h *Handler) removeProject(ctx context.Context, user, id string) error {
	if !data.ValidUUID(id) {
		return errProjectNotFound
	}
	var accounts []string
	err := h.db.QueryRowContext(ctx, `SELECT ARRAY(SELECT a.id FROM social_accounts a WHERE a.project_id=p.id ORDER BY a.id) FROM publishing_projects p WHERE p.id=$1 AND p.user_id=$2`, id, user).Scan(pq.Array(&accounts))
	if errors.Is(err, sql.ErrNoRows) {
		return errProjectNotFound
	}
	if err != nil {
		return err
	}
	for _, account := range accounts {
		if _, err = h.disconnectAccount(ctx, user, account, nil); err != nil && !errors.Is(err, sql.ErrNoRows) {
			return err
		}
	}
	_, err = h.db.ExecContext(ctx, `DELETE FROM publishing_projects WHERE id=$1 AND user_id=$2`, id, user)
	return err
}

// chooseAccount puts an already connected account into the project. Facebook
// can connect several pages at once; each project uses one of them.
func (h *Handler) chooseAccount(w http.ResponseWriter, r *http.Request) {
	ctx, user, project, account := r.Context(), identity.Current(r).User.ID, param(r, "id"), param(r, "accountId")
	if !data.ValidUUID(account) {
		projectFailure(w, errProjectNotFound)
		return
	}
	tx, err := h.db.BeginTx(ctx, nil)
	if err != nil {
		projectFailure(w, err)
		return
	}
	defer tx.Rollback()
	if err = lockOwner(ctx, tx, user); err == nil {
		err = h.usableProject(ctx, tx, user, project)
	}
	if err == nil {
		err = assignAccount(ctx, tx, user, project, account)
	}
	if err == nil {
		err = tx.Commit()
	}
	if err != nil {
		projectFailure(w, err)
		return
	}
	respond(w, http.StatusOK, map[string]string{"projectId": project, "accountId": account})
}

// assignAccount replaces the project's account on that network. The previous
// one stays connected without a project, so its scheduled posts are kept.
func assignAccount(ctx context.Context, tx *sql.Tx, user, project, account string) error {
	var provider string
	err := tx.QueryRowContext(ctx, `SELECT provider FROM social_accounts WHERE id=$1 AND user_id=$2 AND status='connected' AND project_id IS NULL FOR UPDATE`, account, user).Scan(&provider)
	if errors.Is(err, sql.ErrNoRows) {
		return errProjectNotFound
	}
	if err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, `UPDATE social_accounts SET project_id=NULL,updated_at=now() WHERE user_id=$1 AND project_id=$2 AND provider=$3`, user, project, provider); err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, `UPDATE social_accounts SET project_id=$3,updated_at=now() WHERE id=$1 AND user_id=$2`, account, user, project)
	return err
}

// placeConnectedAccount decides which authorized account the project uses. An
// account of another project never moves here silently.
func placeConnectedAccount(ctx context.Context, tx *sql.Tx, user, project, provider string, remoteIDs []string) error {
	var current bool
	if err := tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM social_accounts WHERE user_id=$1 AND project_id=$2 AND provider=$3 AND remote_id=ANY($4))`, user, project, provider, pq.Array(remoteIDs)).Scan(&current); err != nil || current {
		return err
	}
	var account string
	err := tx.QueryRowContext(ctx, `SELECT id FROM social_accounts WHERE user_id=$1 AND provider=$2 AND remote_id=ANY($3) AND project_id IS NULL ORDER BY array_position($3::text[],remote_id::text) LIMIT 1`, user, provider, pq.Array(remoteIDs)).Scan(&account)
	if errors.Is(err, sql.ErrNoRows) {
		return errAccountInOtherProject
	}
	if err != nil {
		return err
	}
	return assignAccount(ctx, tx, user, project, account)
}
