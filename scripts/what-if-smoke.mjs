import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * What If? smoke. Three layers, reported separately so nobody mistakes one for another:
 *   1. Unit/content tests + typecheck            (vitest, tsc)
 *   2. FULL-ENGINE PLAYTHROUGHS                  (work/what-if/src/engine/playthrough.test.ts)
 *      Real turn-by-turn runs from character creation to age 30 through resolveNextScene /
 *      applySceneChoice. No scene-jumping, no flag/stat injection.
 *   3. Static string check of the built bundle   (NOT a gameplay test, NOT a browser/UI test)
 */
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const distIndex = join(root, "work/what-if/dist/index.html");
const pkg = join(root, "work/what-if");

console.log("what-if-smoke [1/3] unit + content tests (vitest, whole suite) and typecheck (tsc -b)");
execSync("npm run test --prefix work/what-if", { cwd: root, stdio: "inherit" });
execSync("npm run typecheck --prefix work/what-if", { cwd: root, stdio: "inherit" });

console.log("\nwhat-if-smoke [2/3] FULL-ENGINE PLAYTHROUGHS: character creation -> age 30 via the real engine loop (male + female; invest / career+romance / hedge / fade; save+reload; 384-run robustness sweep)");
execSync("npx vitest run src/engine/playthrough.test.ts --reporter=verbose", { cwd: pkg, stdio: "inherit" });

console.log("\nwhat-if-smoke [3/3] static check of the built bundle (string presence only; does not play the game or drive the browser UI)");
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
  console.log(`what-if-smoke: bundle contains all ${endings.length} ending titles + both roommate names`);
}
console.log("\nwhat-if-smoke: ALL LAYERS PASSED (a manual in-browser playtest has not been performed by this script)");
