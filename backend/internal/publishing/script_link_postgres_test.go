package publishing

import (
	"context"
	"database/sql"
	"testing"

	"sneepcut/backend-go/internal/data"
)

func TestPostgresPostRemembersTheScriptOfItsClip(t *testing.T) {
	h, user, clip, account := fixture(t)
	script, _ := data.NewUUID()
	project, _ := data.NewUUID()
	enqueue := func() (sql.NullString, sql.NullInt64, string) {
		t.Helper()
		key, _ := data.NewUUID()
		posts, err := h.enqueue(context.Background(), user, postInput{ClipID: clip, AccountIDs: []string{account}, IdempotencyKey: key, Confirmed: true, Caption: "Caption"})
		if err != nil || len(posts) != 1 {
			t.Fatalf("enqueue: %v", err)
		}
		var id sql.NullString
		var version sql.NullInt64
		if err = h.db.QueryRow(`SELECT script_id,script_version FROM social_posts WHERE id=$1`, posts[0].ID).Scan(&id, &version); err != nil {
			t.Fatal(err)
		}
		return id, version, posts[0].ID
	}

	if id, version, _ := enqueue(); id.Valid || version.Valid {
		t.Fatalf("a clip without a script produced a link: %v %v", id, version)
	}

	for _, query := range []struct {
		sql  string
		args []any
	}{
		{`INSERT INTO scripts(id,user_id,title,status,topic,platform,language,target_duration_seconds,tone,style,audience,revision) VALUES($1,$2,'Script','ready','Topic','instagram','ro',30,'warm','talking_head','',4)`, []any{script, user}},
		{`INSERT INTO story_projects(id,user_id,options,script_id,script_version) VALUES($1,$2,'{}',$3,4)`, []any{project, user, script}},
		{`UPDATE clips SET story_project_id=$2 WHERE id=$1`, []any{clip, project}},
	} {
		if _, err := h.db.Exec(query.sql, query.args...); err != nil {
			t.Fatal(err)
		}
	}
	id, version, post := enqueue()
	if id.String != script || version.Int64 != 4 {
		t.Fatalf("script link = %v version %v", id, version)
	}

	// The post outlives the project and its clip, and so does the link.
	if _, err := h.db.Exec(`DELETE FROM story_projects WHERE id=$1`, project); err != nil {
		t.Fatal(err)
	}
	if err := h.db.QueryRow(`SELECT script_id FROM social_posts WHERE id=$1`, post).Scan(&id); err != nil || id.String != script {
		t.Fatalf("link after deleting the project = %v err=%v", id, err)
	}
}
