-- revision: 20261204_publishing_engagement
-- parent: 20261202_publishing_projects
-- Instagram's audio library needs a Facebook Login token next to the Instagram
-- Login token that publishes everything else.
ALTER TABLE social_accounts ADD COLUMN music_credentials text NOT NULL DEFAULT '';
ALTER TABLE social_accounts ADD COLUMN music_expires_at timestamptz;
ALTER TABLE social_oauth_states ADD COLUMN purpose text NOT NULL DEFAULT '';

-- Latest figures the network reported for a published post. A missing figure is
-- unknown, not zero. Without next_sync_at the figures are final.
CREATE TABLE social_post_stats (
    post_id uuid PRIMARY KEY REFERENCES social_posts(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    views bigint,
    reach bigint,
    likes bigint,
    comments bigint,
    shares bigint,
    saves bigint,
    synced_at timestamptz,
    next_sync_at timestamptz
);
CREATE INDEX ix_social_post_stats_user ON social_post_stats (user_id);
