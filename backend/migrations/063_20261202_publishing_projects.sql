-- revision: 20261202_publishing_projects
-- parent: 20261126_spanish_locale
-- A publishing project groups one account per network (Instagram, Facebook,
-- TikTok, YouTube). Connected accounts without a project stay available to be
-- chosen for one.
CREATE TABLE publishing_projects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name varchar(40) NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(id, user_id)
);
CREATE UNIQUE INDEX ux_publishing_projects_name ON publishing_projects (user_id, lower(name));
ALTER TABLE social_accounts ADD COLUMN project_id uuid;
ALTER TABLE social_accounts ADD CONSTRAINT social_accounts_project_fkey
    FOREIGN KEY (project_id, user_id) REFERENCES publishing_projects(id, user_id);
CREATE UNIQUE INDEX ux_social_accounts_project_provider ON social_accounts (project_id, provider) WHERE project_id IS NOT NULL;
ALTER TABLE social_oauth_states ADD COLUMN project_id uuid;

-- Posts published on the free plan. Rows outlive the calendar post so deleting
-- a published post never returns its slot.
CREATE TABLE publishing_free_posts (
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    post_id uuid NOT NULL,
    counted boolean NOT NULL DEFAULT true,
    dispatched boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, post_id)
);

-- Existing connections become the first project, named after the first account.
INSERT INTO publishing_projects (user_id, name)
SELECT DISTINCT ON (user_id) user_id,
    COALESCE(NULLIF(btrim(left(ltrim(btrim(username), '@'), 40)), ''), NULLIF(btrim(left(btrim(name), 40)), ''), 'Sneep Cut')
FROM social_accounts
WHERE status = 'connected' AND provider IN ('instagram','facebook','tiktok','youtube')
ORDER BY user_id, array_position(ARRAY['instagram','facebook','tiktok','youtube'], provider::text), created_at, id;
UPDATE social_accounts a SET project_id = p.id
FROM publishing_projects p
WHERE p.user_id = a.user_id AND a.id IN (
    SELECT DISTINCT ON (user_id, provider) id FROM social_accounts
    WHERE status = 'connected' AND provider IN ('instagram','facebook','tiktok','youtube')
    ORDER BY user_id, provider, created_at, id
);
-- Posts scheduled before this limit existed are still published and not counted.
INSERT INTO publishing_free_posts (user_id, post_id, counted)
SELECT user_id, id, false FROM scheduled_posts WHERE status = 'scheduled';
