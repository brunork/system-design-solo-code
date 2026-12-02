-- migrations/001_initial.sql  (PostgreSQL 18)
CREATE TABLE organizations (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  name        text NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  email       text NOT NULL,
  name        text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_key ON users (lower(email));

CREATE TABLE memberships (
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, user_id)
);
CREATE INDEX memberships_user_id_idx ON memberships (user_id);

CREATE TABLE projects (
  id              uuid PRIMARY KEY DEFAULT uuidv7(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  name            text NOT NULL,
  slug            text NOT NULL CHECK (slug ~ '^[a-z0-9-]{1,60}$'),
  widget_key      text NOT NULL UNIQUE,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, slug)
);

CREATE TABLE entries (
  id              uuid PRIMARY KEY DEFAULT uuidv7(),
  project_id      uuid NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  title           text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  body_markdown   text NOT NULL DEFAULT '',
  status          text NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft', 'scheduled', 'published')),
  scheduled_for   timestamptz,
  published_at    timestamptz,
  author_user_id  uuid REFERENCES users (id) ON DELETE SET NULL,
  source          text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'github')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  -- Invariants the application must never violate, enforced where they can't be bypassed:
  CONSTRAINT entries_published_at_matches_status
    CHECK ((status = 'published') = (published_at IS NOT NULL)),
  CONSTRAINT entries_scheduled_for_matches_status
    CHECK ((status = 'scheduled') = (scheduled_for IS NOT NULL))
);
CREATE INDEX entries_project_id_idx ON entries (project_id);

CREATE TABLE subscribers (
  id                 uuid PRIMARY KEY DEFAULT uuidv7(),
  project_id         uuid NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  email              text NOT NULL,
  status             text NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'confirmed', 'unsubscribed')),
  confirm_token_hash bytea,
  created_at         timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX subscribers_project_email_key ON subscribers (project_id, lower(email));

CREATE TABLE email_deliveries (
  id                  uuid PRIMARY KEY DEFAULT uuidv7(),
  entry_id            uuid NOT NULL REFERENCES entries (id) ON DELETE CASCADE,
  subscriber_id       uuid NOT NULL REFERENCES subscribers (id) ON DELETE CASCADE,
  status              text NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending', 'sent', 'failed', 'skipped')),
  provider_message_id text,
  attempts            int NOT NULL DEFAULT 0,
  created_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (entry_id, subscriber_id)   -- NFR4: at most one email per subscriber per entry
);

CREATE TABLE subscriptions (
  organization_id          uuid PRIMARY KEY REFERENCES organizations (id) ON DELETE CASCADE,
  provider_customer_id     text NOT NULL,
  provider_subscription_id text UNIQUE,
  plan                     text NOT NULL CHECK (plan IN ('free', 'pro', 'team')),
  status                   text NOT NULL,
  current_period_end       timestamptz,
  updated_at               timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE webhook_events (
  id                uuid PRIMARY KEY DEFAULT uuidv7(),
  provider          text NOT NULL,
  external_event_id text NOT NULL,
  event_type        text NOT NULL,
  payload           jsonb NOT NULL,
  received_at       timestamptz NOT NULL DEFAULT now(),
  processed_at      timestamptz,
  UNIQUE (provider, external_event_id)
);
