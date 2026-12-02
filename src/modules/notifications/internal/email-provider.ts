// A stand-in for a transactional email provider's HTTP API, used to test
// failure handling. It records every message it *accepts* in fake_outbox.
import pg from "pg";

export class ProviderRejectedError extends Error {}   // definitive: will never succeed
export class ProviderUnavailableError extends Error {} // known not sent: safe to retry
export class ProviderTimeoutError extends Error {}     // outcome unknown

const outbox = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
const failRate = Number(process.env.FAIL_RATE ?? 0);

export async function sendEmail(msg: { to: string; subject: string; idempotencyKey: string }) {
  const roll = Math.random();
  if (roll < failRate * 0.6) throw new ProviderUnavailableError("503 from provider");
  if (roll < failRate * 0.8) {
    // The provider accepted the message, but the response never reached us.
    await outbox.query("INSERT INTO fake_outbox (idempotency_key, recipient) VALUES ($1, $2)",
      [msg.idempotencyKey, msg.to]);
    throw new ProviderTimeoutError("timed out waiting for provider response");
  }
  if (roll < failRate) throw new ProviderRejectedError("422 invalid recipient");
  await outbox.query("INSERT INTO fake_outbox (idempotency_key, recipient) VALUES ($1, $2)",
    [msg.idempotencyKey, msg.to]);
  return { messageId: `msg_${msg.idempotencyKey}` };
}
