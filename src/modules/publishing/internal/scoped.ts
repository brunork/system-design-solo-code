// src/modules/publishing/internal/scoped.ts
// Every query that reads tenant data takes the organization ID and joins
// through projects, so a wrong entry ID can never return another tenant's row.
import { pool } from "../../../platform/db.js";

export async function getEntryForOrg(organizationId: string, entryId: string) {
  const { rows } = await pool.query(
    `SELECT e.id, e.title, e.status, e.project_id
       FROM entries e
       JOIN projects p ON p.id = e.project_id
      WHERE e.id = $1 AND p.organization_id = $2`,
    [entryId, organizationId]);
  return rows[0] ?? null;
}
