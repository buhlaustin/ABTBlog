/**
 * Capture film release-label screenshots at 1280px through in-game navigation.
 * Not part of `npm run test:studio-empire` — CI does not install Playwright.
 *
 * Usage: node scripts/studio-film-release-label.visual.mjs [baseUrl] [outDir]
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

async function layoutCheck(label) {
  const metrics = await page.evaluate(() => {
    const desk = document.querySelector("main.desk");
    const header = document.querySelector(".film-detail-header");
    const pills = [...document.querySelectorAll(".film-pill")].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        text: el.textContent,
        clipped: r.right > window.innerWidth + 1 || r.left < -1 || r.width < 8,
      };
    });
    const controls = [...document.querySelectorAll(".film-label-edit, .film-label-claim, .film-label-claim select, .film-label-edit select")].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        cls: el.className,
        overflow: el.scrollWidth > el.clientWidth + 1,
        clipped: r.right > window.innerWidth + 1 || r.left < -1,
      };
    });
    const control = document.querySelector(".film-label-edit, .film-label-claim");
    const kpis = document.querySelector(".film-kpi-grid");
    const headerBox = header?.getBoundingClientRect();
    const controlBox = control?.getBoundingClientRect();
    const kpiBox = kpis?.getBoundingClientRect();
    return {
      doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      desk: desk ? desk.scrollWidth - desk.clientWidth : 0,
      header: header ? header.scrollWidth - header.clientWidth : 0,
      pills,
      controls,
      gapAbove: controlBox && headerBox ? controlBox.top - headerBox.bottom : null,
      gapBelow: controlBox && kpiBox ? kpiBox.top - controlBox.bottom : null,
    };
  });
  assert.ok(metrics.doc <= 1, label + " document horizontal scroll " + metrics.doc);
  assert.ok(metrics.desk <= 1, label + " desk horizontal scroll " + metrics.desk);
  assert.ok(metrics.header <= 1, label + " header horizontal scroll " + metrics.header);
  assert.equal(metrics.pills.some((p) => p.clipped), false, label + " clipped pills " + JSON.stringify(metrics.pills));
  assert.equal(
    metrics.controls.some((c) => c.overflow || c.clipped),
    false,
    label + " label controls overflow " + JSON.stringify(metrics.controls),
  );
  assert.ok(metrics.gapBelow >= 10, label + " missing gap below label controls " + metrics.gapBelow);
  assert.ok(
    Math.abs((metrics.gapBelow ?? 0) - (metrics.gapAbove ?? 0)) <= 8,
    label + " label control gaps are uneven " + JSON.stringify({ above: metrics.gapAbove, below: metrics.gapBelow }),
  );
  return metrics;
}

try {
  await page.goto(baseUrl);
  await page.getByRole("button", { name: "Open studio →" }).click();
  await page.waitForSelector("main.desk");

  await page.evaluate(async () => {
    const { load, save } = await import("./saves.js");
    const { command } = await import("./engine.js");
    let s = await load(0);
    s.studio = "Unknown Studios";
    s = command(s, "createSubsidiary", { name: "Unknown Spotlight", kind: "Specialty Label" });
    const released = {
      id: ++s.seq,
      title: "Area 51!",
      genre: "Comedy",
      secondary: "Drama",
      rating: "PG-13",
      audience: "Teens",
      kind: "Original",
      runtime: 97,
      premise: "In the year 2020, a bunch of idiots launch a social campaign to storm Area 51!",
      stage: "Library",
      budget: 1500,
      cost: 25890,
      revenue: 580200,
      ads: 500,
      weekly: [{ total: 68720 }],
      history: [],
      contracts: [],
      brands: [],
      deals: [],
      offers: [],
      spots: [],
      writer: s.people.find((p) => p.role === "Writer")?.id ?? s.people[0].id,
      cast: [],
      crew: [],
      release: 48,
      actualRelease: 48,
      critics: 88,
      audienceScore: 86,
      dom: 249500,
      int: 294470,
    };
    const scheduled = {
      id: ++s.seq,
      title: "Night Train",
      genre: "Thriller",
      rating: "PG-13",
      audience: "Adults",
      kind: "Original",
      runtime: 108,
      premise: "A courier has one night to cross the city.",
      stage: "Scheduled",
      budget: 3500,
      cost: 3600,
      revenue: 0,
      ads: 750,
      weekly: [],
      history: [],
      contracts: [],
      brands: [],
      deals: [],
      offers: [],
      spots: [{ kind: "Trailer", week: 12 }],
      writer: released.writer,
      cast: [],
      crew: [],
      release: (s.week || 0) + 6,
      left: 6,
      duration: 6,
    };
    s.week = Math.max(s.week || 0, 60);
    scheduled.release = s.week + 6;
    scheduled.left = 6;
    s.films.push(released, scheduled);
    s = command(s, "renameStudio", { newName: "Unknown Entertainment Group" });
    await save(0, s);
  });

  await page.reload();
  const loadBtn = page.getByRole("button", { name: "Load", exact: true }).first();
  const desk = page.locator("main.desk");
  await desk.or(loadBtn).waitFor();
  if (await loadBtn.isVisible()) await loadBtn.click();
  await desk.waitFor();

  await clickNav("Film Library");
  await page.getByRole("button", { name: "Area 51!", exact: true }).first().click();
  await page.waitForSelector(".film-detail-header");
  await page.getByRole("button", { name: "Claim Release", exact: true }).waitFor();
  const chip = page.locator(".film-pill-label");
  assert.equal(await chip.innerText(), "Unknown Studios");
  await layoutCheck("claim chip");
  await page.screenshot({ path: outDir + "/film-label-claim-chip-1280.png", fullPage: false });

  await page.getByRole("button", { name: "Claim Release", exact: true }).click();
  await page.locator(".film-label-claim.is-open select[name='subsidiaryId']").waitFor();
  const options = await page.locator(".film-label-claim.is-open select[name='subsidiaryId'] option").allTextContents();
  assert.deepEqual(options, ["Unknown Entertainment Group (Main Studio)", "Unknown Spotlight"]);
  await layoutCheck("claim picker");
  await page.screenshot({ path: outDir + "/film-label-claim-picker-1280.png", fullPage: false });

  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Claim Release", exact: true }).waitFor();

  await clickNav("Productions");
  await page.getByRole("button", { name: "Night Train", exact: true }).first().click();
  await page.waitForSelector(".film-label-edit select[name='subsidiaryId']");
  assert.equal(await page.locator(".film-pill-label").innerText(), "Unknown Entertainment Group");
  await layoutCheck("scheduled editor");
  await page.screenshot({ path: outDir + "/film-label-scheduled-editor-1280.png", fullPage: false });

  await page.evaluate(async () => {
    const { load, save } = await import("./saves.js");
    const { command } = await import("./engine.js");
    let s = await load(0);
    s.corporate.subsidiaries = [];
    await save(0, s);
  });
  await page.reload();
  const loadAgain = page.getByRole("button", { name: "Load", exact: true }).first();
  await desk.or(loadAgain).waitFor();
  if (await loadAgain.isVisible()) await loadAgain.click();
  await desk.waitFor();
  await clickNav("Film Library");
  await page.getByRole("button", { name: "Area 51!", exact: true }).first().click();
  await page.locator('form[data-action="claimFilmRelease"] button').click();
  await page.locator(".film-pill-label", { hasText: "Unknown Entertainment Group" }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Claim Release", exact: true }).count(), 0);

  assert.deepEqual(errors, [], "page errors: " + errors.join("; "));
  console.log("saved film label screenshots in", outDir);
} finally {
  await browser.close();
  if (launched) launched.server.close();
}
