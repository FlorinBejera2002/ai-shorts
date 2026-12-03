package publishing

import (
	"context"
	"database/sql"
	"errors"
	"net/http"

	"github.com/lib/pq"
	"sneepcut/backend-go/internal/data"
	"sneepcut/backend-go/internal/entitlements"
)

// AccessError explains which plan or project rule stopped an action. Code is
// stable for the interface; Message is the English fallback.
type AccessError struct {
	Status  int    `json:"-"`
	Code    string `json:"code"`
	Message string `json:"error"`
}

func (e *AccessError) Error() string { return e.Message }

var (
	errProjectLimit     = &AccessError{http.StatusPaymentRequired, "project_limit", "Your plan has no more projects. Upgrade to add another one."}
	errProjectLocked    = &AccessError{http.StatusPaymentRequired, "project_locked", "Your plan does not include this project. Upgrade to publish from it."}
	errFreePostsUsed    = &AccessError{http.StatusPaymentRequired, "free_posts_used", "You have used your free posts. Choose a plan to keep publishing."}
	errMixedProjects    = &AccessError{http.StatusBadRequest, "mixed_projects", "Choose accounts from a single project."}
	errProjectNotFound  = &AccessError{http.StatusNotFound, "project_not_found", "Project not found."}
	errProjectName      = &AccessError{http.StatusBadRequest, "project_name_invalid", "Use a project name between 1 and 40 characters."}
	errProjectNameTaken = &AccessError{http.StatusConflict, "project_name_taken", "You already have a project with this name."}

	errAccountInOtherProject = errors.New("connected account belongs to another project")
)

type queryer interface {
	QueryRowContext(context.Context, string, ...any) *sql.Row
	QueryContext(context.Context, string, ...any) (*sql.Rows, error)
}

func effectivePlan(ctx context.Context, q queryer, user string) (plan, role string, err error) {
	err = q.QueryRowContext(ctx, `SELECT `+entitlements.EffectivePlanSQL+`,u.access_role FROM users u WHERE u.id=$1`, user).Scan(&plan, &role)
	return plan, role, err
}

// projectLocked reports whether the project is beyond the plan's number of
// projects. The oldest projects stay usable after a downgrade.
func projectLocked(ctx context.Context, q queryer, user, project string, limit int) (bool, error) {
	var position int
	err := q.QueryRowContext(ctx, `SELECT position FROM (SELECT id,row_number() OVER (ORDER BY created_at,id) AS position FROM publishing_projects WHERE user_id=$1) ranked WHERE id=$2`, user, project).Scan(&position)
	if errors.Is(err, sql.ErrNoRows) {
		return false, errProjectNotFound
	}
	return err == nil && limit != entitlements.UnlimitedProjects && position > limit, err
}

func (h *Handler) usableProject(ctx context.Context, q queryer, user, project string) error {
	if !data.ValidUUID(project) {
		return errProjectNotFound
	}
	plan, role, err := effectivePlan(ctx, q, user)
	if err != nil {
		return err
	}
	locked, err := projectLocked(ctx, q, user, project, entitlements.PublishingProjects(plan, role))
	if err == nil && locked {
		return errProjectLocked
	}
	return err
}

// AuthorizePublishing runs inside the scheduling transaction, after the owner
// row is locked: a post uses the accounts of one project the plan includes, and
// a free account reserves one of its free posts.
func (h *Handler) AuthorizePublishing(ctx context.Context, tx *sql.Tx, user, post string, accountIDs []string) error {
	projects, unassigned, err := accountProjects(ctx, tx, user, accountIDs)
	if err != nil {
		return err
	}
	if unassigned || len(projects) != 1 {
		return errMixedProjects
	}
	return authorizePlan(ctx, tx, user, post, projects)
}

// authorizeDispatch repeats the plan check when a post is due, because the plan
// can change after scheduling. An account may have left its project meanwhile.
func (h *Handler) authorizeDispatch(ctx context.Context, tx *sql.Tx, user, post string, accountIDs []string) error {
	projects, _, err := accountProjects(ctx, tx, user, accountIDs)
	if err != nil {
		return err
	}
	return authorizePlan(ctx, tx, user, post, projects)
}

func accountProjects(ctx context.Context, tx *sql.Tx, user string, accountIDs []string) (projects []string, unassigned bool, err error) {
	rows, err := tx.QueryContext(ctx, `SELECT DISTINCT project_id FROM social_accounts WHERE user_id=$1 AND id=ANY($2::uuid[])`, user, pq.Array(accountIDs))
	if err != nil {
		return nil, false, err
	}
	defer rows.Close()
	for rows.Next() {
		var project sql.NullString
		if err = rows.Scan(&project); err != nil {
			return nil, false, err
		}
		if project.Valid {
			projects = append(projects, project.String)
		} else {
			unassigned = true
		}
	}
	return projects, unassigned, rows.Err()
}

func authorizePlan(ctx context.Context, tx *sql.Tx, user, post string, projects []string) error {
	plan, role, err := effectivePlan(ctx, tx, user)
	if err != nil {
		return err
	}
	for _, project := range projects {
		locked, lockErr := projectLocked(ctx, tx, user, project, entitlements.PublishingProjects(plan, role))
		if lockErr != nil {
			return lockErr
		}
		if locked {
			return errProjectLocked
		}
	}
	if entitlements.PublishingUnlimited(plan, role) {
		return nil
	}
	var reserved bool
	var used int
	if err = tx.QueryRowContext(ctx, `SELECT COALESCE(bool_or(post_id=$2),false),count(*) FILTER (WHERE counted) FROM publishing_free_posts WHERE user_id=$1`, user, post).Scan(&reserved, &used); err != nil {
		return err
	}
	if reserved {
		return nil
	}
	if used >= entitlements.FreePublishingPosts {
		return errFreePostsUsed
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO publishing_free_posts(user_id,post_id) VALUES($1,$2)`, user, post)
	return err
}

// ReleaseFreePost returns the reserved free post of an entry that was never
// sent to a platform.
func (h *Handler) ReleaseFreePost(ctx context.Context, tx *sql.Tx, user, post string) error {
	_, err := tx.ExecContext(ctx, `DELETE FROM publishing_free_posts WHERE user_id=$1 AND post_id=$2 AND NOT dispatched`, user, post)
	return err
}
