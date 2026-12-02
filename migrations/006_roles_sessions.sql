-- migrations/006_roles_sessions.sql (Stage 2: roles, sessions, audit log)
ALTER TABLE memberships ADD COLUMN role text NOT NULL DEFAULT 'admin'
  CHECK (role IN ('owner', 'admin', 'editor', 'viewer'));
-- Existing single-user accounts become owners of their organization.
UPDATE memberships SET role = 'owner';
-- Exactly one owner per organization.
CREATE UNIQUE INDEX memberships_one_owner_idx ON memberships (organization_id) WHERE role = 'owner';

CREATE TABLE sessions (
  id_hash      bytea PRIMARY KEY,           -- SHA-256 of the token; the token itself is never stored
  user_id      uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL
);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);

CREATE TABLE audit_log (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  actor_user_id   uuid REFERENCES users (id) ON DELETE SET NULL,
  action          text NOT NULL,
  target          text,
  at              timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_org_at_idx ON audit_log (organization_id, at DESC);
