/**
 * Capture subsidiary rename screenshots through in-game navigation.
 * Not part of `npm run test:studio-empire`.
 *
 * Usage: node scripts/studio-subsidiary-rename.visual.mjs [baseUrl] [outDir]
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
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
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
    const clipped = [
      ...document.querySelectorAll(
        ".subsidiary-page h3, .subsidiary-page-meta, .subsidiary-page-title-row, .sub-rename-form, .subsidiary-rename-error, .film-detail-header, .film-pill-label",
      ),
    ]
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

async function openOwnedSubsidiaries() {
  await clickNav("Finances");
  await page.getByRole("button", { name: "IP & Acquisitions", exact: true }).click();
  await page.getByRole("button", { name: /Owned IP & Subsidiaries/ }).click();
}

try {
  await page.goto(baseUrl);
  await page.getByRole("button", { name: "Sandbox Mode", exact: true }).click();
  await page.locator('form[data-action="new"] select[name="scenario"]').selectOption({ label: "Unlimited Hollywood" });
  await page.getByRole("button", { name: "Start Sandbox" }).click();
  await page.waitForSelector("main.desk");

  await openOwnedSubsidiaries();
  const launch = page.locator('form[data-action="createSubsidiary"]');
  await launch.locator('input[name="name"]').fill("Northlight Pictures");
  await launch.locator('select[name="kind"]').selectOption("Imprint");
  await launch.getByRole("button", { name: "Create Subsidiary" }).click();
  await page.getByRole("button", { name: "Northlight Pictures", exact: true }).waitFor();

  await clickNav("Productions");
  await page.getByRole("button", { name: "+ Original project", exact: true }).click();
  const filmForm = page.locator('form[data-action="create"]');
  await filmForm.locator('input[name="title"]').fill("Night Train");
  await filmForm.locator('input[name="premise"]').fill("A courier has one night to cross the city.");
  const filmSub = filmForm.locator('select[name="subsidiaryId"]');
  const filmValue = await filmSub.locator("option", { hasText: "Northlight Pictures" }).getAttribute("value");
  await filmSub.selectOption(filmValue);
  await filmForm.getByRole("button", { name: "Plan film" }).click();
  await page.locator(".film-detail-header, .film-detail").first().waitFor();

  await openOwnedSubsidiaries();
  await page.getByRole("button", { name: "Northlight Pictures", exact: true }).click();
  await page.getByRole("heading", { name: "Northlight Pictures" }).waitFor();
  await page.getByRole("button", { name: "Rename", exact: true }).waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await layoutCheck("detail before rename");
  await page.screenshot({ path: outDir + "/subsidiary_rename_before_1280.png", fullPage: false });

  await page.getByRole("button", { name: "Rename", exact: true }).click();
  await page.locator('.sub-rename-form input[name="name"]').waitFor();
  await layoutCheck("inline edit");
  await page.screenshot({ path: outDir + "/subsidiary_rename_edit_1280.png", fullPage: false });

  await page.locator('.sub-rename-form input[name="name"]').fill("Northlight Group");
  await page.locator('.sub-rename-form button[type="submit"]').click();
  await page.getByRole("heading", { name: "Northlight Group" }).waitFor();
  await page.waitForFunction(() => !document.querySelector("#toast")?.textContent);
  await layoutCheck("detail after rename");
  await page.screenshot({ path: outDir + "/subsidiary_rename_after_1280.png", fullPage: false });

  await page.getByRole("tab", { name: "Films" }).click();
  await page.getByRole("button", { name: "Night Train", exact: true }).click();
  await page.locator(".film-detail-header, .film-detail").first().waitFor();
  const filmBody = await page.locator("main.desk").innerText();
  assert.match(filmBody, /Northlight Group/);
  await page.waitForFunction(() => !document.querySelector("#toast")?.textContent);
  await layoutCheck("project label after rename");
  await page.screenshot({ path: outDir + "/subsidiary_rename_project_label_1280.png", fullPage: false });

  await page.getByRole("button", { name: "← Back to subsidiary" }).click();
  await page.getByRole("heading", { name: "Northlight Group" }).waitFor();
  await page.locator("#toast").waitFor({ state: "hidden" }).catch(() => {});
  await page.getByRole("button", { name: "Rename", exact: true }).click();
  await page.locator('.sub-rename-form input[name="name"]').fill("Northlight Group Extra Long Name For Layout Check 123");
  await layoutCheck("long inline name");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".sub-rename-form").scrollIntoViewIfNeeded();
  await layoutCheck("mobile inline edit");
  await page.screenshot({ path: outDir + "/subsidiary_rename_edit_mobile_390.png", fullPage: false });

  assert.deepEqual(errors, [], "page errors: " + errors.join("; "));
  console.log("saved subsidiary rename screenshots in", outDir);
} finally {
  await browser.close();
  if (launched) launched.server.close();
}
