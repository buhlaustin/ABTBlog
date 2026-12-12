import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const distIndex = join(root, "work/what-if/dist/index.html");

execSync("npm run test --prefix work/what-if", { cwd: root, stdio: "inherit" });
execSync("npm run typecheck --prefix work/what-if", { cwd: root, stdio: "inherit" });

if (!existsSync(distIndex)) {
  console.warn("what-if-smoke: dist missing; run build:what-if in prebuild");
} else {
  const assetsDir = join(root, "work/what-if/dist/assets");
  const bundle = readdirSync(assetsDir)
    .filter((f) => f.endsWith(".js"))
    .map((f) => readFileSync(join(assetsDir, f), "utf8"))
    .join("\n");
  const endings = [
    "The One Who Stayed",
    "Built Something Lasting",
    "Chosen Family",
    "The Work You Needed to Make",
    "Peace with the Detours",
    "A Life in Full",
  ];
  const required = [...endings, "Nate Brennan", "Nadia Brennan"];
  const missing = required.filter((label) => !bundle.includes(label));
  if (missing.length) {
    throw new Error(`what-if-smoke: built bundle missing endings or gender-path cast: ${missing.join(", ")}`);
  }
  console.log(`what-if-smoke: ok (${endings.length} endings + male/female cast in bundle)`);
}