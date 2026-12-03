package publishing

import (
	"context"
	"errors"
	"testing"
	"time"

	"sneepcut/backend-go/internal/data"
)

// placeInProject gives every account of the user one shared project.
func placeInProject(t *testing.T, h *Handler, user string) string {
	t.Helper()
	var project string
	if err := h.db.QueryRow(`INSERT INTO publishing_projects(user_id,name) VALUES($1,'Fixture') ON CONFLICT (user_id,lower(name)) DO UPDATE SET updated_at=now() RETURNING id`, user).Scan(&project); err != nil {
		t.Fatal(err)
	}
	if _, err := h.db.Exec(`UPDATE social_accounts SET project_id=$2 WHERE user_id=$1 AND project_id IS NULL`, user, project); err != nil {
		t.Fatal(err)
	}
	return project
}

func setPlan(t *testing.T, h *Handler, user, plan string) {
	t.Helper()
	if _, err := h.db.Exec(`UPDATE users SET plan=$2 WHERE id=$1`, user, plan); err != nil {
		t.Fatal(err)
	}
}

func authorize(t *testing.T, h *Handler, user, post string, accounts ...string) error {
	t.Helper()
	tx, err := h.db.Begin()
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback()
	if err = h.AuthorizePublishing(context.Background(), tx, user, post, accounts); err != nil {
		return err
	}
	return tx.Commit()
}

func newID(t *testing.T) string {
	t.Helper()
	id, err := data.NewUUID()
	if err != nil {
		t.Fatal(err)
	}
	return id
}

func addAccount(t *testing.T, h *Handler, user, provider, remote string) string {
	t.Helper()
	id := newID(t)
	if _, err := h.db.Exec(`INSERT INTO social_accounts(id,user_id,provider,remote_id,name,credentials) VALUES($1,$2,$3,$4,$4,'sealed')`, id, user, provider, remote); err != nil {
		t.Fatal(err)
	}
	return id
}

func accountProject(t *testing.T, h *Handler, account string) string {
	t.Helper()
	var project string
	if err := h.db.QueryRow(`SELECT COALESCE(project_id::text,'') FROM social_accounts WHERE id=$1`, account).Scan(&project); err != nil {
		t.Fatal(err)
	}
	return project
}

func TestPostgresProjectLimitFollowsPlan(t *testing.T) {
	h, user, _, _ := fixture(t)
	ctx := context.Background()
	setPlan(t, h, user, "publish_3")
	for _, name := range []string{"Sneepcut", "Third"} {
		if _, err := h.insertProject(ctx, user, name); err != nil {
			t.Fatal(name, err)
		}
	}
	if _, err := h.insertProject(ctx, user, "Fourth"); !errors.Is(err, errProjectLimit) {
		t.Fatal("limit not enforced", err)
	}
	setPlan(t, h, user, "publish_5")
	if _, err := h.insertProject(ctx, user, "sneepcut"); !errors.Is(err, errProjectNameTaken) {
		t.Fatal("duplicate name accepted", err)
	}
	setPlan(t, h, user, "publish_1")
	projects, access, err := h.projects(ctx, user, "publish_1", "user")
	if err != nil || len(projects) != 3 || projects[0].Locked || !projects[1].Locked || !projects[2].Locked {
		t.Fatal(projects, err)
	}
	if access.ProjectLimit == nil || *access.ProjectLimit != 1 || access.FreePosts != nil {
		t.Fatal(access)
	}
	if err = h.usableProject(ctx, h.db, user, projects[1].ID); !errors.Is(err, errProjectLocked) {
		t.Fatal("locked project is usable", err)
	}
	if err = h.usableProject(ctx, h.db, newID(t), projects[0].ID); err == nil {
		t.Fatal("foreign project is usable")
	}
}

func TestPostgresFreePostsAreReservedOnceAndReleasedOnlyBeforeDispatch(t *testing.T) {
	h, user, _, account := fixture(t)
	posts := []string{newID(t), newID(t), newID(t)}
	for _, post := range append(posts, posts[0]) {
		if err := authorize(t, h, user, post, account); err != nil {
			t.Fatal(err)
		}
	}
	if err := authorize(t, h, user, newID(t), account); !errors.Is(err, errFreePostsUsed) {
		t.Fatal("fourth free post accepted", err)
	}
	if _, err := h.db.Exec(`UPDATE publishing_free_posts SET dispatched=true WHERE post_id=$1`, posts[0]); err != nil {
		t.Fatal(err)
	}
	for _, post := range posts[:2] {
		tx, err := h.db.Begin()
		if err != nil {
			t.Fatal(err)
		}
		if err = h.ReleaseFreePost(context.Background(), tx, user, post); err != nil {
			t.Fatal(err)
		}
		if err = tx.Commit(); err != nil {
			t.Fatal(err)
		}
	}
	_, access, err := h.projects(context.Background(), user, "free", "user")
	if err != nil || access.FreePosts == nil || *access.FreePosts != (FreePosts{Used: 2, Limit: 3}) {
		t.Fatal(access.FreePosts, err)
	}
	setPlan(t, h, user, "publish_1")
	for range 4 {
		if err = authorize(t, h, user, newID(t), account); err != nil {
			t.Fatal("paid plan limited", err)
		}
	}
}

