-- 002 (deploy 1, expand): new nullable column; old code ignores it
SET lock_timeout = '2s';
ALTER TABLE entries ADD COLUMN slug text;
