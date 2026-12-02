import { createServer } from "node:http";
import { createHmac } from "node:crypto";
import { pool } from "../src/platform/db.js";
import { POST } from "../src/app/api/webhooks/billing/route.js";
import { fetchWithPolicy } from "../src/platform/http.js";

process.env.BILLING_WEBHOOK_SECRET = "whsec_test";
await pool.query("DELETE FROM webhook_events; DELETE FROM jobs WHERE queue = 'billing.process-event'");
const body = JSON.stringify({ id: "evt_123", type: "customer.subscription.updated" });
const sign = (t: number, b = body) => `t=${t},v1=` + createHmac("sha256", "whsec_test").update(`${t}.${b}`).digest("hex");
const now = Math.floor(Date.now() / 1000);
const call = (sig: string, b = body) => POST(new Request("http://x/api/webhooks/billing",
  { method: "POST", body: b, headers: { "stripe-signature": sig } }));

console.log("valid signature:", (await call(sign(now))).status);
console.log("same event delivered again:", (await call(sign(now))).status);
console.log("tampered body:", (await call(sign(now), body.replace("123", "999"))).status);
console.log("signature 10 minutes old:", (await call(sign(now - 600))).status);
const { rows: [c] } = await pool.query(
  "SELECT (SELECT count(*) FROM webhook_events)::int AS events, (SELECT count(*) FROM jobs WHERE queue='billing.process-event')::int AS jobs");
console.log("stored events / processing jobs:", c);

// Outbound: a flaky server that fails twice (503, then 429 with Retry-After), then succeeds.
let hits = 0;
const server = createServer((req, res) => {
  hits++;
  if (hits === 1) { res.writeHead(503).end(); return; }
  if (hits === 2) { res.writeHead(429, { "Retry-After": "1" }).end(); return; }
  if (req.url === "/slow") { setTimeout(() => res.end("late"), 3000); return; }
  res.end("ok");
}).listen(4555);
const t0 = Date.now();
const r = await fetchWithPolicy("http://127.0.0.1:4555/thing");
console.log(`GET after 503 and 429: ${r.status} on attempt ${hits}, ${(Date.now() - t0)} ms`);
hits = 10;
try { await fetchWithPolicy("http://127.0.0.1:4555/slow", {}, { timeoutMs: 500, maxAttempts: 2, baseDelayMs: 50, maxDelayMs: 200 }); }
catch (e: any) { console.log("slow endpoint:", e.name, "after", hits - 10, "attempts"); }
hits = 0;
try { await fetchWithPolicy("http://127.0.0.1:4555/charge", { method: "POST" }); }
catch (e: any) { console.log("POST without idempotency key after 503:", e.message, `(${hits} attempt)`); }
server.close(); await pool.end();
