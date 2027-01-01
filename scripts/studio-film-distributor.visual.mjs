/**
 * Capture distributor-chip screenshots through in-game navigation.
 * Not part of `npm run test:studio-empire`.
 *
 * Usage: node scripts/studio-film-distributor.visual.mjs [baseUrl] [outDir]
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
        overflow: el.scrollWidth > el.clientWidth + 2,
      };
    });
    const row = document.querySelector(".film-pill-row");
    const badges = [...document.querySelectorAll(".film-distributor-badge, .sub-label-badge")].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        text: el.textContent,
        clipped: r.right > window.innerWidth + 1 || r.left < -1,
      };
    });
    return {
      doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      desk: desk ? desk.scrollWidth - desk.clientWidth : 0,
      header: header ? header.scrollWidth - header.clientWidth : 0,
      rowWrap: row ? getComputedStyle(row).flexWrap : "",
      pills,
      badges,
    };
  });
  assert.ok(metrics.doc <= 1, label + " document horizontal scroll " + metrics.doc);
  assert.ok(metrics.desk <= 1, label + " desk horizontal scroll " + metrics.desk);
  if (metrics.header) assert.ok(metrics.header <= 1, label + " header horizontal scroll " + metrics.header);
  assert.equal(metrics.pills.some((p) => p.clipped), false, label + " clipped pills " + JSON.stringify(metrics.pills));
  assert.equal(metrics.badges.some((p) => p.clipped), false, label + " clipped badges " + JSON.stringify(metrics.badges));
  return metrics;
}

async function loadDesk() {
  await page.reload();
  const loadBtn = page.getByRole("button", { name: "Load", exact: true }).first();
  const desk = page.locator("main.desk");
  await desk.or(loadBtn).waitFor();
  if (await loadBtn.isVisible()) await loadBtn.click();
  await desk.waitFor();
}

try {
  await page.goto(baseUrl);
  await page.getByRole("button", { name: "Open studio →" }).click();
  await page.waitForSelector("main.desk");

  const names = await page.evaluate(async () => {
    const { load, save } = await import("./saves.js");
    const { command } = await import("./engine.js");
    const { assignFilmDistribution, listAgreements, initDistribution } = await import("./distribution.js");
    let s = await load(0);
    s.studio = "Quartz Pictures";
    s = command(s, "createSubsidiary", { name: "Quartz Spotlight", kind: "Specialty Label" });
    s = command(s, "createSubsidiary", { name: "Summit Distribution", kind: "Distribution Arm" });
    s = command(s, "distNegotiate", {
      kind: "third-party",
      distributor: "universal-pictures",
      studioShare: 38,
      exhibitorShare: 55,
      distributionFee: 12,
      guaranteedScreens: 3200,
      minRunWeeks: 3,
      bookingNoticeWeeks: 6,
      marketing: "shared",
      marketingShare: 50,
      guaranteedFilms: 2,
      optionFilms: 1,
      domestic: true,
      international: true,
    });
    const partner = listAgreements(s, { status: "Active" }).find((a) => a.kind === "third-party");
    const writer = s.people.find((p) => p.role === "Writer")?.id ?? s.people[0].id;
    const makeFilm = (extra) => {
      const film = {
        id: ++s.seq,
        title: extra.title,
        genre: extra.genre || "Drama",
        secondary: "Thriller",
        rating: "PG-13",
        audience: "Adults",
        kind: "Original",
        runtime: 108,
        premise: extra.premise,
        stage: extra.stage,
        budget: 3500,
        cost: 3800,
        revenue: extra.revenue ?? 0,
        ads: 750,
        weekly: extra.weekly || [],
        history: [],
        contracts: [],
        brands: [],
        deals: [],
        offers: [],
        spots: extra.spots || [],
        writer,
        cast: [],
        crew: [],
        release: extra.release,
        actualRelease: extra.actualRelease,
        critics: extra.critics,
        audienceScore: extra.audienceScore,
        dom: extra.dom || 0,
        int: extra.int || 0,
        left: extra.left,
        duration: extra.duration,
      };
      s.films.push(film);
      return film;
    };
    s.week = Math.max(s.week || 0, 60);
    const selfFilm = makeFilm({
      title: "Harbor Self Run",
      premise: "A night crew keeps the harbor lights on through a storm.",
      stage: "Marketing",
    });
    const partnerFilm = makeFilm({
      title: "Partner Premiere",
      genre: "Thriller",
      premise: "A courier has one night to cross the city.",
      stage: "Marketing",
    });
    const scheduled = makeFilm({
      title: "Night Train",
      genre: "Thriller",
      premise: "A courier has one night to cross the city.",
      stage: "Scheduled",
      release: s.week + 6,
      left: 6,
      duration: 6,
      spots: [{ kind: "Trailer", week: 12 }],
    });
    initDistribution(s);
    assignFilmDistribution(s, selfFilm.id, "self");
    assignFilmDistribution(s, partnerFilm.id, partner.id);
    assignFilmDistribution(s, scheduled.id, "self");
    Object.assign(selfFilm, {
      stage: "In theaters",
      release: s.week,
      actualRelease: s.week,
      weekly: [{ total: 4200, dom: 2400, int: 1800, change: 0 }],
      revenue: 5100,
      critics: 78,
      audienceScore: 81,
      dom: 2400,
      int: 1800,
    });
    Object.assign(partnerFilm, {
      stage: "Library",
      release: 44,
      actualRelease: 44,
      weekly: [{ total: 6100, dom: 3300, int: 2800 }],
      revenue: 4800,
      critics: 84,
      audienceScore: 80,
      dom: 3300,
      int: 2800,
    });
    s.distribution.bookings.push({
      id: s.distribution.nextBookingId++,
      filmId: selfFilm.id,
      agreementId: null,
      entityId: null,
      releaseWeek: 40,
      status: "Completed",
      legacy: true,
    });
    await save(0, s);
    return {
      arm: "Summit Distribution",
      partner: partner.counterparty.name,
      spotlight: "Quartz Spotlight",
    };
  });

  await loadDesk();

  await clickNav("Productions");
  await page.getByRole("button", { name: "Harbor Self Run", exact: true }).first().click();
  await page.waitForSelector(".film-detail-header");
  const selfChip = page.locator(".film-pill-distributor");
  assert.equal(await selfChip.innerText(), names.arm + " (dist.)");
  await layoutCheck("self arm chip 1280");
  await page.screenshot({ path: outDir + "/distributor-self-arm-1280.png", fullPage: false });

  await page.setViewportSize({ width: 390, height: 844 });
  await layoutCheck("self arm chip 390");
  await page.screenshot({ path: outDir + "/distributor-self-arm-390.png", fullPage: false });
  await page.setViewportSize({ width: 1280, height: 800 });

  await clickNav("Film Library");
  await page.getByRole("button", { name: "Partner Premiere", exact: true }).first().click();
  await page.waitForSelector(".film-detail-header");
  assert.equal(await page.locator(".film-pill-distributor").innerText(), names.partner + " (dist.)");
  await layoutCheck("partner chip 1280");
  await page.screenshot({ path: outDir + "/distributor-partner-1280.png", fullPage: false });

  await clickNav("Productions");
  await page.getByRole("button", { name: "Night Train", exact: true }).first().click();
  await page.waitForSelector(".film-label-edit select[name='subsidiaryId']");
  const options = await page.locator(".film-label-edit select[name='subsidiaryId'] option").allTextContents();
  assert.ok(options.includes("Quartz Pictures (Main Studio)"));
  assert.ok(options.includes(names.spotlight));
  assert.equal(options.some((text) => text.includes(names.arm)), false);
  assert.equal(await page.locator(".film-pill-distributor").innerText(), names.arm + " (dist.)");
  await layoutCheck("release label picker");
  await page.locator(".film-label-edit select[name='subsidiaryId']").evaluate((el) => {
    el.size = Math.max(2, el.options.length);
  });
  await page.screenshot({ path: outDir + "/distributor-release-label-picker-1280.png", fullPage: false });

  await clickNav("Release Calendar");
  await page.getByText(names.arm + " (dist.)").first().waitFor();
  await layoutCheck("release calendar");
  await page.screenshot({ path: outDir + "/distributor-release-calendar-1280.png", fullPage: false });

  await clickNav("Box Office");
  await page.getByText(names.arm + " (dist.)").first().waitFor();
  await layoutCheck("box office");
  await page.screenshot({ path: outDir + "/distributor-box-office-1280.png", fullPage: false });

  assert.deepEqual(errors, [], "page errors: " + errors.join("; "));
  console.log(JSON.stringify({ outDir, names, options }, null, 2));
} finally {
  await browser.close();
  if (launched) launched.server.close();
}
