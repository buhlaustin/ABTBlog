import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});

const baseUrl = process.argv[2] || "http://localhost:3000";

async function runCheck(viewport, label) {
  const p = await browser.newPage({ viewport });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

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

  // Start Sandbox studio so we can verify Corporate Life + Sandbox toggle end-to-end
  await click("Sandbox Mode");
  await click("Start Sandbox");

  // Confirm NO new top-level sidebar tab was added for Corporate Life
  const navText = await p.locator("aside nav").innerText();
  assert.ok(!/Corporate Life/i.test(navText), label + ": Corporate Life must NOT be a top-level sidebar tab");

  // Navigate to Company -> Corporate Life
  await click("Company");
  await click("Corporate Life");

  // 1. Culture sub-view
  const cultureText = await p.locator("main.desk").innerText();
  assert.match(cultureText, /Workforce Culture & Morale Overview/);
  assert.match(cultureText, /Company Culture Profile/);
  assert.match(cultureText, /Corporate Communications & Restructuring Protocol/);

  // 2. Events sub-view -> preview Premium scale & host Town Hall
  await click("Events");
  const eventsText = await p.locator("main.desk").innerText();
  assert.match(eventsText, /Private Film Screening/);
  assert.match(eventsText, /Holiday Party/);
  await click("Premium");
  const townHallForm = p.locator('form[data-action="hostCorporateEvent"][data-id="town_hall"]');
  await townHallForm.locator("button").click();

  // 3. Benefits sub-view -> update Health Insurance policy
  await click("Benefits");
  const benText = await p.locator("main.desk").innerText();
  assert.match(benText, /Company-Wide Employee Benefits/);
  assert.match(benText, /Equity Incentives/);
  const healthForm = p.locator('form[data-action="setBenefitPolicy"][data-id="healthInsurance"]');
  await healthForm.locator('select[name="tierId"]').selectOption("standard");
  await healthForm.locator("button").click();

  // 4. History sub-view -> verify both Town Hall event and Benefit Policy update are logged
  await p.locator('button[data-action="corpLifeTab"][data-id="history"]').click();
  const histText = await p.locator("main.desk").innerText();
  assert.match(histText, /Town Hall/);
  assert.match(histText, /Health Insurance/);

  // 5. Sandbox Controls -> disable Corporate Life, verify disabled panel, then re-enable
  await click("Sandbox Controls");
  await p.locator('button[data-action="configureSandboxCorporateLife"][data-id="0"]').click();
  await click("Company");
  await click("Corporate Life");
  const disabledText = await p.locator("main.desk").innerText();
  assert.match(disabledText, /Corporate Life · Disabled in Sandbox/);
  await click("Re-enable Corporate Life");
  await click("Culture");
  const reenabledText = await p.locator("main.desk").innerText();
  assert.match(reenabledText, /Workforce Culture & Morale Overview/);

  assert.deepEqual(errors, [], label + ": Zero console/page errors");
  await p.close();
  console.log("PASS:", label);
}

await runCheck({ width: 1280, height: 900 }, "Desktop 1280x900");
await runCheck({ width: 390, height: 844 }, "Mobile 390x844");

await browser.close();
