-- migrations/008_widget_read_model.sql: one precomputed row per project for the widget
CREATE TABLE widget_snapshots (
  project_id  uuid PRIMARY KEY REFERENCES projects (id) ON DELETE CASCADE,
  widget_key  text NOT NULL UNIQUE,
  payload     jsonb NOT NULL,          -- exactly what the widget endpoint returns
  etag        text NOT NULL,
  built_at    timestamptz NOT NULL DEFAULT now()
);
