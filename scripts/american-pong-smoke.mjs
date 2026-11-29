/**
 * American Pong static host smoke.
 * Run: node scripts/american-pong-smoke.mjs
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = join(root, "work", "american-pong", "index.html");

function fail(msg) {
  console.error(`FAIL: ${msg}`);
  process.exit(1);
}

if (!existsSync(indexPath)) fail("work/american-pong/index.html missing");

const html = readFileSync(indexPath, "utf8");
if (!html.includes('id="game"') || !html.includes("American Pong")) {
  fail("index.html missing expected game shell");
}
if (!html.includes("WIN_SCORE = 7")) fail("game logic not present");

console.log("OK: american-pong smoke");