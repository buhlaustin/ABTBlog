/**
 * Capture Talent page screenshots at 1280px.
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
const click = async (name) => {
  const vis = page.getByRole("button", { name, exact: true }).first();
  const b = page.getByRole("button", { name, exact: true, includeHidden: true }).first();
  await b.waitFor({ state: "attached" });
  if (await vis.isVisible()) return vis.click();
  await openNavFor(b);
  return b.click();
};

async function assertNoHorizontalScroll(label) {
  const overflow = await page.evaluate(() => {
    const desk = document.querySelector("main.desk");
    const talent = document.querySelector(".talent-page");
    return {
      doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      desk: desk ? desk.scrollWidth - desk.clientWidth : 0,
      talent: talent ? talent.scrollWidth - talent.clientWidth : 0,
    };
  });
  assert.ok(overflow.doc <= 1, label + " document horizontal scroll " + overflow.doc);
  assert.ok(overflow.desk <= 1, label + " desk horizontal scroll " + overflow.desk);
  assert.ok(overflow.talent <= 1, label + " talent horizontal scroll " + overflow.talent);
}

await page.goto(new URL("/game.html", baseUrl).href);
await click("Sandbox Mode");
await click("Start Sandbox");
await page.waitForSelector("main.desk");
await click("Talent");
await page.waitForSelector("[data-talent-page-tabs]");

await page.locator('button[data-action="talentSort"][data-id="Skill"]').click();
await page.waitForSelector('th[aria-sort="descending"]');
await assertNoHorizontalScroll("roster");
await page.screenshot({ path: outDir + "/talent-roster-sorted.png", fullPage: false });

await page.locator("[name=talentQuery]").fill("Aaron Sorkin");
await page.locator("[name=talentQuery]").dispatchEvent("change");
await page.getByRole("button", { name: "Aaron Sorkin", exact: true }).first().click();
await page.waitForSelector(".talent-profile-only");
const profileText = await page.locator("main.desk").innerText();
assert.match(profileText, /Back to roster/);
assert.doesNotMatch(profileText, /Agency roster/);
assert.doesNotMatch(profileText, /All-Time Producers Leaderboard/);
await assertNoHorizontalScroll("profile");
await page.screenshot({ path: outDir + "/talent-profile-only.png", fullPage: false });

await click("← Back to roster");
await page.waitForSelector("[name=talentQuery]");
assert.equal(await page.locator("[name=talentQuery]").inputValue(), "Aaron Sorkin");

await page.locator("[name=talentQuery]").fill("");
await page.locator("[name=talentQuery]").dispatchEvent("change");
await page.locator('button[data-action="talentPageTab"][data-id="leaderboard"]').click();
await page.waitForSelector(".producer-board");
await assertNoHorizontalScroll("leaderboard");
await page.screenshot({ path: outDir + "/talent-leaderboard.png", fullPage: false });

assert.deepEqual(errors, []);
console.log("Talent page visual checks passed");
await browser.close();
