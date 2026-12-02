import { pool } from "../../../platform/db.js";

// Keyset pagination: stable and index-friendly for very large audiences.
export async function listConfirmedSubscriberIds(
  projectId: string, afterId: string | null, limit: number,
): Promise<string[]> {
  const { rows } = await pool.query(
    `SELECT id FROM subscribers
     WHERE project_id = $1 AND status = 'confirmed'
       AND ($2::uuid IS NULL OR id > $2::uuid)
     ORDER BY id LIMIT $3`,
    [projectId, afterId, limit],
  );
  return rows.map((r) => r.id);
}
