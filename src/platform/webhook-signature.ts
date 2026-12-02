// src/platform/webhook-signature.ts
// Verifies "t=<unix seconds>,v1=<hex HMAC-SHA256 of `${t}.${rawBody}`>" headers,
// the scheme used by Stripe and several other providers.
import { createHmac, timingSafeEqual } from "node:crypto";

export function verifySignature(
  rawBody: string, header: string | null, secret: string, toleranceSeconds = 300,
  now = Math.floor(Date.now() / 1000),
): boolean {
  if (!header) return false;
  const parts = header.split(",").map((p) => p.split("=", 2) as [string, string]);
  const timestamp = Number(parts.find(([k]) => k === "t")?.[1]);
  const signatures = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!Number.isFinite(timestamp) || signatures.length === 0) return false;
  if (Math.abs(now - timestamp) > toleranceSeconds) return false; // replay protection
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest();
  return signatures.some((sig) => {
    const given = Buffer.from(sig, "hex");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}
