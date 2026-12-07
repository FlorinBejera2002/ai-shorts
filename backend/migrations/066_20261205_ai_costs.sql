-- revision: 20261205_ai_costs
-- parent: 20261204_script_links
CREATE TABLE ai_cost_attempts (
    id uuid PRIMARY KEY,
    provider text NOT NULL CHECK (provider IN ('openrouter', 'gemini')),
    model text NOT NULL,
    task text NOT NULL,
    user_id uuid REFERENCES users(id) ON DELETE SET NULL,
    job_id uuid,
    clip_id uuid,
    operation_id uuid,
    workflow text NOT NULL DEFAULT '',
    started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    finished_at timestamptz,
    http_status smallint,
    provider_request_id text,
    verification_checked_at timestamptz,
    usage jsonb,
    cost_nanos bigint CHECK (cost_nanos >= 0),
    cost_source text CHECK (cost_source IN ('reported', 'estimated', 'verified')),
    CHECK ((cost_nanos IS NULL) = (cost_source IS NULL))
);
CREATE INDEX ai_cost_attempts_period_idx ON ai_cost_attempts(started_at DESC, id DESC);
CREATE INDEX ai_cost_attempts_job_idx ON ai_cost_attempts(job_id) WHERE job_id IS NOT NULL;
CREATE INDEX ai_cost_attempts_user_idx ON ai_cost_attempts(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX ai_cost_attempts_openrouter_pending_idx ON ai_cost_attempts(started_at, id)
    WHERE provider = 'openrouter' AND cost_nanos IS NULL AND provider_request_id IS NOT NULL;

-- A re-edit or deletion of a clip must not change its historical delivery count.
CREATE TABLE ai_cost_deliveries (
    clip_id uuid PRIMARY KEY,
    job_id uuid NOT NULL,
    user_id uuid REFERENCES users(id) ON DELETE SET NULL,
    workflow text NOT NULL,
    delivered_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX ai_cost_deliveries_period_idx ON ai_cost_deliveries(delivered_at, job_id);
CREATE INDEX ai_cost_deliveries_job_idx ON ai_cost_deliveries(job_id);
CREATE INDEX ai_cost_deliveries_user_idx ON ai_cost_deliveries(user_id) WHERE user_id IS NOT NULL;
CREATE FUNCTION record_ai_cost_delivery() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO ai_cost_deliveries(clip_id, job_id, user_id, workflow)
    SELECT NEW.id, NEW.job_id, NEW.user_id, j.source_type FROM jobs j WHERE j.id = NEW.job_id
    ON CONFLICT (clip_id) DO NOTHING;
    RETURN NEW;
END;
$$;
CREATE TRIGGER record_ai_cost_delivery AFTER INSERT ON clips FOR EACH ROW EXECUTE FUNCTION record_ai_cost_delivery();

CREATE TABLE ai_cost_billing (
    provider text NOT NULL CHECK (provider IN ('openrouter', 'gemini')),
    month date NOT NULL CHECK (extract(day FROM month) = 1),
    billed_nanos bigint NOT NULL,
    reference text NOT NULL CHECK (length(reference) BETWEEN 1 AND 160),
    updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (provider, month)
);
