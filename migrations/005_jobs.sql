-- migrations/005_jobs.sql: a minimal durable job queue in PostgreSQL
CREATE TABLE jobs (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  queue         text NOT NULL,
  payload       jsonb NOT NULL,
  status        text NOT NULL DEFAULT 'queued'
                CHECK (status IN ('queued', 'running', 'done', 'dead')),
  run_at        timestamptz NOT NULL DEFAULT now(),
  locked_until  timestamptz,
  attempts      int NOT NULL DEFAULT 0,
  max_attempts  int NOT NULL DEFAULT 8,
  last_error    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
-- Workers look for runnable jobs, and for running jobs whose lease expired.
CREATE INDEX jobs_runnable_idx ON jobs (queue, run_at) WHERE status = 'queued';
CREATE INDEX jobs_leases_idx ON jobs (locked_until) WHERE status = 'running';

-- Deliveries gain two states: 'sending' (claimed, provider call in progress)
-- and 'unknown' (the call's outcome was lost; we refuse to guess).
ALTER TABLE email_deliveries DROP CONSTRAINT email_deliveries_status_check;
ALTER TABLE email_deliveries ADD CONSTRAINT email_deliveries_status_check
  CHECK (status IN ('pending', 'sending', 'sent', 'failed', 'unknown', 'skipped'));
ALTER TABLE email_deliveries ADD COLUMN claimed_at timestamptz;
