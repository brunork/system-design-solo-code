// src/platform/logger.ts: structured JSON logs, correlated by request ID
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

type Fields = Record<string, unknown>;
const context = new AsyncLocalStorage<Fields>();

function write(level: "debug" | "info" | "warn" | "error", msg: string, fields: Fields = {}) {
  const entry = { time: new Date().toISOString(), level, msg, ...context.getStore(), ...fields };
  // One JSON object per line on stdout; the platform ships it to log storage.
  process.stdout.write(JSON.stringify(entry) + "\n");
}

export const log = {
  info: (msg: string, f?: Fields) => write("info", msg, f),
  warn: (msg: string, f?: Fields) => write("warn", msg, f),
  error: (msg: string, f?: Fields) => write("error", msg, f),
};

// Wrap each request (or job) so every log line inside it carries the same IDs.
export async function withRequestContext<T>(
  req: Request, fn: () => Promise<T>,
): Promise<T> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  return context.run({ requestId, path: new URL(req.url).pathname }, fn);
}

export function withJobContext<T>(job: { id: string; queue: string }, fn: () => Promise<T>) {
  return context.run({ jobId: job.id, queue: job.queue }, fn);
}
