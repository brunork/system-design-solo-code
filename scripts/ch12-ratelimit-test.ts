import { allow } from "../src/platform/rate-limit.js";
import { pool } from "../src/platform/db.js";
await pool.query("TRUNCATE rate_limits");
const results = await Promise.all(Array.from({ length: 25 }, () => allow("widget:pk_live_3f9a", 20, 60)));
const allowed = results.filter((r) => r.allowed).length;
console.log(`25 concurrent requests, limit 20/min: ${allowed} allowed, ${25 - allowed} limited, retry after ~${results.find(r => !r.allowed)?.retryAfterSeconds}s`);
await pool.end();
