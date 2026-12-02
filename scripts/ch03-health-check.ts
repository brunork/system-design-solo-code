import { GET } from "../src/app/api/health/route.js";
import { pool } from "../src/platform/db.js";
const res = await GET();
console.log(res.status, await res.text());
await pool.end();
