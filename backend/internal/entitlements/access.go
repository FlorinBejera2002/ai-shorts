package entitlements

import (
	"net/http"
	"strings"
)

// FreePublishingPosts is how many posts a free account can publish in total.
const FreePublishingPosts = 3

// UnlimitedProjects marks plans sold as "5 or more" projects.
const UnlimitedProjects = -1

// Publishing plans cover only the Publish page. Every clip plan also includes
// publishing for its own number of projects.
const (
	PlanPublish1 = "publish_1"
	PlanPublish3 = "publish_3"
	PlanPublish5 = "publish_5"
)

// PublishingProjects returns how many publishing projects a plan includes.
func PublishingProjects(plan, role string) int {
	if role == "admin" {
		return UnlimitedProjects
	}
	switch plan {
	case PlanPublish5, "agency":
		return UnlimitedProjects
	case PlanPublish3, "pro":
		return 3
	default:
		return 1
	}
}

// PublishingUnlimited reports whether posts are not counted against the free allowance.
func PublishingUnlimited(plan, role string) bool {
	return role == "admin" || (plan != "free" && plan != "")
}

// ClipCreation reports whether the plan may create or edit clips.
func ClipCreation(plan, role string) bool {
	if role == "admin" {
		return true
	}
	switch plan {
	case PlanPublish1, PlanPublish3, PlanPublish5:
		return false
	}
	return true
}

var clipCreationPaths = []string{
	"/api/assistant", "/api/brand-kits", "/api/clips", "/api/collections", "/api/jobs", "/api/projects",
	"/api/scripts", "/api/stories", "/api/upload", "/api/user/brand", "/api/workspace-agent", "/api/youtube",
}

// RequiresClipCreation reports whether a request makes or changes clip content.
// Reading, deleting and stopping existing work stays available on every plan.
func RequiresClipCreation(method, path string) bool {
	if method != http.MethodPost && method != http.MethodPut && method != http.MethodPatch {
		return false
	}
	if strings.HasSuffix(path, "/cancel") || strings.HasSuffix(path, "/control") || strings.HasSuffix(path, "/history/clear") {
		return false
	}
	for _, prefix := range clipCreationPaths {
		if path == prefix || strings.HasPrefix(path, prefix+"/") {
			return true
		}
	}
	return false
}
