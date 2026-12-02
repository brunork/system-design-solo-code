-- Seed: 50 organizations, 200 projects, 100,000 entries (illustrative volume)
INSERT INTO organizations (name) SELECT 'Org ' || g FROM generate_series(1, 50) g;
INSERT INTO projects (organization_id, name, slug, widget_key)
SELECT o.id, 'Project ' || g, 'p-' || g, 'pk_live_' || g
FROM generate_series(1, 200) g
JOIN LATERAL (SELECT id FROM organizations ORDER BY id OFFSET (g % 50) LIMIT 1) o ON true;
INSERT INTO entries (project_id, title, status, published_at)
SELECT p.id, 'Entry ' || g,
       CASE WHEN g % 5 = 0 THEN 'draft' ELSE 'published' END,
       CASE WHEN g % 5 = 0 THEN NULL ELSE now() - (g || ' minutes')::interval END
FROM projects p, generate_series(1, 500) g;
ANALYZE;
