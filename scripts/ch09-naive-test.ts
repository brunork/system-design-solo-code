// The naive version: send every delivery in the batch, retry the whole batch on error.
import { pool } from "../src/platform/db.js";
import { claim, complete, fail } from "../src/platform/jobs.js";
import { onEntryPublished } from "../src/modules/notifications/index.js";
import { publishEntry } from "../src/modules/publishing/index.js";
import { sendEmail } from "../src/modules/notifications/internal/email-provider.js";

async function naiveSendBatch(payload: { deliveryIds: string[] }) {
  for (const id of payload.deliveryIds) {
    const { rows: [d] } = await pool.query(
      `SELECT s.email, e.title FROM email_deliveries d
       JOIN subscribers s ON s.id = d.subscriber_id JOIN entries e ON e.id = d.entry_id
       WHERE d.id = $1`, [id]);
    await sendEmail({ to: d.email, subject: d.title, idempotencyKey: id }); // throws on any error
    await pool.query("UPDATE email_deliveries SET status = 'sent' WHERE id = $1", [id]);
  }
}

await pool.query("TRUNCATE jobs, email_deliveries, fake_outbox");
const { rows: [p] } = await pool.query("SELECT id FROM projects WHERE slug = 'p-1'");
const { rows: [e] } = await pool.query(
  `INSERT INTO entries (project_id, title, slug) VALUES ($1, 'Naive send', 'naive-' || floor(random()*1e9)) RETURNING id`, [p.id]);
await publishEntry(e.id, { notify: true });
for (;;) {
  const [pub] = await claim("entry.published", 1);
  if (pub) { await onEntryPublished(pub.payload); await complete(pub); continue; }
  const [job] = await claim("email.send-batch", 1);
  if (!job) {
    const { rows: [o] } = await pool.query("SELECT count(*)::int AS n FROM jobs WHERE status IN ('queued','running')");
    if (o.n === 0) break;
    await new Promise((r) => setTimeout(r, 50)); continue;
  }
  try { await naiveSendBatch(job.payload); await complete(job); } catch (err) { await fail(job, err); }
}
const q = async (sql: string) => (await pool.query(sql)).rows[0];
console.log("emails accepted by provider:", await q("SELECT count(*)::int AS n FROM fake_outbox"));
console.log("recipients emailed more than once:", await q(
  "SELECT count(*)::int AS n FROM (SELECT idempotency_key FROM fake_outbox GROUP BY 1 HAVING count(*) > 1) d"));
console.log("worst case, emails to one recipient:", await q(
  "SELECT max(c)::int AS n FROM (SELECT count(*) c FROM fake_outbox GROUP BY idempotency_key) d"));
console.log("jobs dead-lettered:", await q("SELECT count(*)::int AS n FROM jobs WHERE status = 'dead'"));
await pool.end(); process.exit(0);