func TestPostgresPostsStayInsideOneProject(t *testing.T) {
	h, user, _, account := fixture(t)
	ctx := context.Background()
	setPlan(t, h, user, "publish_3")
	second, err := h.insertProject(ctx, user, "Second")
	if err != nil {
		t.Fatal(err)
	}
	tiktok := addAccount(t, h, user, "tiktok", "second-creator")
	if err = authorize(t, h, user, newID(t), tiktok); !errors.Is(err, errMixedProjects) {
		t.Fatal("unassigned account accepted", err)
	}
	if _, err = h.db.Exec(`UPDATE social_accounts SET project_id=$2 WHERE id=$1`, tiktok, second.ID); err != nil {
		t.Fatal(err)
	}
	if err = authorize(t, h, user, newID(t), account, tiktok); !errors.Is(err, errMixedProjects) {
		t.Fatal("mixed projects accepted", err)
	}
	setPlan(t, h, user, "publish_1")
	if err = authorize(t, h, user, newID(t), tiktok); !errors.Is(err, errProjectLocked) {
		t.Fatal("locked project accepted", err)
	}
}

func TestPostgresConnectedAccountPlacement(t *testing.T) {
	h, user, _, first := fixture(t)
	ctx := context.Background()
	project := accountProject(t, h, first)
	place := func(target string, remotes ...string) error {
		tx, err := h.db.Begin()
		if err != nil {
			t.Fatal(err)
		}
		defer tx.Rollback()
		if err = placeConnectedAccount(ctx, tx, user, target, "instagram", remotes); err != nil {
			return err
		}
		return tx.Commit()
	}
	second := addAccount(t, h, user, "instagram", "43")
	if err := place(project, "42", "43"); err != nil || accountProject(t, h, first) != project {
		t.Fatal("reconnecting replaced the current account", err)
	}
	if err := place(project, "43"); err != nil || accountProject(t, h, second) != project || accountProject(t, h, first) != "" {
		t.Fatal("new account did not replace the current one", err)
	}
	setPlan(t, h, user, "publish_3")
	other, err := h.insertProject(ctx, user, "Other")
	if err != nil {
		t.Fatal(err)
	}
	if err = place(other.ID, "43"); !errors.Is(err, errAccountInOtherProject) || accountProject(t, h, second) != project {
		t.Fatal("account moved between projects", err)
	}
	if err = h.removeProject(ctx, user, project); err != nil {
		t.Fatal(err)
	}
	var status string
	if err = h.db.QueryRow(`SELECT status FROM social_accounts WHERE id=$1`, second).Scan(&status); err != nil || status == "connected" {
		t.Fatal("account stayed connected", status, err)
	}
	if err = h.removeProject(ctx, user, project); !errors.Is(err, errProjectNotFound) {
		t.Fatal(err)
	}
}

func TestPostgresDispatchStopsWhenFreePostsAreUsed(t *testing.T) {
	h, user, clip, account := fixture(t)
	for range 3 {
		if err := authorize(t, h, user, newID(t), account); err != nil {
			t.Fatal(err)
		}
	}
	post := newID(t)
	if _, err := h.db.Exec(`INSERT INTO scheduled_posts(id,user_id,clip_id,clip_owner_id,title,caption,platforms,account_ids,status,scheduled_at,updated_at) VALUES($1,$2,$3,$2,'Late','Late',ARRAY['instagram'],ARRAY[$5]::uuid[],'scheduled',$4,now())`, post, user, clip, time.Now().Add(-time.Minute), account); err != nil {
		t.Fatal(err)
	}
	if err := h.dispatchCalendar(context.Background()); err != nil {
		t.Fatal(err)
	}
	var status, reason string
	var jobs int
	if err := h.db.QueryRow(`SELECT status,publishing_error,(SELECT count(*) FROM social_posts WHERE user_id=$2) FROM scheduled_posts WHERE id=$1`, post, user).Scan(&status, &reason, &jobs); err != nil {
		t.Fatal(err)
	}
	if status == "publishing" || reason != errFreePostsUsed.Message || jobs != 0 {
		t.Fatal(status, reason, jobs)
	}
}
