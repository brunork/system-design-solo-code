import { log, withRequestContext } from "../src/platform/logger.js";
import { queueMetrics } from "../src/platform/queue-metrics.js";
import { pool } from "../src/platform/db.js";

await withRequestContext(new Request("https://app.tidings.example/api/entries/42/publish",
  { headers: { "x-request-id": "req_7f3a" } }), async () => {
  log.info("publishing entry", { entryId: "42", organizationId: "org_9" });
  await new Promise((r) => setTimeout(r, 5)); // async boundary: context survives
  log.error("email provider returned 503", { provider: "email", attempt: 2 });
});
await pool.query(`INSERT INTO jobs (queue, payload, run_at) VALUES
  ('email.send-batch', '{}', now() - interval '7 minutes'),
  ('email.send-batch', '{}', now() - interval '1 minute')`);
await pool.query(`INSERT INTO jobs (queue, payload, status, last_error) VALUES ('integrations.slack-post', '{}', 'dead', '401 invalid_auth')`);
console.log(await queueMetrics());
await pool.query("DELETE FROM jobs WHERE payload = '{}'::jsonb");
await pool.end();
