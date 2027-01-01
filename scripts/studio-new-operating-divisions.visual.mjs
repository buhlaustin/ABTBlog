/**
 * Capture the founding picker and a new subsidiary detail page through in-game navigation.
 * Usage: node scripts/studio-new-operating-divisions.visual.mjs [baseUrl] [outDir]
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

const NEW_SUMMARIES = [
  ["Marketing & Publicity Agency", "Marketing 15% cheaper, trailer and social lift, client fees"],
  ["Music & Soundtrack Label", "Sound and score 10% cheaper, soundtrack royalties"],
  ["Home Entertainment Division", "Home video and digital +15%"],
  ["International Sales Agency", "International box office +5%, lower overseas fees"],
  ["Talent & Casting Agency", "Talent quotes 8% cheaper, faster casting"],
  ["Film Finance Arm", "Production and acquisition interest 1 point lower"],
];

const launched = process.argv[2] ? null : await startStaticServer();
const baseUrl = process.argv[2] || launched.baseUrl;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/local/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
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

  const kindSelect = page.locator('form[data-action="createSubsidiary"] select[name="kind"]');
  for (const [kind] of NEW_SUMMARIES) {
    const option = kindSelect.locator("option", { hasText: kind });
    assert.equal(await option.count(), 1, kind + " is in the founding picker");
  }

  const setup = page.locator(".division-setup-benefits");
  await setup.scrollIntoViewIfNeeded();
  for (const [kind, summary] of NEW_SUMMARIES) {
    await setup.getByText(kind, { exact: true }).waitFor();
    await setup.getByText(summary, { exact: true }).waitFor();
  }
  const setupOverflow = await setup.evaluate((el) => el.scrollWidth - el.clientWidth);
  assert.ok(setupOverflow <= 2, "setup benefits overflow " + setupOverflow);
  const clipped = await setup.evaluate((el) => {
    const cells = [...el.querySelectorAll("td")];
    return cells.filter((td) => td.scrollWidth - td.clientWidth > 2).map((td) => td.textContent);
  });
  assert.deepEqual(clipped, [], "setup benefit cells clip: " + clipped.join(" | "));
  const setupShot = outDir + "/new-division-founding-picker-1280.png";
  await page.screenshot({ path: setupShot, fullPage: false });
  const setupLayout = await layoutCheck(page, "Founding picker");

  await page.locator('form[data-action="createSubsidiary"] input[name="name"]').fill("Harbor Publicity");
  await kindSelect.selectOption({ label: "Marketing & Publicity Agency" });
  await page.getByRole("button", { name: "Create Subsidiary", exact: true }).click();
  await page.getByRole("button", { name: "Harbor Publicity", exact: true }).click();
  await page.getByText("Marketing 15% cheaper, trailer and social lift, client fees").waitFor();
  await page.getByText("Marketing & Publicity Agency").waitFor();
  const detailShot = outDir + "/new-division-detail-1280.png";
  await page.screenshot({ path: detailShot, fullPage: false });
  const detailLayout = await layoutCheck(page, "Subsidiary detail");
  const headerClip = await page.locator(".subsidiary-page-header").evaluate((el) => el.scrollWidth - el.clientWidth);
  assert.ok(headerClip <= 2, "detail header overflow " + headerClip);

  assert.deepEqual(errors, [], "console errors: " + errors.join("; "));
  console.log(JSON.stringify({ setupShot, detailShot, setupLayout, detailLayout }, null, 2));
} finally {
  await browser.close();
  launched?.server?.close();
}
