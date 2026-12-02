-- Backfill in small batches so no single transaction holds locks for long.
-- Run repeatedly (e.g., from a job) until it reports UPDATE 0.
WITH batch AS (
  SELECT id FROM entries
  WHERE slug IS NULL
  ORDER BY id
  LIMIT 1000
  FOR UPDATE SKIP LOCKED
)
UPDATE entries e
SET slug = left(regexp_replace(lower(e.title), '[^a-z0-9]+', '-', 'g'), 50)
           || '-' || left(e.id::text, 8)
FROM batch
WHERE e.id = batch.id;
