-- Row-level security as a second line of defense (illustrative; Tidings postpones it, D007)
CREATE ROLE tidings_app LOGIN;          -- the application connects as a non-owner role
GRANT SELECT, INSERT, UPDATE, DELETE ON projects, entries TO tidings_app;

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE entries  ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON projects
  USING (organization_id = current_setting('app.organization_id', true)::uuid);
CREATE POLICY tenant_isolation ON entries
  USING (project_id IN (SELECT id FROM projects));  -- projects is already filtered
