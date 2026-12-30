/**
 * Capture subsidiary setup and division tables at 1280px through in-game navigation.
 * Not part of `npm run test:studio-empire` — CI does not install Playwright.
 *
 * Usage: node scripts/studio-operating-division-benefits.visual.mjs [baseUrl] [outDir]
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

async function createDivision(page, name, kind) {
  await page.locator('form[data-action="createSubsidiary"] input[name="name"]').fill(name);
  await page.locator('form[data-action="createSubsidiary"] select[name="kind"]').selectOption({ label: kind });
  await page.getByRole("button", { name: "Create Subsidiary", exact: true }).click();
  await page.getByRole("cell", { name }).waitFor();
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
  await page.getByText("Division benefits & weekly cost").waitFor();
  await page.getByText("Shows cost 10% less, +2 quality").waitFor();
  const setup = page.locator(".division-setup-benefits");
  await setup.scrollIntoViewIfNeeded();
  const setupOverflow = await setup.evaluate((el) => el.scrollWidth - el.clientWidth);
  assert.ok(setupOverflow <= 2, "setup benefits overflow " + setupOverflow);
  const setupShot = outDir + "/division-setup-benefits-1280.png";
  await page.screenshot({ path: setupShot, fullPage: false });
  const setupLayout = await layoutCheck(page, "Division setup");

  await createDivision(page, "Northlight Television", "Television Studio");
  await createDivision(page, "Summit Distribution", "Distribution Arm");
  await createDivision(page, "Lot Company", "Studio Facilities & Lots Division");
  await createDivision(page, "Skywalker House", "Post-Production & VFX House");

  await page.getByText("Film & TV Labels").waitFor();
  const labels = page.locator(".owned-ip-labels");
  await labels.scrollIntoViewIfNeeded();
  await page.getByText("Shows cost 10% less, +2 quality").first().waitFor();
  await page.getByText("Wider self-distribution, 10% lower distributor fees").first().waitFor();
  const benefitCase = await page.locator(".division-benefit").first().evaluate((el) => getComputedStyle(el).textTransform);
  assert.equal(benefitCase, "none", "label benefit text stays sentence case");
  const labelsOverflow = await labels.evaluate((el) => el.scrollWidth - el.clientWidth);
  assert.ok(labelsOverflow <= 2, "labels table overflow " + labelsOverflow);
  const labelsShot = outDir + "/division-labels-benefits-1280.png";
  await page.screenshot({ path: labelsShot, fullPage: false });
  const labelsLayout = await layoutCheck(page, "Film and TV labels");

  await page.getByText("Operating Divisions").waitFor();
  const divisions = page.locator(".owned-ip-divisions");
  await divisions.scrollIntoViewIfNeeded();
  await page.getByText("Upkeep 15% lower, lease income 15% higher").first().waitFor();
  await page.locator(".division-driver").first().waitFor();
  await page.getByText("$9K/wk").first().waitFor();
  const divisionOverflow = await divisions.evaluate((el) => el.scrollWidth - el.clientWidth);
  assert.ok(divisionOverflow <= 2, "Operating Divisions table overflow " + divisionOverflow);
  const divisionsShot = outDir + "/division-operating-benefits-1280.png";
  await page.screenshot({ path: divisionsShot, fullPage: false });
  const divisionsLayout = await layoutCheck(page, "Operating Divisions");

  assert.deepEqual(errors, [], "console errors: " + errors.join("; "));
  console.log(JSON.stringify({ setupShot, labelsShot, divisionsShot, setupLayout, labelsLayout, divisionsLayout }, null, 2));
} finally {
  await browser.close();
  launched?.server?.close();
}
