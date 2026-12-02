// src/app/api/health/route.ts
// Readiness check: is this instance able to serve traffic right now?
import { pool } from "../../../platform/db.js";

export async function GET(): Promise<Response> {
  const started = Date.now();
  try {
    await pool.query("SELECT 1");
    return Response.json(
      { status: "ok", db: "ok", latencyMs: Date.now() - started },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { status: "unavailable", db: "unreachable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
