// src/modules/identity/internal/sessions.ts
import { createHash, randomBytes } from "node:crypto";
import { pool } from "../../../platform/db.js";

const IDLE_TIMEOUT_MS = 7 * 24 * 3600 * 1000;      // sliding: renewed on use
const ABSOLUTE_TIMEOUT_MS = 30 * 24 * 3600 * 1000;  // hard cap regardless of activity

const hash = (token: string) => createHash("sha256").update(token).digest();

// Called after a successful login. Returns the token for the cookie.
// Creating a fresh token at login is what prevents session fixation.
export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url"); // 256 bits from a CSPRNG
  await pool.query(
    "INSERT INTO sessions (id_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(secs => $3))",
    [hash(token), userId, IDLE_TIMEOUT_MS / 1000]);
  return token;
}

export async function resolveSession(token: string | undefined): Promise<{ userId: string } | null> {
  if (!token) return null;
  const { rows } = await pool.query(
    `UPDATE sessions
        SET last_seen_at = now(),
            expires_at = least(now() + make_interval(secs => $2),
                               created_at + make_interval(secs => $3))
      WHERE id_hash = $1 AND expires_at > now()
      RETURNING user_id`,
    [hash(token), IDLE_TIMEOUT_MS / 1000, ABSOLUTE_TIMEOUT_MS / 1000]);
  return rows[0] ? { userId: rows[0].user_id } : null;
}

export async function destroySession(token: string): Promise<void> {
  await pool.query("DELETE FROM sessions WHERE id_hash = $1", [hash(token)]);
}

export const sessionCookie = (token: string) =>
  `__Host-tidings_session=${token}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${ABSOLUTE_TIMEOUT_MS / 1000}`;
