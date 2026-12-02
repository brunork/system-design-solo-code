// scripts/check-boundaries.ts
// A fitness function: fails the build if a module reaches into another
// module's internals or depends on a module it isn't allowed to.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";

const MODULES_DIR = resolve("src/modules");

// Allowed dependencies between modules (Figure 4-2).
const ALLOWED: Record<string, string[]> = {
  identity: [],
  billing: ["identity"],
  publishing: ["identity", "billing"],
  audience: ["publishing"],
  notifications: ["publishing", "audience"],
  integrations: ["publishing", "identity"],
};

function* tsFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* tsFiles(path);
    else if (path.endsWith(".ts")) yield path;
  }
}

const importRe = /from\s+["'](\.{1,2}\/[^"']+)["']/g;
const violations: string[] = [];

for (const file of tsFiles(MODULES_DIR)) {
  const fromModule = relative(MODULES_DIR, file).split("/")[0];
  for (const match of readFileSync(file, "utf8").matchAll(importRe)) {
    const target = resolve(dirname(file), match[1]);
    if (!target.startsWith(MODULES_DIR + "/")) continue; // platform, etc.
    const [toModule, ...rest] = relative(MODULES_DIR, target).split("/");
    if (toModule === fromModule) continue;
    const where = `${relative(".", file)} -> ${match[1]}`;
    if (!ALLOWED[fromModule]?.includes(toModule)) {
      violations.push(`${where}: ${fromModule} may not depend on ${toModule}`);
    } else if (rest.join("/") !== "index.js") {
      violations.push(`${where}: import ${toModule} through its index, not its internals`);
    }
  }
}

if (violations.length > 0) {
  console.error(`Boundary violations (${violations.length}):\n  ` + violations.join("\n  "));
  process.exit(1);
}
console.log("Module boundaries OK");
