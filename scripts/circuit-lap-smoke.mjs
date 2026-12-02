import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const distIndex = join(root, "work/circuit-lap/dist/index.html");

execSync("npm run typecheck --prefix work/circuit-lap", { cwd: root, stdio: "inherit" });

if (!existsSync(distIndex)) {
  console.warn("circuit-lap-smoke: dist missing; run build:circuit-lap in prebuild");
} else {
  console.log("circuit-lap-smoke: ok");
}