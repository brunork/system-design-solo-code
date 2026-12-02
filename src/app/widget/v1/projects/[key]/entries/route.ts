// src/app/widget/v1/projects/[key]/entries/route.ts
import { pool } from "../../../../../../platform/db.js";

const CACHE = "public, max-age=0, s-maxage=60, stale-while-revalidate=300, stale-if-error=86400";

export async function GET(req: Request, { params }: { params: { key: string } }) {
  const { rows } = await pool.query(
    "SELECT payload, etag FROM widget_snapshots WHERE widget_key = $1", [params.key]);
  if (rows.length === 0) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "public, s-maxage=300" } });
  }
  const { payload, etag } = rows[0];
  const headers = { "Cache-Control": CACHE, ETag: etag, "Access-Control-Allow-Origin": "*" };
  if (req.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }
  return Response.json(payload, { headers });
}
