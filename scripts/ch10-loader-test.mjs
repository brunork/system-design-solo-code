// Runs loader.js in a minimal fake browser environment under four failure modes.
import { readFileSync } from "node:fs";
import vm from "node:vm";
const src = readFileSync("widget/loader.js", "utf8");

async function run(name, fetchImpl, { attachShadowThrows = false } = {}) {
  const appended = [];
  const errors = [];
  const ctx = {
    window: {}, setTimeout, clearTimeout, AbortController,
    document: {
      currentScript: { getAttribute: () => "pk_live_3f9a" },
      createElement: () => ({ attachShadow() { if (attachShadowThrows) throw new Error("boom"); return {}; } }),
      body: { appendChild: (n) => appended.push(n) },
    },
    fetch: fetchImpl,
  };
  const start = Date.now();
  try { vm.runInNewContext(src, ctx); } catch (e) { errors.push(e); }
  await new Promise((r) => setTimeout(r, 3300));
  console.log(`${name.padEnd(28)} sync errors: ${errors.length}  widget rendered: ${appended.length > 0}`);
}
process.on("unhandledRejection", (e) => console.log("UNHANDLED REJECTION:", e));
const ok = async () => ({ ok: true, json: async () => ({ entries: [1, 2, 3] }) });
await run("healthy API", ok);
await run("API returns 500", async () => ({ ok: false }));
await run("API never responds", (url, opts) => new Promise((_, rej) =>
  opts.signal.addEventListener("abort", () => rej(new Error("aborted")))));
await run("API returns invalid JSON", async () => ({ ok: true, json: async () => { throw new SyntaxError("bad"); } }));
await run("rendering throws", ok, { attachShadowThrows: true });
