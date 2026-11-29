import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const script = join(root, "work/ground-zero/scripts/smoke-engine.mjs");
const out = spawnSync("node", [script], { encoding: "utf8" });
if (out.status !== 0) {
  console.error(out.stdout || out.stderr);
  process.exit(out.status ?? 1);
}
console.log(out.stdout.trim());