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
const page = await browser.newPage({ viewport: { width: 1280, height: 1400 } });
page.setDefaultTimeout(25000);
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
    const clipped = [...document.querySelectorAll(".subsidiary-page h3, .subsidiary-page-meta, .subsidiary-page td, .subsidiary-fold-confirm")]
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

async function openAcquisitions() {
  await clickNav("Finances");
  await page.getByRole("button", { name: "IP & Acquisitions", exact: true }).click();
}

try {
  await page.goto(baseUrl);
  await page.getByRole("button", { name: "Sandbox Mode", exact: true }).click();
  await page.locator('form[data-action="new"] select[name="scenario"]').selectOption({ label: "Unlimited Hollywood" });
  await page.getByRole("button", { name: "Start Sandbox" }).click();
  await page.waitForSelector("main.desk");

  await openAcquisitions();
  await page.getByRole("button", { name: /Rival Studio Acquisitions/ }).click();
  const acquireBtn = page.getByRole("button", { name: "Acquire Studio" }).first();
  await acquireBtn.waitFor();
  const studioName = (await acquireBtn.locator("xpath=ancestor::tr").locator("button.link-btn, button[data-action='openMaDiligence']").first().innerText()).trim();
  await acquireBtn.click();
  await page.getByRole("button", { name: /Owned IP & Subsidiaries/ }).click();
  await page.getByRole("button", { name: studioName, exact: true }).click();
  await page.getByRole("heading", { name: studioName }).waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await layoutCheck("acquired overview");
  await page.screenshot({ path: outDir + "/subsidiary_acquired_overview_1280.png", fullPage: false });

  await page.getByRole("tab", { name: "Films" }).click();
  await page.getByText(/Page 1 of /).first().waitFor();
  await page.locator(".subsidiary-page .subsidiary-table").first().scrollIntoViewIfNeeded();
  await layoutCheck("acquired films");
  await page.screenshot({ path: outDir + "/subsidiary_acquired_films_1280.png", fullPage: false });

  const catalogLink = page.locator('.subsidiary-page button[data-action="openFilmDb"]').first();
  await catalogLink.waitFor();
  const catalogTitle = (await catalogLink.innerText()).trim();
  await catalogLink.click();
  await page.getByRole("button", { name: "← Back", exact: true }).waitFor();
  const filmBody = await page.locator("main.desk").innerText();
  assert.match(filmBody, new RegExp(catalogTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(filmBody, /Film record not found/);
  await page.getByRole("button", { name: "← Back", exact: true }).click();
  await page.getByRole("heading", { name: studioName }).waitFor();
  await page.getByRole("tab", { name: "Films", selected: true }).waitFor();

  await page.getByRole("tab", { name: "IP & Franchises" }).click();
  await layoutCheck("acquired ip");
  await page.screenshot({ path: outDir + "/subsidiary_acquired_ip_1280.png", fullPage: false });

  await page.getByRole("tab", { name: "Financials" }).click();
  await page.getByText("Purchase price").waitFor();
  await layoutCheck("acquired financials");
  await page.screenshot({ path: outDir + "/subsidiary_acquired_financials_1280.png", fullPage: false });

  await page.getByRole("button", { name: "← Back to Owned IP & Subsidiaries" }).click();
  const launch = page.locator('form[data-action="createSubsidiary"]');
  await launch.locator('input[name="name"]').fill("Northlight Television");
  await launch.locator('select[name="kind"]').selectOption("Television Studio");
  await launch.getByRole("button", { name: "Create Subsidiary" }).click();
  await page.getByRole("button", { name: "Northlight Television", exact: true }).waitFor();

  await clickNav("Television");
  await page.getByRole("tab", { name: "Greenlight", exact: true }).waitFor();
  await page.getByRole("tab", { name: "Greenlight", exact: true }).click();
  const tvForm = page.locator('form[data-action="createTvSeries"]');
  await tvForm.locator('input[name="title"]').fill("Harbor Lights");
  const tvSub = tvForm.locator('select[name="subsidiaryId"]');
  if (await tvSub.count()) {
    const tvValue = await tvSub.locator("option", { hasText: "Northlight Television" }).getAttribute("value");
    await tvSub.selectOption(tvValue);
  }
  await tvForm.getByRole("button", { name: "Greenlight TV Series" }).click();
  await page.getByText("Harbor Lights").first().waitFor();

  await openAcquisitions();
  await page.getByRole("button", { name: /Owned IP & Subsidiaries/ }).click();
  await page.getByRole("button", { name: "Northlight Television", exact: true }).click();
  await page.getByRole("heading", { name: "Northlight Television" }).waitFor();
  await page.getByText("Harbor Lights").first().waitFor();
  await layoutCheck("tv overview");
  await page.screenshot({ path: outDir + "/subsidiary_tv_overview_1280.png", fullPage: false });
  await page.getByRole("tab", { name: "TV" }).click();
  await page.getByRole("button", { name: "Harbor Lights", exact: true }).waitFor();
  await layoutCheck("tv tab");
  await page.screenshot({ path: outDir + "/subsidiary_tv_tab_1280.png", fullPage: false });

  await page.getByRole("button", { name: "← Back to Owned IP & Subsidiaries" }).click();
  await launch.locator('input[name="name"]').fill("Northlight Pictures");
  await launch.locator('select[name="kind"]').selectOption("Imprint");
  await launch.getByRole("button", { name: "Create Subsidiary" }).click();
  await page.getByRole("button", { name: "Northlight Pictures", exact: true }).waitFor();

  await clickNav("Productions");
  await page.getByRole("button", { name: "+ Original project", exact: true }).waitFor();
  await page.getByRole("button", { name: "+ Original project", exact: true }).click();
  const filmForm = page.locator('form[data-action="create"]');
  await filmForm.locator('input[name="title"]').fill("Night Train");
  await filmForm.locator('input[name="premise"]').fill("A courier has one night to cross the city.");
  const filmSub = filmForm.locator('select[name="subsidiaryId"]');
  if (await filmSub.count()) {
    const filmValue = await filmSub.locator("option", { hasText: "Northlight Pictures" }).getAttribute("value");
    await filmSub.selectOption(filmValue);
  }
  await filmForm.getByRole("button", { name: "Plan film" }).click();
  await page.locator(".film-detail-header, .film-detail").first().waitFor();

  await openAcquisitions();
  await page.getByRole("button", { name: /Owned IP & Subsidiaries/ }).click();
  await page.getByRole("button", { name: "Northlight Pictures", exact: true }).click();
  await page.getByRole("tab", { name: "Films" }).click();
  await page.getByRole("button", { name: "Night Train", exact: true }).click();
  await page.getByRole("button", { name: "← Back to subsidiary" }).waitFor();
  await layoutCheck("film back");
  await page.screenshot({ path: outDir + "/subsidiary_film_back_1280.png", fullPage: false });
  await page.getByRole("button", { name: "← Back to subsidiary" }).click();
  await page.getByRole("heading", { name: "Northlight Pictures" }).waitFor();

  await page.getByRole("button", { name: "← Back to Owned IP & Subsidiaries" }).click();
  await page.getByRole("button", { name: studioName, exact: true }).click();
  await page.getByRole("tab", { name: "Films" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".subsidiary-page .subsidiary-table").first().scrollIntoViewIfNeeded();
  await layoutCheck("mobile films");
  await page.screenshot({ path: outDir + "/subsidiary_films_mobile_390.png", fullPage: false });

  assert.deepEqual(errors, [], "page errors: " + errors.join("; "));
  console.log("saved subsidiary page screenshots in", outDir);
} finally {
  await browser.close();
  if (launched) launched.server.close();
}
