// src/modules/publishing/internal/widget-snapshot.ts
// Rebuilds a project's widget payload. Runs as a job after every publish,
// unpublish, or edit of a published entry.
import { createHash } from "node:crypto";
import { pool } from "../../../platform/db.js";

export async function rebuildWidgetSnapshot(projectId: string): Promise<string> {
  const { rows } = await pool.query(
    `SELECT e.id, e.title, e.slug, e.published_at
       FROM entries e
      WHERE e.project_id = $1 AND e.status = 'published'
      ORDER BY e.published_at DESC LIMIT 10`, [projectId]);
  const payload = { entries: rows.map((r) => ({
    id: r.id, title: r.title, slug: r.slug, publishedAt: r.published_at })) };
  const etag = `"${createHash("sha256").update(JSON.stringify(payload)).digest("base64url").slice(0, 16)}"`;
  await pool.query(
    `INSERT INTO widget_snapshots (project_id, widget_key, payload, etag)
     SELECT id, widget_key, $2, $3 FROM projects WHERE id = $1
     ON CONFLICT (project_id) DO UPDATE
       SET payload = EXCLUDED.payload, etag = EXCLUDED.etag, built_at = now()`,
    [projectId, JSON.stringify(payload), etag]);
  return etag;
}
