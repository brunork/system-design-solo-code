// src/modules/publishing/internal/publish.ts
import { pool } from "../../../platform/db.js";
import { enqueue } from "../../../platform/jobs.js";

export async function publishEntry(entryId: string, opts: { notify: boolean }): Promise<void> {
  const tx = await pool.connect();
  try {
    await tx.query("BEGIN");
    const { rowCount } = await tx.query(
      `UPDATE entries SET status = 'published', published_at = now(), scheduled_for = NULL
       WHERE id = $1 AND status <> 'published'`,
      [entryId],
    );
    if (rowCount === 1 && opts.notify) {
      await enqueue(tx, "entry.published", { entryId });   // same transaction
    }
    await tx.query("COMMIT");
  } catch (err) {
    await tx.query("ROLLBACK");
    throw err;
  } finally {
    tx.release();
  }
}
