// src/app/api/webhooks/billing/route.ts
// Verify, store, acknowledge. Processing happens later, in a job.
import { pool } from "../../../../platform/db.js";
import { enqueue } from "../../../../platform/jobs.js";
import { verifySignature } from "../../../../platform/webhook-signature.js";

export async function POST(req: Request): Promise<Response> {
  const rawBody = await req.text(); // the exact bytes that were signed
  const secret = process.env.BILLING_WEBHOOK_SECRET!;
  if (!verifySignature(rawBody, req.headers.get("stripe-signature"), secret)) {
    return new Response("invalid signature", { status: 400 });
  }
  const event = JSON.parse(rawBody) as { id: string; type: string };

  const tx = await pool.connect();
  try {
    await tx.query("BEGIN");
    const { rowCount } = await tx.query(
      `INSERT INTO webhook_events (provider, external_event_id, event_type, payload)
       VALUES ('billing', $1, $2, $3)
       ON CONFLICT (provider, external_event_id) DO NOTHING`,
      [event.id, event.type, rawBody]);
    if (rowCount === 1) {
      await enqueue(tx, "billing.process-event", { externalEventId: event.id });
    }
    await tx.query("COMMIT");
  } catch (err) {
    await tx.query("ROLLBACK");
    throw err; // 500: the provider will retry later
  } finally {
    tx.release();
  }
  return new Response(null, { status: 200 }); // duplicate deliveries also get 200
}
