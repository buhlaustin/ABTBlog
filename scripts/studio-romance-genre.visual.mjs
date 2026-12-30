/**
 * Capture Romance selected on the new-film form at 1280px through in-game navigation.
 * Not part of `npm run test:studio-empire` — CI does not install Playwright.
 *
 * Usage: node scripts/studio-romance-genre.visual.mjs [baseUrl] [outDir]
 */
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../work/studio-empire/", import.meta.url));
const outDir = process.argv[3] || "/opt/cursor/artifacts";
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
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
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
const clickNav = async (name) => {
  const vis = page.getByRole("button", { name, exact: true }).first();
  const b = page.getByRole("button", { name, exact: true, includeHidden: true }).first();
  await b.waitFor({ state: "attached" });
  if (await vis.isVisible()) return vis.click();
  await openNavFor(b);
  return b.click();
};

try {
  await page.goto(baseUrl);
  await page.getByRole("button", { name: "Open studio →" }).click();
  await page.waitForSelector("main.desk");
  await clickNav("Productions");
  await page.getByRole("button", { name: "+ Original project" }).click();
  await page.waitForSelector('form[data-action="create"] select[name="genre"]');
  const genre = page.locator('form[data-action="create"] select[name="genre"]');
  const options = await genre.locator("option").allTextContents();
  assert.ok(options.includes("Romance"), "Romance should be selectable: " + options.join(", "));
  await genre.selectOption("Romance");
  assert.equal(await genre.inputValue(), "Romance");
  await page.locator('form[data-action="create"] input[name="title"]').fill("Second First Kiss");
  const shot = join(outDir, "studio-romance-new-film.png");
  await page.screenshot({ path: shot, fullPage: false });
  assert.equal(errors.length, 0, errors.join("\n"));
  console.log("wrote", shot);
} finally {
  await browser.close();
  launched?.server.close();
}
