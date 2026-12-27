import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";

const outDir = "/opt/cursor/artifacts";
fs.mkdirSync(outDir, { recursive: true });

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

async function patchSave(page, patch) {
  await waitForSandboxSave(page);
  await page.reload();
  await waitForSandboxSave(page);
  await page.evaluate(async (fnSrc) => {
    const saves = await import("/play/studio-empire/saves.js");
    const state = await saves.load(4);
    const patchFn = new Function("state", fnSrc);
    patchFn(state);
    await saves.save(4, state);
  }, patch);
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

  const baseUrl = process.argv[2] || "http://127.0.0.1:8091";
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
  await p.locator('input[name="cash"]').fill("0");
  await click("Start Sandbox");
  await patchSave(p, "state.career = state.career || {}; state.career.personalWealth = 0; if (state.execSuite?.seats?.President) state.execSuite.seats.President.baseSalary = 0;");

  await click("Personal Career");
  await p.locator('button[data-action="careerSubTab"][data-id="wealth"]').click();
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /Personal Credit & Loans/i, label + " credit heading");
  assert.match(body, /Personal Credit Card/, label + " card offer");
  assert.match(body, /Student Loans/, label + " student offer");
  assert.match(body, /Credit utilization/i, label + " utilization");
  assert.equal(await p.locator("[data-personal-credit]").count(), 1, label + " dashboard");
  await p.screenshot({ path: `${outDir}/studio-credit-${label}-wealth.png`, fullPage: true });

  await p.locator('[data-pc-card-form] input[name="amount"]').fill("1.5");
  await p.locator('[data-pc-card-form] button').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Personal Credit Card/, label + " card charged");
  assert.match(body, /Pay minimum/, label + " min payment control");

  await p.locator('[data-pc-line-form] input[name="amount"]').fill("4");
  await p.locator('[data-pc-line-form] button').click();
  await p.screenshot({ path: `${outDir}/studio-credit-${label}-borrowed.png`, fullPage: true });

  await p.locator('button[data-action="careerSubTab"][data-id="personal-life"]').click();
  const enroll = p.locator('[data-personal-life-item="college-tuition"] form button');
  await enroll.scrollIntoViewIfNeeded();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Enroll with student loan/i, label + " $0 enroll uses student loan");
  await enroll.click();
  await p.getByText("Currently Enrolled").first().waitFor();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Currently Enrolled/i, label + " enrolled after student loan");
  await p.screenshot({ path: `${outDir}/studio-credit-${label}-school.png`, fullPage: true });

  await p.locator('button[data-action="careerSubTab"][data-id="lifestyle"]').click();
  await p.locator('[data-pw-cat="vehicles"]').click();
  const driver = p.locator('[data-personal-item="used-daily-driver"]');
  await driver.scrollIntoViewIfNeeded();
  const financeCar = driver.locator('form[data-action="buyPersonalAsset"] button');
  if (await financeCar.isEnabled()) {
    await financeCar.click();
    body = await p.locator("main.desk").innerText();
    assert.match(body, /Financed/, label + " financed daily driver");
  }

  await click("Personal Career");
  await p.locator('button[data-action="careerSubTab"][data-id="wealth"]').click();
  const payCard = p.locator('[data-pc-loan="card"] button:has-text("Pay off")');
  if (await payCard.count()) {
    await p.evaluate(async () => {
      const saves = await import("/play/studio-empire/saves.js");
      const state = await saves.load(4);
      state.career.personalWealth = 50;
      await saves.save(4, state);
    });
    await p.reload();
    await waitForSandboxSave(p);
    await p.locator('button[data-action="load"][data-id="4"]').click();
    await click("Personal Career");
    await p.locator('button[data-action="careerSubTab"][data-id="wealth"]').click();
    const payoff = p.locator('[data-pc-loan="card"] button:has-text("Pay off")');
    if (await payoff.count()) await payoff.click();
  }
  await p.screenshot({ path: `${outDir}/studio-credit-${label}-repay.png`, fullPage: true });

  assert.equal(errors.length, 0, label + " console/page errors: " + errors.join(" | "));
  await p.close();
}

try {
  await runViewport({ width: 1280, height: 900 }, "desktop");
  await runViewport({ width: 390, height: 844 }, "mobile");
  console.log("studio-personal-credit-smoke: PASS desktop + mobile");
} finally {
  await browser.close();
}
