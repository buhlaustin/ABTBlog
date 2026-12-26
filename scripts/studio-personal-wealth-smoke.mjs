import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/google-chrome",
});

async function waitForSandboxSave(page) {
  for (let i = 0; i < 40; i++) {
    const ok = await page.evaluate(async () => {
      const saves = await import("/play/studio-empire/saves.js");
      return !!(await saves.load(4));
    });
    if (ok) return;
    await page.waitForTimeout(100);
  }
  throw new Error("Sandbox autosave missing");
}

async function setPersonalCash(page, amount) {
  await waitForSandboxSave(page);
  // Reload first so an in-memory autosave cannot overwrite the funded save.
  await page.reload();
  await waitForSandboxSave(page);
  await page.evaluate(async (cash) => {
    const saves = await import("/play/studio-empire/saves.js");
    const state = await saves.load(4);
    state.career = state.career || {};
    state.career.personalWealth = cash;
    await saves.save(4, state);
  }, amount);
  await page.locator('button[data-action="load"][data-id="4"]').click();
}

async function runViewport(viewport, label) {
  const p = await browser.newPage({ viewport });
  p.setDefaultTimeout(20000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.on("dialog", (d) => d.accept());

  const baseUrl = process.argv[2] || "http://localhost:3000";
  await p.goto(new URL("/play/studio-empire/game.html", baseUrl).href);

  const openNavFor = async (btn) => {
    if (!(await btn.count())) return;
    const grp = btn.locator("xpath=ancestor::details[contains(@class,'nav-group')]");
    if ((await grp.count()) && !(await grp.first().evaluate((e) => e.open))) {
      await grp.first().locator("summary").click();
    }
  };
  const click = async (name) => {
    const vis = p.getByRole("button", { name, exact: true }).first();
    const b = p.getByRole("button", { name, exact: true, includeHidden: true }).first();
    await b.waitFor({ state: "attached" });
    if (await vis.isVisible()) return vis.click();
    await openNavFor(b);
    return b.click();
  };

  await click("Sandbox Mode");
  await p.locator('select[name="scenario"]').selectOption({ label: "Instant Producer" });
  await click("Start Sandbox");
  await setPersonalCash(p, 20);

  await click("Personal Career");
  await p.locator('button[data-action="careerSubTab"][data-id="lifestyle"]').click();

  let body = await p.locator("main.desk").innerText();
  assert.match(body, /Personal Lifestyle/i, label + " lifestyle heading");
  assert.match(body, /Shared House \/ Roommates/, label + " early housing");
  assert.match(body, /Home \/ Dorm/, label + " original housing");
  assert.match(body, /Apartment/, label + " apartment tier");
  assert.match(body, /Sovereign Private Compound/, label + " top housing");
  const options = await p.locator("[data-personal-lifestyle-select] option").count();
  assert.ok(options >= 14 && options <= 18, label + " housing option count " + options);

  await p.locator("[data-personal-lifestyle-select]").selectOption("eastside-bungalow");
  await p.locator('form[data-action="setPersonalLifestyle"] button').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Silver Lake \/ Eastside Bungalow/, label + " changed lifestyle");
  assert.match(body, /CURRENT/i, label + " current badge");

  assert.match(body, /Personal Wealth Spending/, label + " catalog heading");
  assert.equal(await p.locator("[data-personal-wealth-filters]").count(), 1, label + " filters");
  const allCards = await p.locator("[data-personal-item]").count();
  assert.ok(allCards >= 30, label + " expanded catalog " + allCards);

  await p.locator('[data-pw-price="starter"]').click();
  const starterVisible = await p.locator("[data-personal-item]:not([hidden])").count();
  assert.ok(starterVisible > 0 && starterVisible < allCards, label + " starter filter");
  assert.equal(await p.locator('[data-personal-item="used-daily-driver"]:not([hidden])').count(), 1);
  assert.equal(await p.locator('[data-personal-item="classic-sports-car"]:not([hidden])').count(), 0);

  await p.locator('[data-pw-price="mogul"]').click();
  assert.equal(await p.locator('[data-personal-item="sports-team-control"]:not([hidden])').count(), 1);
  assert.equal(await p.locator('[data-personal-item="used-daily-driver"]:not([hidden])').count(), 0);

  await p.locator('[data-pw-price="all"]').click();
  await p.locator('[data-pw-cat="vehicles"]').click();
  assert.equal(await p.locator('[data-personal-item="used-daily-driver"]:not([hidden])').count(), 1);
  assert.equal(await p.locator('[data-personal-item="lakefront-cabin"]:not([hidden])').count(), 0);

  await p.locator('[data-pw-cat="all"]').click();
  await p.locator('input[data-pw-search]').fill("daily driver");
  assert.equal(await p.locator('[data-personal-item="used-daily-driver"]:not([hidden])').count(), 1);
  assert.equal(await p.locator('[data-personal-item="private-jet"]:not([hidden])').count(), 0);
  await p.locator('input[data-pw-search]').fill("");

  await p.locator("[data-pw-affordable-toggle]").click();
  assert.equal(
    await p.locator('[data-personal-item="used-daily-driver"]').evaluate((el) => el.hidden),
    false,
    label + " affordable cheap item stays visible",
  );
  assert.equal(
    await p.locator('[data-personal-item="sports-team-control"]').evaluate((el) => el.hidden),
    true,
    label + " unaffordable mogul item hides",
  );
  await p.locator("[data-pw-affordable-toggle]").click();

  const buyCheap = p.locator('[data-personal-item="used-daily-driver"] button[data-action="buyPersonalAsset"]');
  await buyCheap.scrollIntoViewIfNeeded();
  await buyCheap.click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Reliable Daily Driver/, label + " bought cheap item");
  assert.match(body, /Owned Personal Assets \(1\)/, label + " owned count after buy");

  const sellCheap = p.locator('[data-personal-item="used-daily-driver"] button[data-action="sellPersonalAsset"]');
  await sellCheap.scrollIntoViewIfNeeded();
  await sellCheap.click();
  await p.getByText("No personal assets yet").waitFor();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /No personal assets yet/, label + " sold cheap item");

  await setPersonalCash(p, 600000);
  await click("Personal Career");
  await p.locator('button[data-action="careerSubTab"][data-id="lifestyle"]').click();
  await p.locator('[data-pw-price="mogul"]').click();
  const buyMogul = p.locator('[data-personal-item="sports-team-minority"] button[data-action="buyPersonalAsset"]');
  await buyMogul.scrollIntoViewIfNeeded();
  await buyMogul.click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Minority Pro Sports Team Stake/, label + " bought mogul item");
  assert.match(body, /Owned Personal Assets \(1\)/, label + " owned mogul item");
  const sellMogul = p.locator('[data-personal-item="sports-team-minority"] button[data-action="sellPersonalAsset"]');
  await sellMogul.scrollIntoViewIfNeeded();
  await sellMogul.click();
  await p.getByText("No personal assets yet").waitFor();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /No personal assets yet/, label + " sold mogul item");

  const wrapped = await p.locator(".personal-wealth-price").evaluateAll((nodes) =>
    nodes.filter((n) => getComputedStyle(n).whiteSpace !== "nowrap").length,
  );
  assert.equal(wrapped, 0, label + " catalog prices should not wrap mid-number");

  assert.equal(errors.length, 0, label + " console/page errors: " + errors.join(" | "));
  await p.close();
}

try {
  await runViewport({ width: 1280, height: 900 }, "desktop");
  await runViewport({ width: 390, height: 844 }, "mobile");
  console.log("studio-personal-wealth-smoke: PASS desktop + mobile");
} finally {
  await browser.close();
}
