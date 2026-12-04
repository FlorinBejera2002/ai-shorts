-- revision: 20261204_script_links
-- parent: 20261204_publishing_engagement
-- A project filmed from a script remembers it, and each of its sources names the
-- filmed scene in asset->>'scene_id'. The version is the script text in use when
-- the last scene was filmed.
ALTER TABLE story_projects ADD COLUMN script_id uuid REFERENCES scripts(id) ON DELETE SET NULL;
ALTER TABLE story_projects ADD COLUMN script_version integer;
CREATE INDEX ix_story_projects_script ON story_projects (script_id) WHERE script_id IS NOT NULL;

-- Copied when the post is created, so it outlives the clip and its project.
ALTER TABLE social_posts ADD COLUMN script_id uuid REFERENCES scripts(id) ON DELETE SET NULL;
ALTER TABLE social_posts ADD COLUMN script_version integer;
CREATE INDEX ix_social_posts_script ON social_posts (script_id) WHERE script_id IS NOT NULL;
