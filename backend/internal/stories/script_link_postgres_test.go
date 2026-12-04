package stories

import (
	"context"
	"database/sql"
	"errors"
	"testing"

	"sneepcut/backend-go/internal/story"
)

func scriptFixture(t *testing.T, db *sql.DB, user string) string {
	t.Helper()
	id := newID()
	if _, err := db.Exec(`INSERT INTO scripts(id,user_id,title,status,topic,platform,language,target_duration_seconds,tone,style,audience,revision) VALUES($1,$2,'Script','ready','Topic','instagram','ro',30,'warm','talking_head','',3)`, id, user); err != nil {
		t.Fatal(err)
	}
	return id
}

func sceneTake(user, scene, hash string) story.Asset {
	return story.Asset{ID: newID(), SceneID: scene, Name: scene + ".mov", Key: "uploads/" + user + "/" + newID() + ".mov", Hash: hash, Size: 1000, Duration: 4, Width: 1080, Height: 1920, HasAudio: true, Mapping: story.TimeMap{Rate: 1, Duration: 4}}
}

func TestPostgresProjectKeepsItsScript(t *testing.T) {
	r, user, unlinked, _ := fixture(t, 0)
	ctx := context.Background()
	script, id := scriptFixture(t, r.db, user), newID()

	for attempt := 0; attempt < 2; attempt++ {
		if err := r.CreateFromScript(ctx, user, id, script, story.DefaultOptions()); err != nil {
			t.Fatalf("attempt %d: %v", attempt, err)
		}
	}
	p, err := r.Get(ctx, user, id)
	if err != nil || p.ScriptID == nil || *p.ScriptID != script || p.ScriptVersion == nil || *p.ScriptVersion != 3 {
		t.Fatalf("script link missing: %+v err=%v", p, err)
	}
	if err = r.Create(ctx, user, id, story.DefaultOptions()); !errors.Is(err, ErrConflict) {
		t.Fatalf("a retry without the script reused the linked project: %v", err)
	}
	if err = r.CreateFromScript(ctx, user, newID(), newID(), story.DefaultOptions()); !errors.Is(err, sql.ErrNoRows) {
		t.Fatalf("an unknown script was accepted: %v", err)
	}

	stranger := newID()
	if _, err = r.db.Exec(`INSERT INTO users(id,email,provider,credits,plan) VALUES($1,$2,'credentials',100,'free')`, stranger, stranger+"@example.invalid"); err != nil {
		t.Fatal(err)
	}
	if err = r.CreateFromScript(ctx, stranger, newID(), script, story.DefaultOptions()); !errors.Is(err, sql.ErrNoRows) {
		t.Fatalf("another person's script was linked: %v", err)
	}

	filmed, err := r.ListForScript(ctx, user, script)
	if err != nil || len(filmed) != 1 || filmed[0]["id"] != id {
		t.Fatalf("projects of the script: %v err=%v", filmed, err)
	}
	all, err := r.List(ctx, user)
	if err != nil || len(all) != 2 {
		t.Fatalf("all projects, including %s: %v err=%v", unlinked, all, err)
	}
}

func TestPostgresSceneKeepsItsLatestTake(t *testing.T) {
	r, user, _, _ := fixture(t, 0)
	ctx := context.Background()
	script, id := scriptFixture(t, r.db, user), newID()
	if err := r.CreateFromScript(ctx, user, id, script, story.DefaultOptions()); err != nil {
		t.Fatal(err)
	}
	first, other := sceneTake(user, "scene-1", "a"), sceneTake(user, "scene-2", "b")
	for _, take := range []story.Asset{first, other} {
		if _, err := r.AddAsset(ctx, user, id, take); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := r.AddAsset(ctx, user, id, sceneTake(user, "scene-2", "a")); !errors.Is(err, ErrInvalid) {
		t.Fatalf("one video was used for two scenes: %v", err)
	}

	if _, err := r.db.Exec(`UPDATE scripts SET revision=5 WHERE id=$1`, script); err != nil {
		t.Fatal(err)
	}
	second := sceneTake(user, "scene-1", "c")
	if _, err := r.AddAsset(ctx, user, id, second); err != nil {
		t.Fatal(err)
	}
	p, err := r.Get(ctx, user, id)
	if err != nil {
		t.Fatal(err)
	}
	takes := map[string]string{}
	for _, a := range p.Assets {
		takes[a.SceneID] = a.ID
	}
	if len(p.Assets) != 2 || takes["scene-1"] != second.ID || takes["scene-2"] != other.ID {
		t.Fatalf("unexpected takes: %v", takes)
	}
	if *p.ScriptVersion != 5 {
		t.Fatalf("filmed script version = %d", *p.ScriptVersion)
	}
	// Retrying the registration of the kept take changes nothing.
	if _, err = r.AddAsset(ctx, user, id, second); err != nil {
		t.Fatal(err)
	}
}
