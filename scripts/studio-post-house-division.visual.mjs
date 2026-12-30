/**
 * Capture the Post-Production & VFX House Operating Divisions row and post form
 * at 1280px through real in-game navigation.
 * Not part of `npm run test:studio-empire` — CI does not install Playwright.
 *
 * Usage: node scripts/studio-post-house-division.visual.mjs [baseUrl] [outDir]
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

async function openNav(page, name) {
  const vis = page.getByRole("button", { name, exact: true }).first();
  const b = page.getByRole("button", { name, exact: true, includeHidden: true }).first();
  await b.waitFor({ state: "attached" });
  if (await vis.isVisible()) return vis.click();
  const grp = b.locator("xpath=ancestor::details[contains(@class,'nav-group')]");
  if ((await grp.count()) && !(await grp.first().evaluate((e) => e.open))) {
    await grp.first().locator("summary").click();
  }
  return b.click();
}

async function layoutCheck(page, label) {
  const metrics = await page.evaluate(() => {
    const desk = document.querySelector("main.desk");
    return {
      doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      body: document.body.scrollWidth - document.body.clientWidth,
      desk: desk ? desk.scrollWidth - desk.clientWidth : 0,
    };
  });
  assert.ok(metrics.doc <= 2, label + " document horizontal overflow " + JSON.stringify(metrics));
  assert.ok(metrics.body <= 2, label + " body horizontal overflow " + JSON.stringify(metrics));
  assert.ok(metrics.desk <= 2, label + " desk horizontal overflow " + JSON.stringify(metrics));
  return metrics;
}

const launched = process.argv[2] ? null : await startStaticServer();
const baseUrl = process.argv[2] || launched.baseUrl;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/local/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => d.accept());

  await page.goto(baseUrl);
  await page.getByRole("button", { name: "Sandbox Mode", exact: true }).click();
  const scenario = page.locator('form[data-action="new"] select[name="scenario"]');
  if (await scenario.count()) {
    await scenario.selectOption({ label: "Unlimited Hollywood" });
  }
  await page.getByRole("button", { name: "Start Sandbox", exact: true }).click();
  await page.locator("main.desk").waitFor();

  await openNav(page, "Finances");
  await page.getByRole("button", { name: "IP & Acquisitions", exact: true }).click();
  await page.locator('button[data-action="acquisitionsTab"][data-id="owned"]').click();
  await page.locator('form[data-action="createSubsidiary"] input[name="name"]').fill("Skywalker House");
  await page.locator('form[data-action="createSubsidiary"] select[name="kind"]').selectOption({
    label: "Post-Production & VFX House",
  });
  await page.getByRole("button", { name: "Create Subsidiary", exact: true }).click();
  await page.getByText("Operating Divisions").waitFor();
  await page.getByRole("cell", { name: "Skywalker House" }).waitFor();
  await page.getByRole("cell", { name: "Post-Production & VFX House" }).waitFor();
  const divisions = page.locator(".owned-ip-divisions");
  await divisions.scrollIntoViewIfNeeded();
  const divisionOverflow = await divisions.evaluate((el) => el.scrollWidth - el.clientWidth);
  assert.ok(divisionOverflow <= 2, "Operating Divisions table overflow " + divisionOverflow);
  const divisionShot = outDir + "/post-house-operating-divisions-1280.png";
  await page.screenshot({ path: divisionShot, fullPage: false });
  const divisionLayout = await layoutCheck(page, "Operating Divisions");

  await openNav(page, "Productions");
  await page.getByRole("button", { name: "+ Original project", exact: true }).click();
  await page.locator('form[data-action="create"] input[name="title"]').fill("House Cut");
  await page.locator('form[data-action="create"] input[name="premise"]').fill("A finishing-room drama");
  await page.getByRole("button", { name: "Plan film", exact: true }).click();
  await page.getByText("House Cut").first().waitFor();

  await page.getByRole("button", { name: "Sandbox Mode", exact: true }).click();
  const filmDetails = page.locator("details").filter({ hasText: "House Cut" }).first();
  await filmDetails.waitFor();
  if (!(await filmDetails.evaluate((e) => e.open))) {
    await filmDetails.locator("summary").click();
  }
  const skipForm = filmDetails.locator('form[data-action="sbSkip"]');
  await skipForm.waitFor();
  await skipForm.locator('select[name="target"]').selectOption("Post");
  await skipForm.getByRole("button", { name: "Advance production" }).click();
  await openNav(page, "Productions");
  const filmBtn = page.getByRole("button", { name: "House Cut", exact: true }).first();
  if (await filmBtn.count()) await filmBtn.click();
  else await page.getByText("House Cut").first().click();
  await page.getByText("15% less").waitFor();
  await page.getByText("15% off").first().waitFor();
  await page.getByRole("button", { name: "Finish cut", exact: true }).waitFor();
  const postForm = page.locator('form[data-action="post"]');
  await postForm.scrollIntoViewIfNeeded();
  const formOverflow = await postForm.evaluate((el) => el.scrollWidth - el.clientWidth);
  assert.ok(formOverflow <= 2, "post form overflow " + formOverflow);
  const postShot = outDir + "/post-house-post-form-1280.png";
  await page.screenshot({ path: postShot, fullPage: false });
  const postLayout = await layoutCheck(page, "Post form");

  assert.deepEqual(errors, [], "console errors: " + errors.join("; "));
  console.log(JSON.stringify({ divisionShot, postShot, divisionLayout, postLayout }, null, 2));
} finally {
  await browser.close();
  launched?.server?.close();
}
