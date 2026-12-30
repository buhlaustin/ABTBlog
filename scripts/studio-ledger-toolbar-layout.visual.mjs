/**
 * Manual Playwright check: ledger toolbar fields at 1280 show full values and placeholders.
 * Not part of `npm run test:studio-empire` — CI does not install Playwright.
 *
 * Usage:
 *   npm install --no-save playwright
 *   node scripts/studio-ledger-toolbar-layout.visual.mjs
 *
 * Optional: CHROMIUM_PATH=/path/to/chrome
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = fileURLToPath(new URL("../work/studio-empire/", import.meta.url));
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
  const hidden = page.getByRole("button", { name, exact: true, includeHidden: true }).first();
  await hidden.waitFor({ state: "attached" });
  if (await vis.isVisible()) return vis.click();
  const grp = hidden.locator("xpath=ancestor::details[contains(@class,'nav-group')]");
  if ((await grp.count()) && !(await grp.first().evaluate((e) => e.open))) {
    await grp.first().locator("summary").click();
  }
  return hidden.click();
}

function measureToolbar(page) {
  return page.evaluate(() => {
    const toolbar = document.querySelector("[data-ledger-toolbar]");
    const fields = [...toolbar.querySelectorAll("input, select")].filter((el) => el.getClientRects().length);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const rows = [...toolbar.querySelectorAll(".ledger-toolbar-row")];
    let visualRows = 0;
    for (const row of rows) {
      const kids = [...row.children].filter((el) => el.getClientRects().length);
      const bands = [];
      for (const el of kids) {
        const top = el.getBoundingClientRect().top;
        if (!bands.some((b) => Math.abs(b - top) < 10)) bands.push(top);
      }
      visualRows += bands.length;
    }
    return {
      visualRows,
      fields: fields.map((el) => {
        const style = getComputedStyle(el);
        ctx.font = style.font;
        const pad = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
        const arrow = el.tagName === "SELECT" ? 28 : 0;
        const available = el.clientWidth - pad - arrow;
        const displayed =
          el.tagName === "SELECT"
            ? el.selectedOptions[0]?.textContent || ""
            : el.value || el.getAttribute("placeholder") || "";
        const longestOption =
          el.tagName === "SELECT"
            ? Math.max(...[...el.options].map((opt) => ctx.measureText(opt.textContent || "").width), 0)
            : 0;
        return {
          name: el.getAttribute("name"),
          displayed,
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
          textWidth: ctx.measureText(displayed).width,
          longestOption,
          available,
        };
      }),
    };
  });
}

const { server, baseUrl } = await startStaticServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/local/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(20000);
  await page.goto(baseUrl);
  await page.getByRole("button", { name: "Sandbox Mode", exact: true }).click();
  await page.locator('form[data-action="new"] input[name="year"]').fill("2020");
  await page.getByRole("button", { name: "Start Sandbox", exact: true }).click();
  await page.locator("header span").first().waitFor();
  await page.evaluate(async () => {
    const { load, save } = await import("/saves.js");
    const s = await load(4);
    s.week = 20;
    s.realEstate = {
      nextId: 2,
      assets: [{ id: 1, name: "Abbey Scoring Stage", type: "recording_studio", ownership: "Owned", status: "Operational", tier: 4 }],
    };
    s.ledger = [
      [0, "Capital", s.cash || 400000, 0],
      [2, "Real estate · Purchase Abbey Scoring Stage", -80, 0],
      [8, "Real estate · Upgrade Abbey Scoring Stage (Tier 4)", -40, 0],
    ];
    await save(4, s);
  });
  await page.reload();
  const header = page.locator("header span").first();
  const loadBtn = page.getByRole("button", { name: "Load", exact: true }).first();
  await header.or(loadBtn).waitFor();
  if (await loadBtn.isVisible()) await loadBtn.click();
  await header.waitFor();
  await openNav(page, "Finances");
  await page.locator('button[data-action="financeOverviewTab"][data-id="ledger"]').click();
  await page.locator("[data-ledger-toolbar]").waitFor();
  await page.locator('select[name="ledgerProject"]').selectOption("Abbey Scoring Stage");
  await page.locator(".ledger-table").waitFor();

  const metrics = await measureToolbar(page);
  assert.equal(metrics.visualRows, 2, "toolbar should stay on two rows at 1280");
  assert.ok(metrics.fields.length >= 6, "toolbar should expose search and selects");
  for (const field of metrics.fields) {
    assert.ok(
      field.scrollWidth <= field.clientWidth + 1,
      field.name + " scrollWidth " + field.scrollWidth + " > clientWidth " + field.clientWidth,
    );
    assert.ok(
      field.textWidth <= field.available + 1,
      field.name + " displayed '" + field.displayed + "' is clipped",
    );
    if (field.name === "ledgerCategory") {
      assert.ok(field.longestOption <= field.available + 1, "Category longest option is clipped");
    }
  }
  const project = metrics.fields.find((field) => field.name === "ledgerProject");
  assert.equal(project.displayed, "Abbey Scoring Stage");
  const category = metrics.fields.find((field) => field.name === "ledgerCategory");
  assert.equal(category.displayed, "All categories");
  const search = metrics.fields.find((field) => field.name === "ledgerQuery");
  assert.equal(search.displayed, "Search");
  console.log("ledger toolbar layout check passed at 1280");
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
