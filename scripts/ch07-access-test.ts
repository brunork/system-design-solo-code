import { pool } from "../src/platform/db.js";
import { createSession, resolveSession, destroySession, sessionCookie, requirePermission, Forbidden } from "../src/modules/identity/index.js";
import { getEntryForOrg } from "../src/modules/publishing/internal/scoped.js";

const { rows: [u] } = await pool.query("INSERT INTO users (email) VALUES ('maya+' || floor(random()*1e9) || '@acme.example') RETURNING id");
const { rows: [orgA] } = await pool.query("SELECT id FROM organizations ORDER BY id LIMIT 1");
const { rows: [orgB] } = await pool.query("SELECT id FROM organizations ORDER BY id OFFSET 1 LIMIT 1");
await pool.query("INSERT INTO memberships (organization_id, user_id, role) VALUES ($1, $2, 'editor')", [orgA.id, u.id]);

const token = await createSession(u.id);
console.log("cookie:", sessionCookie("<token>"));
console.log("resolve valid token:", await resolveSession(token) !== null);
console.log("resolve forged token:", await resolveSession("forged"));
const { rows: [stored] } = await pool.query("SELECT encode(id_hash,'hex') h FROM sessions WHERE user_id = $1", [u.id]);
console.log("token stored in plaintext?", stored.h === token);

for (const [org, perm] of [[orgA.id, "entry:write"], [orgA.id, "entry:publish"], [orgB.id, "entry:read"]] as const) {
  try { console.log(`${perm} in ${org === orgA.id ? "own org" : "other org"}:`, await requirePermission(u.id, org, perm)); }
  catch (e) { console.log(`${perm} in ${org === orgA.id ? "own org" : "other org"}:`, e instanceof Forbidden ? "Forbidden" : e); }
}
const { rows: [entryB] } = await pool.query(
  "SELECT e.id FROM entries e JOIN projects p ON p.id = e.project_id WHERE p.organization_id = $1 LIMIT 1", [orgB.id]);
console.log("org A asks for org B's entry:", await getEntryForOrg(orgA.id, entryB.id));
await destroySession(token);
console.log("after logout:", await resolveSession(token));
await pool.end();
