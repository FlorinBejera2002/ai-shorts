package entitlements

import "testing"

func TestPublishingProjectsFollowThePlan(t *testing.T) {
	for _, tc := range []struct {
		plan, role string
		want       int
	}{
		{"free", "member", 1}, {"publish_1", "member", 1}, {"creator", "member", 1},
		{"publish_3", "member", 3}, {"pro", "member", 3},
		{"publish_5", "member", UnlimitedProjects}, {"agency", "member", UnlimitedProjects}, {"free", "admin", UnlimitedProjects},
	} {
		if got := PublishingProjects(tc.plan, tc.role); got != tc.want {
			t.Errorf("%s/%s includes %d projects, want %d", tc.plan, tc.role, got, tc.want)
		}
	}
}

func TestPublishingPlansCannotCreateClips(t *testing.T) {
	for plan, want := range map[string]bool{"free": true, "creator": true, "agency": true, "publish_1": false, "publish_3": false, "publish_5": false} {
		if got := ClipCreation(plan, "member"); got != want {
			t.Errorf("%s clip creation = %v", plan, got)
		}
	}
	if !ClipCreation("publish_1", "admin") {
		t.Error("admin lost clip creation")
	}
	for _, tc := range []struct {
		method, path string
		want         bool
	}{
		{"POST", "/api/jobs", true}, {"POST", "/api/stories/id/generate", true}, {"POST", "/api/upload", true}, {"POST", "/api/youtube/imports/selection", true},
		{"GET", "/api/clips", false}, {"DELETE", "/api/clips/id", false}, {"POST", "/api/jobs/id/cancel", false},
		{"POST", "/api/publishing/media", false}, {"POST", "/api/calendar", false}, {"POST", "/api/stripe/checkout", false}, {"POST", "/api/uploads", false},
	} {
		if got := RequiresClipCreation(tc.method, tc.path); got != tc.want {
			t.Errorf("%s %s requires clips = %v", tc.method, tc.path, got)
		}
	}
}
