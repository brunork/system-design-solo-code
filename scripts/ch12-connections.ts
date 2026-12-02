// 150 concurrent "requests", each running a 200 ms query.
import pg from "pg";
const url = process.env.DATABASE_URL!;
const N = 150;

// A: one new connection per request (what naive serverless functions do)
let ok = 0, refused = 0; let t0 = Date.now();
await Promise.all(Array.from({ length: N }, async () => {
  const c = new pg.Client({ connectionString: url });
  try { await c.connect(); await c.query("SELECT pg_sleep(0.2)"); ok++; }
  catch (e: any) { refused++; if (refused === 1) console.log("first error:", e.message); }
  finally { await c.end().catch(() => {}); }
}));
console.log(`A) connection per request: ${ok} ok, ${refused} refused, ${Date.now() - t0} ms`);

// B: a shared pool of 10 connections
const pool = new pg.Pool({ connectionString: url, max: 10 });
ok = 0; refused = 0; t0 = Date.now();
await Promise.all(Array.from({ length: N }, async () => {
  try { await pool.query("SELECT pg_sleep(0.2)"); ok++; } catch { refused++; }
}));
console.log(`B) pool of 10:            ${ok} ok, ${refused} refused, ${Date.now() - t0} ms`);
await pool.end();
