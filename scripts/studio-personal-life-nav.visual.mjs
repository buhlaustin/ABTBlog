/**
 * Browser check: Founder → Personal Career → Personal Life inner tabs
 * via the real sidebar, on a fresh Career game and a Sandbox game.
 * Not part of `npm run test:studio-empire` — CI does not install Playwright.
 *
 * Usage:
 *   node scripts/studio-personal-life-nav.visual.mjs [baseUrl] [outDir]
 *
 * Optional: CHROMIUM_PATH=/path/to/chrome
 */
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CAREER_INNER_TABS } from "../work/studio-empire/personal-career-tabs.js";

const root = fileURLToPath(new URL("../work/studio-empire/", import.meta.url));
const outDir = process.argv[3] || process.env.PERSONAL_LIFE_SHOTS || "/opt/cursor/artifacts";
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

async function inspectLife(page) {
  return page.evaluate(() => {
    const inner = document.querySelector('[data-career-inner-tabs="personal-life"]');
    const buttons = inner ? [...inner.querySelectorAll("button")] : [];
    const clipped = buttons.some((btn) => {
      const r = btn.getBoundingClientRect();
      return r.width < 8 || r.height < 8 || r.right > window.innerWidth + 1 || r.left < -1;
    });
    return {
      hasBar: !!inner,
      innerClass: inner?.className || "",
      labels: buttons.map((b) => b.textContent),
      selected: inner?.querySelector("button.selected")?.textContent || "",
      stacked: document.body.innerText.includes("Personal Life Activities"),
      overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      clipped,
      college: !!document.querySelector('[data-personal-life-item="college-tuition"]'),
      timeline: !!document.querySelector(".career-life-timeline-table, main.desk") && document.body.innerText.includes("Personal Life Timeline"),
    };
  });
}

async function runMode(mode) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => d.accept());
  await page.goto(baseUrl);
  if (mode === "sandbox") {
    await openNav(page, "Sandbox Mode");
    await page.getByRole("button", { name: "Start Sandbox", exact: true }).click();
  } else {
    await page.getByRole("button", { name: "Open studio →" }).click();
  }
  await page.waitForSelector("main.desk");
  await openNav(page, "Personal Career");
  await page.waitForSelector('[data-action="careerSubTab"]');
  await page.locator('button[data-action="careerSubTab"][data-id="personal-life"]').click();

  const first = await inspectLife(page);
  assert.equal(first.hasBar, true, mode + " Personal Life is missing the inner tab bar");
  assert.match(first.innerClass, /finance-overview-tabs/);
  assert.equal(first.stacked, false, mode + " Personal Life still shows the stacked layout");
  assert.equal(first.overflowX, false, mode + " Personal Life has horizontal page scroll");
  assert.equal(first.clipped, false, mode + " Personal Life inner tabs are clipped");
  assert.deepEqual(
    first.labels,
    CAREER_INNER_TABS["personal-life"].map(([, label]) => label),
  );

  if (mode === "career") {
    await page.screenshot({ path: join(outDir, "personal-life-snapshot.png"), fullPage: false });
  }

  for (const [id, label] of CAREER_INNER_TABS["personal-life"]) {
    await page.locator(`button[data-action="careerInnerTab"][data-id="personal-life:${id}"]`).click();
    const info = await inspectLife(page);
    assert.equal(info.hasBar, true, mode + " lost the inner tab bar on " + id);
    assert.equal(info.selected, label, mode + " did not select " + label);
    assert.equal(info.stacked, false, mode + " stacked layout returned on " + id);
    assert.equal(info.clipped, false, mode + " inner tabs clipped on " + id);
    if (id === "education") assert.equal(info.college, true, mode + " Education tab missing enroll card");
    if (mode === "career" && id === "education") {
      await page.screenshot({ path: join(outDir, "personal-life-education.png"), fullPage: false });
    }
    if (mode === "career" && id === "timeline") {
      await page.screenshot({ path: join(outDir, "personal-life-timeline.png"), fullPage: false });
    }
  }

  await page.locator('button[data-action="careerInnerTab"][data-id="personal-life:education"]').click();
  await page.locator("#pl-institution").fill("Maryville College");
  await page.locator("#pl-major").fill("Marketing");
  const typed = await inspectLife(page);
  assert.equal(typed.hasBar, true, mode + " Education typing dropped the inner tab bar");
  assert.equal(typed.selected, "Education");
  assert.equal(await page.locator("#pl-institution").inputValue(), "Maryville College");

  const enroll = page.locator('[data-personal-life-item="college-tuition"] button');
  if (await enroll.count()) {
    if (!(await enroll.isDisabled())) {
      await enroll.click();
      await page.waitForSelector('[data-personal-life-item="college-graduate"]');
      const enrolled = await inspectLife(page);
      assert.equal(enrolled.hasBar, true, mode + " enroll re-render dropped the inner tab bar");
      assert.equal(enrolled.selected, "Education");
      assert.equal(enrolled.stacked, false);
    }
  }

  assert.equal(errors.length, 0, mode + " page errors: " + errors.join("; "));
  await page.close();
}

await runMode("career");
await runMode("sandbox");
await browser.close();
if (launched) launched.server.close();
console.log("personal life sidebar visual checks passed");
