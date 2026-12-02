// src/platform/http.ts: every outbound HTTP call goes through here.
export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const RETRYABLE = new Set([408, 425, 429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function fetchWithPolicy(
  url: string,
  init: RequestInit & { idempotencyKey?: string } = {},
  policy = { timeoutMs: 5_000, maxAttempts: 3, baseDelayMs: 200, maxDelayMs: 5_000 },
): Promise<Response> {
  const method = (init.method ?? "GET").toUpperCase();
  // Only retry requests that are safe to repeat: idempotent methods,
  // or non-idempotent ones that carry an idempotency key the server honors.
  const canRetry = ["GET", "HEAD", "PUT", "DELETE"].includes(method) || !!init.idempotencyKey;
  const headers = new Headers(init.headers);
  if (init.idempotencyKey) headers.set("Idempotency-Key", init.idempotencyKey);

  for (let attempt = 1; ; attempt++) {
    let res: Response | undefined;
    let error: unknown;
    try {
      res = await fetch(url, { ...init, headers, signal: AbortSignal.timeout(policy.timeoutMs) });
      if (res.ok) return res;
      if (!RETRYABLE.has(res.status)) throw new HttpError(res.status, `${method} ${url} -> ${res.status}`);
    } catch (err) {
      if (err instanceof HttpError) throw err;
      error = err; // timeout or network error
    }
    if (!canRetry || attempt >= policy.maxAttempts) {
      throw error ?? new HttpError(res!.status, `${method} ${url} -> ${res!.status} after ${attempt} attempts`);
    }
    // Honor Retry-After (seconds) when the server sends it; otherwise back off with jitter.
    const retryAfter = Number(res?.headers.get("retry-after"));
    const backoff = Math.random() * Math.min(policy.maxDelayMs, policy.baseDelayMs * 2 ** attempt);
    await sleep(Number.isFinite(retryAfter) && retryAfter > 0
      ? Math.min(retryAfter * 1000, policy.maxDelayMs) : backoff);
  }
}
