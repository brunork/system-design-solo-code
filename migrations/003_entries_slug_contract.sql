-- 003 (deploy 3, contract): only after every row has a slug and the new code writes it
SET lock_timeout = '2s';
ALTER TABLE entries ADD CONSTRAINT entries_slug_not_null CHECK (slug IS NOT NULL) NOT VALID;
ALTER TABLE entries VALIDATE CONSTRAINT entries_slug_not_null;   -- lighter lock, scans table
ALTER TABLE entries ALTER COLUMN slug SET NOT NULL;              -- skips the scan
ALTER TABLE entries DROP CONSTRAINT entries_slug_not_null;
