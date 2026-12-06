package publishing

import (
	"context"
	"encoding/json"
	"slices"
	"strings"
)

// Account scopes for features that depend on optional Meta permissions. An
// account has one only when Meta confirmed the permission for that connection.
const (
	scopeInsights = "insights"
	scopeComments = "comments"
)

// Reasons for an authorization beyond the permissions publishing needs.
const (
	purposeEngagement = "engagement"
	purposeMusic      = "instagram_music"
)

// metaScopes returns the permissions requested from Meta. The publishing set is
// approved for everyone. The engagement set adds statistics and comments.
func metaScopes(provider, purpose string) string {
	scopes := map[string][]string{
		"instagram": {"instagram_business_basic", "instagram_business_content_publish"},
		"facebook":  {"pages_show_list", "pages_read_engagement", "pages_manage_posts"},
	}[provider]
	switch {
	case purpose == purposeMusic:
		scopes = []string{"pages_show_list", "pages_read_engagement", "instagram_basic", "instagram_content_publish"}
	case purpose == purposeEngagement && provider == "instagram":
		scopes = append(scopes, "instagram_business_manage_insights", "instagram_business_manage_comments")
	case purpose == purposeEngagement && provider == "facebook":
		scopes = append(scopes, "read_insights", "pages_read_user_content", "pages_manage_engagement")
	}
	return strings.Join(scopes, ",")
}

// engagementScopes maps the permissions Meta granted to account scopes.
func engagementScopes(provider string, granted []string) []string {
	required := map[string][]string{
		scopeInsights: {"instagram_business_manage_insights"},
		scopeComments: {"instagram_business_manage_comments"},
	}
	if provider == "facebook" {
		required = map[string][]string{
			scopeInsights: {"read_insights"},
			scopeComments: {"pages_read_user_content", "pages_manage_engagement"},
		}
	}
	scopes := []string{}
	for _, scope := range []string{scopeInsights, scopeComments} {
		missing := slices.ContainsFunc(required[scope], func(permission string) bool { return !slices.Contains(granted, permission) })
		if !missing {
			scopes = append(scopes, scope)
		}
	}
	return scopes
}

// grantedPermissions lists what the user allowed. Instagram returns it with the
// first token and Facebook on request. An unreadable answer grants nothing.
func (p *ProviderClient) grantedPermissions(ctx context.Context, provider string, token tokenResponse) []string {
	if provider == "instagram" {
		var list []string
		if json.Unmarshal(token.Permissions, &list) == nil {
			return list
		}
		var joined string
		_ = json.Unmarshal(token.Permissions, &joined)
		return strings.Split(joined, ",")
	}
	var response struct {
		Data []struct{ Permission, Status string }
	}
	if p.request(ctx, "GET", p.graph(provider, "me/permissions"), token.AccessToken, nil, nil, &response) != nil {
		return nil
	}
	granted := []string{}
	for _, entry := range response.Data {
		if entry.Status == "granted" {
			granted = append(granted, entry.Permission)
		}
	}
	return granted
}
