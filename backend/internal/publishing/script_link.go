package publishing

// clipScript fills social_posts.script_id and script_version from the script the
// clip was filmed for. It expects the owner in $2 and the clip in $4; both values
// are null for media that did not start from a script.
const clipScript = `
	(SELECT p.script_id FROM clips c JOIN story_projects p ON p.id=c.story_project_id WHERE c.id=$4 AND c.user_id=$2),
	(SELECT p.script_version FROM clips c JOIN story_projects p ON p.id=c.story_project_id WHERE c.id=$4 AND c.user_id=$2)`
