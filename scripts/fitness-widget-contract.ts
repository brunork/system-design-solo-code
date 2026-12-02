// scripts/fitness-widget-contract.ts
// Fitness function: the public widget payload stays small and exposes only
// the fields in its contract (D016). Runs in CI against a seeded database.
import { pool } from "../src/platform/db.js";

const MAX_BYTES = 8 * 1024;
const ENTRY_FIELDS = ["id", "title", "slug", "publishedAt"]; // the /v1 contract

const { rows } = await pool.query("SELECT widget_key, payload FROM widget_snapshots");
const failures: string[] = [];
for (const { widget_key, payload } of rows) {
  const bytes = Buffer.byteLength(JSON.stringify(payload));
  if (bytes > MAX_BYTES) failures.push(`${widget_key}: ${bytes} bytes > ${MAX_BYTES}`);
  for (const entry of payload.entries ?? []) {
    const extra = Object.keys(entry).filter((k) => !ENTRY_FIELDS.includes(k));
    if (extra.length) failures.push(`${widget_key}: unexpected fields ${extra.join(", ")}`);
  }
}
await pool.end();
if (failures.length) { console.error("Widget contract violations:\n  " + failures.join("\n  ")); process.exit(1); }
console.log(`Widget contract OK (${rows.length} snapshots checked)`);
