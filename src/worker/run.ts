// src/worker/run.ts: the worker process (same codebase, different entry point)
import { claim, complete, fail, type Job } from "../platform/jobs.js";
import { pool } from "../platform/db.js";
import { onEntryPublished, onSendBatch } from "../modules/notifications/index.js";

const handlers: Record<string, (payload: any) => Promise<void>> = {
  "entry.published": onEntryPublished,
  "email.send-batch": onSendBatch,
};

let stopping = false;
process.on("SIGTERM", () => { stopping = true; }); // finish current job, then exit

async function runOnce(queue: string): Promise<number> {
  const jobs = await claim(queue, 1);
  for (const job of jobs) {
    try {
      await handlers[queue](job.payload);
      await complete(job);
    } catch (err) {
      const outcome = await fail(job, err);
      console.error(JSON.stringify({ msg: "job failed", jobId: job.id, queue, outcome,
                                     error: String(err) }));
    }
  }
  return jobs.length;
}

const idleMs = Number(process.env.WORKER_IDLE_MS ?? 1000);
while (!stopping) {
  let worked = 0;
  for (const queue of Object.keys(handlers)) worked += await runOnce(queue);
  if (worked === 0) {
    if (process.env.EXIT_WHEN_IDLE) break;
    await new Promise((r) => setTimeout(r, idleMs));
  }
}
await pool.end();
