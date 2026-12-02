// src/modules/notifications/internal/handlers.ts
import { pool } from "../../../platform/db.js";
import { enqueue, LEASE_SECONDS } from "../../../platform/jobs.js";
import { getPublishedEntry } from "../../publishing/index.js";
import { listConfirmedSubscriberIds } from "../../audience/index.js";
import { sendEmail, ProviderRejectedError, ProviderUnavailableError } from "./email-provider.js";

const BATCH = 500;

// Step 1: fan out. Create one delivery row per confirmed subscriber (idempotently),
// and one send job per batch, each page in its own transaction.
export async function onEntryPublished(payload: { entryId: string }): Promise<void> {
  const entry = await getPublishedEntry(payload.entryId);
  if (!entry) return; // unpublished or deleted since: nothing to send
  let after: string | null = null;
  for (;;) {
    const ids = await listConfirmedSubscriberIds(entry.projectId, after, BATCH);
    if (ids.length === 0) break;
    const tx = await pool.connect();
    try {
      await tx.query("BEGIN");
      const { rows } = await tx.query(
        `INSERT INTO email_deliveries (entry_id, subscriber_id)
         SELECT $1, unnest($2::uuid[])
         ON CONFLICT (entry_id, subscriber_id) DO NOTHING
         RETURNING id`,
        [entry.id, ids],
      );
      if (rows.length > 0) {
        await enqueue(tx, "email.send-batch", { deliveryIds: rows.map((r) => r.id) });
      }
      await tx.query("COMMIT");
    } catch (err) {
      await tx.query("ROLLBACK");
      throw err;
    } finally {
      tx.release();
    }
    after = ids[ids.length - 1];
  }
}

// Step 2: send. Each delivery is claimed before the provider call, so a retry
// never sends a delivery whose outcome is unknown (NFR4: at most once).
export async function onSendBatch(payload: { deliveryIds: string[] }): Promise<void> {
  // If an earlier attempt of this job died mid-call, its claimed deliveries are
  // ambiguous. Mark them unknown rather than risk sending twice.
  await pool.query(
    `UPDATE email_deliveries SET status = 'unknown'
     WHERE id = ANY($1::uuid[]) AND status = 'sending'
       AND claimed_at < now() - make_interval(secs => $2)`,
    [payload.deliveryIds, LEASE_SECONDS]);
  let retryable = 0;
  for (const deliveryId of payload.deliveryIds) {
    const claimed = await pool.query(
      `UPDATE email_deliveries d SET status = 'sending', claimed_at = now(), attempts = attempts + 1
       FROM subscribers s, entries e
       WHERE d.id = $1 AND d.status = 'pending'
         AND s.id = d.subscriber_id AND e.id = d.entry_id
       RETURNING s.email, e.title`,
      [deliveryId],
    );
    if (claimed.rowCount === 0) continue; // already handled by an earlier attempt
    const { email, title } = claimed.rows[0];
    try {
      const { messageId } = await sendEmail({ to: email, subject: title, idempotencyKey: deliveryId });
      await pool.query(
        "UPDATE email_deliveries SET status = 'sent', provider_message_id = $2 WHERE id = $1",
        [deliveryId, messageId]);
    } catch (err) {
      if (err instanceof ProviderUnavailableError) {
        // Known not sent: release the claim so the job's retry picks it up again.
        await pool.query("UPDATE email_deliveries SET status = 'pending' WHERE id = $1", [deliveryId]);
        retryable++;
      } else if (err instanceof ProviderRejectedError) {
        await pool.query("UPDATE email_deliveries SET status = 'failed' WHERE id = $1", [deliveryId]);
      } else {
        // Timeout or anything unexpected: the email may or may not have gone out.
        await pool.query("UPDATE email_deliveries SET status = 'unknown' WHERE id = $1", [deliveryId]);
      }
    }
  }
  if (retryable > 0) throw new Error(`${retryable} deliveries hit a transient provider error`);
}
