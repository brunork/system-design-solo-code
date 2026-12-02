// src/modules/identity/internal/access.ts
import { pool } from "../../../platform/db.js";

export type Role = "owner" | "admin" | "editor" | "viewer";
export type Permission =
  | "entry:read" | "entry:write" | "entry:publish"
  | "project:manage" | "member:manage" | "billing:manage";

const GRANTS: Record<Role, readonly Permission[]> = {
  viewer: ["entry:read"],
  editor: ["entry:read", "entry:write"],
  admin:  ["entry:read", "entry:write", "entry:publish", "project:manage", "member:manage"],
  owner:  ["entry:read", "entry:write", "entry:publish", "project:manage", "member:manage", "billing:manage"],
};

export class Forbidden extends Error {}

// The one place where "can this user do this in this organization?" is answered.
// Non-members get the same error as members without the permission, so the
// response never reveals whether an organization exists.
export async function requirePermission(
  userId: string, organizationId: string, permission: Permission,
): Promise<Role> {
  const { rows } = await pool.query(
    "SELECT role FROM memberships WHERE user_id = $1 AND organization_id = $2",
    [userId, organizationId]);
  const role = rows[0]?.role as Role | undefined;
  if (!role || !GRANTS[role].includes(permission)) throw new Forbidden();
  return role;
}
