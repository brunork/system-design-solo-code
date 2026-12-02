// src/platform/jobs.ts: enqueue, claim, complete, and fail jobs stored in PostgreSQL
import type { PoolClient } from "pg";
import { pool } from "./db.js";

export interface Job { id: string; queue: string; payload: any; attempts: number; maxAttempts: number }

// Enqueue inside the caller's transaction, so the job exists if and only if
// the business change that requires it was committed.
export async function enqueue(
  tx: PoolClient, queue: string, payload: unknown, opts: { runAt?: Date } = {},
): Promise<void> {
  await tx.query(
    "INSERT INTO jobs (queue, payload, run_at) VALUES ($1, $2, coalesce($3, now()))",
    [queue, JSON.stringify(payload), opts.runAt ?? null],
  );
}

// Claim up to `limit` jobs. SKIP LOCKED lets many workers claim concurrently
// without blocking on, or double-claiming, the same rows. A job whose worker
// died is reclaimed once its lease expires.
export const LEASE_SECONDS = Number(process.env.JOB_LEASE_SECONDS ?? 60);

export async function claim(queue: string, limit: number, leaseSeconds = LEASE_SECONDS): Promise<Job[]> {
  const { rows } = await pool.query(
    `UPDATE jobs SET status = 'running',
                     attempts = attempts + 1,
                     locked_until = now() + make_interval(secs => $3)
     WHERE id IN (
       SELECT id FROM jobs
       WHERE queue = $1
         AND ((status = 'queued' AND run_at <= now())
           OR (status = 'running' AND locked_until < now()))
       ORDER BY run_at
       LIMIT $2
       FOR UPDATE SKIP LOCKED
     )
     RETURNING id, queue, payload, attempts, max_attempts`,
    [queue, limit, leaseSeconds],
  );
  return rows.map((r) => ({ id: r.id, queue: r.queue, payload: r.payload,
                            attempts: r.attempts, maxAttempts: r.max_attempts }));
}

export async function complete(job: Job): Promise<void> {
  await pool.query("UPDATE jobs SET status = 'done', locked_until = NULL WHERE id = $1", [job.id]);
}

// Exponential backoff with full jitter: wait a random time between 0 and
// min(cap, base * 2^attempts). After max_attempts, the job is dead-lettered.
export async function fail(job: Job, error: unknown): Promise<"retry" | "dead"> {
  const message = error instanceof Error ? error.message : String(error);
  if (job.attempts >= job.maxAttempts) {
    await pool.query(
      "UPDATE jobs SET status = 'dead', locked_until = NULL, last_error = $2 WHERE id = $1",
      [job.id, message]);
    return "dead";
  }
  const capSeconds = 3600, baseSeconds = Number(process.env.JOB_BACKOFF_BASE ?? 2);
  const delay = Math.random() * Math.min(capSeconds, baseSeconds * 2 ** job.attempts);
  await pool.query(
    `UPDATE jobs SET status = 'queued', locked_until = NULL, last_error = $2,
            run_at = now() + make_interval(secs => $3) WHERE id = $1`,
    [job.id, message, delay]);
  return "retry";
}
