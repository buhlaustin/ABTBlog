/**
 * Capture subsidiary detail-page screenshots at 1280px through in-game navigation.
 * Not part of `npm run test:studio-empire` — CI does not install Playwright.
 *
 * Usage: node scripts/studio-subsidiary-page.visual.mjs [baseUrl] [outDir]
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
const page = await browser.newPage({ viewport: { width: 1280, height: 1100 } });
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

async function layoutCheck(label) {
  const metrics = await page.evaluate(() => {
    const desk = document.querySelector("main.desk");
    const clipped = [...document.querySelectorAll(".subsidiary-page h3, .subsidiary-page-meta, .owned-ip-table td, .subsidiary-fold-confirm")]
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          text: (el.textContent || "").slice(0, 80),
          clipped: r.right > window.innerWidth + 1 || r.left < -1,
        };
      })
      .filter((x) => x.clipped);
    return {
      doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      desk: desk ? desk.scrollWidth - desk.clientWidth : 0,
      clipped,
    };
  });
  assert.ok(metrics.doc <= 1, label + " document horizontal scroll " + metrics.doc);
  assert.ok(metrics.desk <= 1, label + " desk horizontal scroll " + metrics.desk);
  assert.equal(metrics.clipped.length, 0, label + " clipped content " + JSON.stringify(metrics.clipped));
  return metrics;
}

try {
  await page.goto(baseUrl);
  await page.getByRole("button", { name: "Open studio →" }).click();
  await page.waitForSelector("main.desk");

  await clickNav("Finances");
  await page.getByRole("button", { name: "IP & Acquisitions", exact: true }).click();
  await page.getByRole("button", { name: /Owned IP & Subsidiaries/ }).click();

  const launch = page.locator('form[data-action="createSubsidiary"]');
  await launch.locator('input[name="name"]').fill("Northlight Pictures");
  await launch.locator('select[name="kind"]').selectOption("Imprint");
  await launch.getByRole("button", { name: "Create Subsidiary" }).click();
  await page.getByRole("button", { name: "Northlight Pictures", exact: true }).waitFor();

  await launch.locator('input[name="name"]').fill("Lot Co");
  await launch.locator('select[name="kind"]').selectOption("Studio Facilities & Lots Division");
  await launch.getByRole("button", { name: "Create Subsidiary" }).click();
  await page.getByRole("button", { name: "Lot Co", exact: true }).waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));

  await layoutCheck("owned list");
  await page.screenshot({ path: outDir + "/subsidiary_owned_list_1280.png", fullPage: false });

  await page.getByRole("button", { name: "Northlight Pictures", exact: true }).click();
  await page.getByRole("button", { name: "← Back to Owned IP & Subsidiaries" }).waitFor();
  await page.getByRole("heading", { name: "Northlight Pictures" }).waitFor();
  assert.equal(await page.locator('button[data-action="acquisitionsTab"][data-id="owned"]').count(), 0);
  await layoutCheck("label page");
  await page.screenshot({ path: outDir + "/subsidiary_label_page_1280.png", fullPage: false });

  await page.getByRole("button", { name: "← Back to Owned IP & Subsidiaries" }).click();
  await page.getByRole("button", { name: "Lot Co", exact: true }).click();
  await page.getByRole("heading", { name: "Lot Co" }).waitFor();
  await page.getByRole("tab", { name: "Operations" }).click();
  await page.getByText("Upkeep 15% lower").waitFor();
  await layoutCheck("division page");
  await page.screenshot({ path: outDir + "/subsidiary_division_page_1280.png", fullPage: false });

  await page.getByRole("button", { name: "Fold subsidiary" }).click();
  await page.getByRole("heading", { name: "Fold Lot Co?" }).waitFor();
  await page.locator(".subsidiary-fold-confirm").scrollIntoViewIfNeeded();
  await layoutCheck("fold confirmation");
  await page.screenshot({ path: outDir + "/subsidiary_fold_confirm_1280.png", fullPage: false });

  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Fold subsidiary" }).waitFor();
  await page.getByRole("button", { name: "← Back to Owned IP & Subsidiaries" }).click();
  await page.getByRole("button", { name: /Owned IP & Subsidiaries/ }).waitFor();

  assert.deepEqual(errors, [], "page errors: " + errors.join("; "));
  console.log("saved subsidiary page screenshots in", outDir);
} finally {
  await browser.close();
  if (launched) launched.server.close();
}
