/**
 * Manual Playwright check: Hayao Miyazaki Talent Profile > Filmography
 * shows corrected USD worldwide grosses.
 * Not part of `npm run test:studio-empire` — CI does not install Playwright.
 *
 * Usage:
 *   node scripts/studio-miyazaki-filmography.visual.mjs [baseUrl] [outDir]
 *
 * Optional: CHROMIUM_PATH=/path/to/chrome
 */
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../work/studio-empire/", import.meta.url));
const outDir = process.argv[3] || process.env.MIYAZAKI_SHOTS || "/opt/cursor/artifacts";
mkdirSync(outDir, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

function startStaticServer() {
  const server = createServer((req, res) => {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    const rel = decodeURIComponent(url.pathname === "/" ? "/game.html" : url.pathname);
    const path = join(root, rel.replace(/^\/+/, ""));
    if (!path.startsWith(root) || !existsSync(path) || !statSync(path).isFile()) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "content-type": MIME[extname(path)] || "application/octet-stream" });
    res.end(readFileSync(path));
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: "http://127.0.0.1:" + port + "/game.html" });
    });
  });
}

const launched = process.argv[2] ? null : await startStaticServer();
const baseUrl = process.argv[2] || launched.baseUrl;

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/google-chrome",
});
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("dialog", (d) => d.accept());

const openNavFor = async (btn) => {
  if (!(await btn.count())) return;
  const grp = btn.locator("xpath=ancestor::details[contains(@class,'nav-group')]");
  if ((await grp.count()) && !(await grp.first().evaluate((e) => e.open))) {
    await grp.first().locator("summary").click();
  }
};
const click = async (name) => {
  const vis = page.getByRole("button", { name, exact: true }).first();
  const b = page.getByRole("button", { name, exact: true, includeHidden: true }).first();
  await b.waitFor({ state: "attached" });
  if (await vis.isVisible()) return vis.click();
  await openNavFor(b);
  return b.click();
};

await page.goto(baseUrl);
await click("Open studio →");
await page.waitForSelector("main.desk");
await click("Talent");
await page.waitForSelector('input[name="talentQuery"]');
await page.locator('input[name="talentQuery"]').fill("Hayao Miyazaki");
await page.waitForSelector('button[data-action="openPerson"]');
await page.getByRole("button", { name: "Hayao Miyazaki", exact: true }).first().click();
await page.waitForSelector("text=Talent Profile");
await page.locator('button[data-action="talentProfileTab"][data-id="filmography"]').click();
await page.waitForSelector("text=Filmography");

const body = await page.locator("main.desk").innerText();
assert.match(body, /Hayao Miyazaki/);
assert.match(body, /Ponyo/);
assert.match(body, /\$207\.28M/);
assert.match(body, /Howl's Moving Castle/);
assert.match(body, /\$236M/);
assert.match(body, /Princess Mononoke/);
assert.match(body, /\$170M/);
assert.match(body, /Spirited Away/);
assert.match(body, /\$396M/);
assert.equal(body.includes("$15.5B"), false, "Ponyo must not show the yen-as-USD figure");
assert.equal(body.includes("$19.6B"), false, "Howl's must not show the yen-as-USD figure");
assert.equal(body.includes("$20.18B"), false, "Mononoke must not show the yen-as-USD figure");

const shot = join(outDir, "miyazaki-filmography.png");
await page.screenshot({ path: shot, fullPage: true });
assert.equal(errors.length, 0, "page errors: " + errors.join("; "));

await browser.close();
if (launched) launched.server.close();
console.log("wrote", shot);
