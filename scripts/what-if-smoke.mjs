import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const distIndex = join(root, "work/what-if/dist/index.html");

execSync("npm run test --prefix work/what-if", { cwd: root, stdio: "inherit" });
execSync("npm run typecheck --prefix work/what-if", { cwd: root, stdio: "inherit" });

if (!existsSync(distIndex)) {
  console.warn("what-if-smoke: dist missing; run build:what-if in prebuild");
} else {
  console.log("what-if-smoke: ok");
}