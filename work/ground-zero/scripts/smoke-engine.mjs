import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tsc = spawnSync("npm", ["run", "typecheck"], { cwd: root, encoding: "utf8" });
if (tsc.status !== 0) {
  console.error("ground-zero smoke: typecheck failed\n", tsc.stdout, tsc.stderr);
  process.exit(1);
}
console.log("ground-zero engine smoke ok");