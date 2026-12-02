import type { PublishedEntry } from "./types.js";
import { pool } from "../../../platform/db.js";

export async function getPublishedEntry(entryId: string): Promise<PublishedEntry | null> {
  const { rows } = await pool.query(
    `SELECT id, project_id, title, body_markdown, published_at
       FROM entries WHERE id = $1 AND status = 'published'`,
    [entryId],
  );
  const r = rows[0];
  return r
    ? { id: r.id, projectId: r.project_id, title: r.title,
        bodyMarkdown: r.body_markdown, publishedAt: r.published_at }
    : null;
}

export async function listLatestPublished(projectId: string, limit = 10): Promise<PublishedEntry[]> {
  const { rows } = await pool.query(
    `SELECT id, project_id, title, body_markdown, published_at
       FROM entries WHERE project_id = $1 AND status = 'published'
      ORDER BY published_at DESC LIMIT $2`,
    [projectId, limit],
  );
  return rows.map((r) => ({ id: r.id, projectId: r.project_id, title: r.title,
    bodyMarkdown: r.body_markdown, publishedAt: r.published_at }));
}
