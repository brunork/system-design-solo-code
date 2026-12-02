// Publishes an entry to 2,000 subscribers and runs 3 workers with injected
// provider failures; kills one worker mid-run. Then checks NFR4.
import { spawn, type ChildProcess } from "node:child_process";
import { pool } from "../src/platform/db.js";
import { publishEntry } from "../src/modules/publishing/index.js";

const N = Number(process.env.SUBSCRIBERS ?? 2000);
await pool.query("TRUNCATE jobs, email_deliveries, fake_outbox");
await pool.query("DELETE FROM subscribers WHERE email LIKE 'sub%@test.example'");
const { rows: [p] } = await pool.query("SELECT id FROM projects WHERE slug = 'p-1'");
await pool.query(
  `INSERT INTO subscribers (project_id, email, status)
   SELECT $1, 'sub' || g || '@test.example', 'confirmed' FROM generate_series(1, $2) g`,
  [p.id, N]);
const { rows: [e] } = await pool.query(
  `INSERT INTO entries (project_id, title, slug) VALUES ($1, 'Dark mode is here', 'dark-mode-' || floor(random()*1e9))
   RETURNING id`, [p.id]);

await publishEntry(e.id, { notify: true });
await publishEntry(e.id, { notify: true }); // double-click: must not enqueue twice

const env = { ...process.env, FAIL_RATE: "0.1", JOB_BACKOFF_BASE: "0.05",
              JOB_LEASE_SECONDS: "3", WORKER_IDLE_MS: "100" };
const workers: ChildProcess[] = [1, 2, 3].map(() =>
  spawn("npx", ["tsx", "src/worker/run.ts"], { env, stdio: ["ignore", "ignore", "ignore"] }));
setTimeout(() => { workers[0].kill("SIGKILL"); console.log("killed worker 1 mid-run"); }, 2500);

const started = Date.now();
for (;;) {
  await new Promise((r) => setTimeout(r, 500));
  const { rows: [j] } = await pool.query(
    "SELECT count(*) FILTER (WHERE status IN ('queued','running'))::int AS open FROM jobs");
  if (j.open === 0 && Date.now() - started > 3000) break;
}
workers.forEach((w) => w.kill("SIGTERM"));

const report = async (sql: string) => (await pool.query(sql)).rows;
console.log("entry.published jobs:", await report(
  "SELECT count(*)::int AS n FROM jobs WHERE queue = 'entry.published'"));
console.log("jobs:", await report("SELECT queue, status, count(*)::int AS n FROM jobs GROUP BY 1, 2 ORDER BY 1, 2"));
console.log("deliveries:", await report("SELECT status, count(*)::int AS n FROM email_deliveries GROUP BY 1 ORDER BY 1"));
console.log("emails accepted by provider:", await report("SELECT count(*)::int AS n FROM fake_outbox"));
console.log("recipients emailed more than once:", await report(
  "SELECT count(*)::int AS n FROM (SELECT idempotency_key FROM fake_outbox GROUP BY 1 HAVING count(*) > 1) d"));
console.log("sent deliveries missing from provider:", await report(
  `SELECT count(*)::int AS n FROM email_deliveries d
   WHERE status = 'sent' AND NOT EXISTS (SELECT 1 FROM fake_outbox o WHERE o.idempotency_key = d.id::text)`));
console.log(`elapsed: ${((Date.now() - started) / 1000).toFixed(1)}s`);
await pool.end();
process.exit(0);
