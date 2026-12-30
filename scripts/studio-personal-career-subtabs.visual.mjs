import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { CAREER_INNER_TABS } from "../work/studio-empire/personal-career-tabs.js";

const outDir = process.env.CAREER_SUBTAB_SHOTS || "/opt/cursor/artifacts";
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/google-chrome",
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("dialog", (d) => d.accept());

const baseUrl = process.argv[2] || "http://127.0.0.1:8765";
await page.goto(new URL("/game.html", baseUrl).href);

const openNavFor = async (btn) => {
  if (!(await btn.count())) return;
  const grp = btn.locator("xpath=ancestor::details[contains(@class,'nav-group')]");
  if ((await grp.count()) && !(await grp.first().evaluate((e) => e.open))) {
    await grp.first().locator("summary").click();
  }
};
const click = async (name) => {
  const vis = page.getByRole("button", { name, exact: true }).first();
  const b = page.getByRole("button", { name, exact: true, includeHidden: true }).first();
  await b.waitFor({ state: "attached" });
  if (await vis.isVisible()) return vis.click();
  await openNavFor(b);
  return b.click();
};

await click("Sandbox Mode");
await click("Start Sandbox");
await page.waitForSelector("main.desk");
const richPath = process.env.CAREER_RICH_SAVE || "/tmp/career-audit/rich-save.json";
if (existsSync(richPath)) {
  const save = JSON.parse(readFileSync(richPath, "utf8"));
  await page.evaluate(async (state) => {
    const saves = await import("/saves.js");
    await saves.save(4, state);
  }, save);
  await page.reload();
  await page.waitForSelector('button[data-action="load"][data-id="4"]');
  await page.locator('button[data-action="load"][data-id="4"]').click();
  await page.waitForSelector("main.desk");
}
await click("Personal Career");
await page.waitForSelector('[data-action="careerSubTab"]');

const report = [];
for (const [top, tabs] of Object.entries(CAREER_INNER_TABS)) {
  await page.locator(`button[data-action="careerSubTab"][data-id="${top}"]`).click();
  for (const [id] of tabs) {
    await page.locator(`button[data-action="careerInnerTab"][data-id="${top}:${id}"]`).click();
    const metrics = await page.evaluate(() => {
      const inner = document.querySelector("[data-career-inner-tabs]");
      const topRow = document.querySelector(".career-top-tabs");
      const innerBtn = inner?.querySelector("button");
      const topBtn = topRow?.querySelector("button");
      return {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        innerClass: inner?.className || "",
        innerFlex: innerBtn ? getComputedStyle(innerBtn).flexGrow : "",
        topFlex: topBtn ? getComputedStyle(topBtn).flexGrow : "",
        selected: document.querySelector(".career-inner-tabs button.selected")?.textContent || "",
      };
    });
    assert.equal(metrics.overflowX, false, top + "/" + id + " has horizontal page scroll");
    assert.match(metrics.innerClass, /finance-overview-tabs/);
    assert.equal(metrics.innerFlex, "1", top + " inner tabs should use the full-width segmented bar");
    const shot = `${outDir}/career-${top}-${id}.png`;
    await page.screenshot({ path: shot, fullPage: false });
    report.push({ top, id, shot, ...metrics });
  }
}

await page.locator('button[data-action="careerSubTab"][data-id="overview"]').click();
await page.locator('button[data-action="careerInnerTab"][data-id="overview:timeline"]').click();
await page.locator('button[data-action="careerSubTab"][data-id="creative"]').click();
await page.locator('button[data-action="careerSubTab"][data-id="overview"]').click();
assert.equal(
  await page.locator('button[data-action="careerInnerTab"][data-id="overview:timeline"].selected').count(),
  1,
  "Overview Timeline stays selected after leaving and returning",
);

await page.locator('button[data-action="careerSubTab"][data-id="filmography"]').click();
await page.screenshot({ path: outDir + "/career-filmography.png", fullPage: false });
const filmClip = await page.evaluate(() => {
  const wrap = document.querySelector(".career-filmography-table .scroll");
  if (!wrap) return { missing: true };
  const last = wrap.querySelector("th:last-child");
  wrap.scrollLeft = wrap.scrollWidth;
  const lastRect = last?.getBoundingClientRect();
  const wrapRect = wrap.getBoundingClientRect();
  return {
    missing: false,
    clientWidth: wrap.clientWidth,
    scrollWidth: wrap.scrollWidth,
    lastHeader: last?.textContent || "",
    lastVisibleAfterScroll: !!(lastRect && lastRect.right <= wrapRect.right + 2 && lastRect.left >= wrapRect.left - 2),
    pageOverflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  };
});
assert.equal(filmClip.missing, false, "filmography table wrapper present");
assert.equal(filmClip.pageOverflowX, false, "filmography should not cause page-level horizontal scroll");
assert.equal(filmClip.lastVisibleAfterScroll, true, "Personal Comp column reachable inside the table scroller");
await page.screenshot({ path: outDir + "/career-filmography-scrolled.png", fullPage: false });

await page.locator('button[data-action="careerSubTab"][data-id="personal-life"]').click();
await page.locator('button[data-action="careerInnerTab"][data-id="personal-life:timeline"]').click();
const lifeClip = await page.evaluate(() => {
  const wrap = document.querySelector(".career-life-timeline-table .scroll");
  if (!wrap) return { missing: true };
  wrap.scrollLeft = wrap.scrollWidth;
  const last = wrap.querySelector("th:last-child");
  const lastRect = last?.getBoundingClientRect();
  const wrapRect = wrap.getBoundingClientRect();
  return {
    missing: false,
    lastHeader: last?.textContent || "",
    lastVisibleAfterScroll: !!(lastRect && lastRect.right <= wrapRect.right + 2),
  };
});
assert.equal(lifeClip.missing, false, "personal life timeline wrapper present");
assert.equal(lifeClip.lastVisibleAfterScroll, true, "Personal Cash After column reachable");

writeFileSync(outDir + "/career-subtabs-visual.json", JSON.stringify({ errors, report, filmClip }, null, 2));
assert.equal(errors.length, 0, errors.join("\n"));
await browser.close();
console.log("visual checks passed", report.length, "sub-tabs");
