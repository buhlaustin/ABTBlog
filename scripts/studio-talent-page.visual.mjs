/**
 * Capture Talent page screenshots at 1280px via the Studio > Talent sidebar path.
 * Usage: node scripts/studio-talent-page.visual.mjs [baseUrl] [outDir]
 */
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";

const baseUrl = process.argv[2] || "http://127.0.0.1:8765";
const outDir = process.argv[3] || "/opt/cursor/artifacts";
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/local/bin/google-chrome",
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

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

async function layoutMetrics() {
  return page.evaluate(() => {
    const desk = document.querySelector("main.desk");
    const talent = document.querySelector(".talent-page");
    const rosterWrap = document.querySelector(".talent-roster-table");
    const boardWrap = document.querySelector(".producer-board .scroll");
    const nameCells = [...document.querySelectorAll(".talent-roster-table tbody td:first-child")].map((td) => {
      const btn = td.querySelector("button") || td;
      return {
        name: td.innerText,
        height: btn.getBoundingClientRect().height,
        width: td.getBoundingClientRect().width,
        whiteSpace: getComputedStyle(td).whiteSpace,
        overflow: td.scrollWidth > td.clientWidth + 1,
      };
    });
    const genreHead = document.querySelector(".talent-genre-head");
    return {
      doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      desk: desk ? desk.scrollWidth - desk.clientWidth : 0,
      talent: talent ? talent.scrollWidth - talent.clientWidth : 0,
      rosterWrap: rosterWrap
        ? { scrollWidth: rosterWrap.scrollWidth, clientWidth: rosterWrap.clientWidth }
        : null,
      boardWrap: boardWrap
        ? { scrollWidth: boardWrap.scrollWidth, clientWidth: boardWrap.clientWidth }
        : null,
      nameCells,
      genreHeadHeight: genreHead ? genreHead.getBoundingClientRect().height : null,
      genreHeadText: genreHead ? genreHead.innerText : null,
    };
  });
}

async function assertNoHorizontalScroll(label) {
  const overflow = await layoutMetrics();
  assert.ok(overflow.doc <= 1, label + " document horizontal scroll " + overflow.doc);
  assert.ok(overflow.desk <= 1, label + " desk horizontal scroll " + overflow.desk);
  assert.ok(overflow.talent <= 1, label + " talent horizontal scroll " + overflow.talent);
  if (overflow.rosterWrap) {
    assert.equal(
      overflow.rosterWrap.scrollWidth,
      overflow.rosterWrap.clientWidth,
      label + " roster wrapper overflow " + JSON.stringify(overflow.rosterWrap),
    );
  }
  if (overflow.boardWrap) {
    assert.equal(
      overflow.boardWrap.scrollWidth,
      overflow.boardWrap.clientWidth,
      label + " leaderboard wrapper overflow " + JSON.stringify(overflow.boardWrap),
    );
  }
  return overflow;
}

await page.goto(new URL("/game.html", baseUrl).href);
await clickNav("Sandbox Mode");
await clickNav("Start Sandbox");
await page.waitForSelector("main.desk");
await clickNav("Talent");
await page.waitForSelector("[data-talent-page-tabs]");

await page.locator('button[data-action="talentSort"][data-id="Skill"]').click();
await page.waitForSelector('th[aria-sort="descending"]');
const rosterLayout = await assertNoHorizontalScroll("roster");
for (const cell of rosterLayout.nameCells) {
  assert.ok(cell.height < 28, "name wrapped: " + cell.name + " height " + cell.height);
  assert.equal(cell.whiteSpace, "nowrap", "name nowrap missing for " + cell.name);
  assert.equal(cell.overflow, false, "name clipped: " + cell.name);
}
assert.ok(rosterLayout.genreHeadHeight < 36, "Primary / secondary header wrapped: " + rosterLayout.genreHeadHeight);
await page.screenshot({ path: outDir + "/talent-roster-sorted.png", fullPage: false });

await page.locator('button[data-action="talentPageTab"][data-id="leaderboard"]').click();
await page.waitForSelector(".producer-board");
const boardLayout = await assertNoHorizontalScroll("leaderboard");
assert.ok(boardLayout.boardWrap, "leaderboard wrapper missing");
await page.screenshot({ path: outDir + "/talent-leaderboard.png", fullPage: false });

await page.locator('button[data-action="talentPageTab"][data-id="roster"]').click();
await page.waitForSelector("[name=talentQuery]");
await page.locator("[name=talentRole]").selectOption("Actor");
await page.locator("[name=talentGenre]").selectOption("Drama");
await page.locator("[name=talentStatus]").selectOption("Available");
await page.locator('button[data-action="talentSort"][data-id="Popularity"]').click();
await page.waitForSelector('th[aria-sort="descending"] button[data-id="Popularity"]');
await page.locator(".talent-pager").first().getByRole("button", { name: "Next", exact: true }).click();
await page.locator(".talent-pager").first().getByRole("button", { name: "Next", exact: true }).click();
await page.getByText(/Page 3 of /).first().waitFor();
await page.evaluate(() => window.scrollTo(0, 420));
const before = await page.evaluate(() => ({
  query: document.querySelector("[name=talentQuery]")?.value,
  role: document.querySelector("[name=talentRole]")?.value,
  genre: document.querySelector("[name=talentGenre]")?.value,
  status: document.querySelector("[name=talentStatus]")?.value,
  sort: document.querySelector('th[aria-sort="descending"] button')?.dataset.id,
  page: document.querySelector(".talent-page-label")?.textContent,
  scrollY: window.scrollY,
}));
assert.equal(before.role, "Actor");
assert.equal(before.genre, "Drama");
assert.equal(before.status, "Available");
assert.equal(before.sort, "Popularity");
assert.match(before.page, /Page 3 of /);
assert.ok(before.scrollY >= 300, "expected to scroll down before opening a profile, got " + before.scrollY);

const openedName = await page.locator(".talent-roster-table tbody td:first-child button").first().innerText();
await page.locator(".talent-roster-table tbody td:first-child button").first().click();
await page.waitForSelector(".talent-profile-only");
assert.match(await page.locator("main.desk").innerText(), /Back to roster/);
assert.doesNotMatch(await page.locator("main.desk").innerText(), /Agency roster/);

await clickNav("← Back to roster");
await page.waitForSelector("[name=talentQuery]");
const after = await page.evaluate(() => ({
  query: document.querySelector("[name=talentQuery]")?.value,
  role: document.querySelector("[name=talentRole]")?.value,
  genre: document.querySelector("[name=talentGenre]")?.value,
  status: document.querySelector("[name=talentStatus]")?.value,
  sort: document.querySelector('th[aria-sort="descending"] button')?.dataset.id,
  page: document.querySelector(".talent-page-label")?.textContent,
  scrollY: window.scrollY,
}));
assert.equal(after.query, before.query);
assert.equal(after.role, "Actor");
assert.equal(after.genre, "Drama");
assert.equal(after.status, "Available");
assert.equal(after.sort, "Popularity");
assert.match(after.page, /Page 3 of /);
assert.ok(Math.abs(after.scrollY - before.scrollY) <= 2, "scroll not restored: " + before.scrollY + " -> " + after.scrollY);
await assertNoHorizontalScroll("roster-after-back");
await page.screenshot({ path: outDir + "/talent-roster-after-back.png", fullPage: true });

assert.deepEqual(errors, []);
console.log("Talent page visual checks passed, opened " + openedName);
await browser.close();
