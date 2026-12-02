import { pool } from "../src/platform/db.js";
import { rebuildWidgetSnapshot } from "../src/modules/publishing/internal/widget-snapshot.js";
import { GET } from "../src/app/widget/v1/projects/[key]/entries/route.js";

const { rows: [p] } = await pool.query("SELECT id, widget_key FROM projects WHERE slug = 'p-77'");
const etag1 = await rebuildWidgetSnapshot(p.id);
const r1 = await GET(new Request("http://x"), { params: { key: p.widget_key } });
console.log("first request:", r1.status, r1.headers.get("cache-control"), r1.headers.get("etag"),
            `${(await r1.text()).length} bytes`);
const r2 = await GET(new Request("http://x", { headers: { "if-none-match": etag1 } }), { params: { key: p.widget_key } });
console.log("revalidation with same ETag:", r2.status);
await pool.query(`INSERT INTO entries (project_id, title, slug, status, published_at)
                  VALUES ($1, 'Webhooks for Slack', 'webhooks-slack-' || floor(random()*1e9), 'published', now())`, [p.id]);
const etag2 = await rebuildWidgetSnapshot(p.id);
const r3 = await GET(new Request("http://x", { headers: { "if-none-match": etag1 } }), { params: { key: p.widget_key } });
console.log("after publish, old ETag:", r3.status, "etag changed:", etag1 !== etag2);
console.log("explain:", (await pool.query(
  "EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF) SELECT payload, etag FROM widget_snapshots WHERE widget_key = $1",
  [p.widget_key])).rows.map((r) => r["QUERY PLAN"]).filter((l: string) => /Scan|Buffers: shared|Execution/.test(l)).join(" | "));
await pool.end();
