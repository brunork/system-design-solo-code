-- 004: must run outside a transaction block
CREATE UNIQUE INDEX CONCURRENTLY entries_project_slug_key ON entries (project_id, slug);
