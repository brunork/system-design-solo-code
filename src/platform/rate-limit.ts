// src/platform/rate-limit.ts: fixed-window rate limiting in one SQL statement
import { pool } from "./db.js";

export async function allow(bucket: string, limit: number, windowSeconds: number)
  : Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const { rows: [r] } = await pool.query(
    `INSERT INTO rate_limits (bucket, window_start, hits)
     VALUES ($1, to_timestamp(floor(extract(epoch FROM now()) / $2) * $2), 1)
     ON CONFLICT (bucket, window_start) DO UPDATE SET hits = rate_limits.hits + 1
     RETURNING hits,
       ceil($2 - extract(epoch FROM now() - window_start))::int AS retry_after`,
    [bucket, windowSeconds]);
  return { allowed: r.hits <= limit, retryAfterSeconds: Math.max(1, r.retry_after) };
}
