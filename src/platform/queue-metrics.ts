// src/platform/queue-metrics.ts: the numbers that describe the worker's health
import { pool } from "./db.js";

export async function queueMetrics() {
  const { rows } = await pool.query(`
    SELECT queue,
           count(*) FILTER (WHERE status = 'queued' AND run_at <= now())  AS ready,
           count(*) FILTER (WHERE status = 'running')                     AS running,
           count(*) FILTER (WHERE status = 'dead')                        AS dead,
           coalesce(extract(epoch FROM now() - min(run_at)
             FILTER (WHERE status = 'queued' AND run_at <= now())), 0)    AS oldest_ready_seconds
    FROM jobs GROUP BY queue ORDER BY queue`);
  return rows.map((r) => ({ queue: r.queue, ready: Number(r.ready), running: Number(r.running),
    dead: Number(r.dead), oldestReadySeconds: Math.round(Number(r.oldest_ready_seconds)) }));
}
