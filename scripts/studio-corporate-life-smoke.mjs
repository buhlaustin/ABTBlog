import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

const artifactDir = process.env.CORP_LIFE_ARTIFACT_DIR || "";
if (artifactDir) mkdirSync(artifactDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/google-chrome",
});

const baseUrl = process.argv[2] || "http://localhost:3000";

async function runCheck(viewport, label) {
  const context = await browser.newContext({ viewport });
  const p = await context.newPage();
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
  assert.match(cultureText, /Studio Culture Archetype/);
  assert.match(cultureText, /Current Active Effect/i);
  assert.match(cultureText, /How to Shape It/i);
  assert.match(cultureText, /auteur director\/writer fee pull/i);
  assert.match(cultureText, /top-tier star\/director pull/i);
  assert.ok(!cultureText.includes('">'), label + ': Culture page must not show stray "> text');
  await click("Initiatives");
  const initiativesText = await p.locator("main.desk").innerText();
  assert.match(initiativesText, /Director's Cut Mandate/);
  assert.match(initiativesText, /Awards-Season Prestige Push/);
  await click("Shifts");
  const shiftsText = await p.locator("main.desk").innerText();
  assert.match(shiftsText, /Recent Culture Shifts/);
  await click("Communications");
  const communicationsText = await p.locator("main.desk").innerText();
  assert.match(communicationsText, /Corporate Communications & Restructuring Protocol/);
  const protocolSelect = p.locator('form[data-action="setDefaultRestructuringComm"] select[name="modeId"]');
  const channelSelect = p.locator('form[data-action="issueCorporateCommunication"] select[name="modeId"]');
  assert.equal(await protocolSelect.count(), 1, label + ": Default protocol must render a working select");
  assert.equal(await channelSelect.count(), 1, label + ": Milestone communication must render a working select");
  await protocolSelect.selectOption("town_hall");
  if (artifactDir) {
    await p.screenshot({ path: artifactDir + "/" + label.replace(/\s+/g, "_").toLowerCase() + "_culture_dropdown_open.png", fullPage: true });
  }
  await p.locator('form[data-action="setDefaultRestructuringComm"] button').click();
  const afterProtocol = await p.locator("main.desk").innerText();
  assert.match(afterProtocol, /Current protocol:\s*Town Hall/);
  await channelSelect.selectOption("dept_meetings");
  await p.locator('form[data-action="issueCorporateCommunication"] input[name="topic"]').fill("Quarterly Slate & Studio Update");
  await p.locator('form[data-action="issueCorporateCommunication"] button').click();
  if (artifactDir) {
    await p.screenshot({ path: artifactDir + "/" + label.replace(/\s+/g, "_").toLowerCase() + "_culture_after_comms.png", fullPage: true });
  }

  // 2. Events sub-view -> preview Premium scale & host Town Hall
  await click("Events");
  const eventsText = await p.locator("main.desk").innerText();
  assert.match(eventsText, /Private Film Screening/);
  assert.match(eventsText, /Holiday Party/);
  assert.match(eventsText, /Host \(/);
  assert.equal(await p.locator(".corp-event-card").count() > 0, true, label + ": Events must render cards");
  assert.equal(await p.locator("table").count(), 0, label + ": Events must not use the old cramped table");
  const eventsBox = await p.locator("main.desk").evaluate((el) => ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }));
  assert.ok(eventsBox.scrollWidth <= eventsBox.clientWidth + 2, label + ": Events page must not clip or require horizontal scrolling");
  assert.ok(!eventsText.includes('">'), label + ': Events page must not show stray "> text');
  if (artifactDir) {
    await p.screenshot({ path: artifactDir + "/" + label.replace(/\s+/g, "_").toLowerCase() + "_events.png", fullPage: true });
  }
  await click("Premium");
  const townHallForm = p.locator('form[data-action="hostCorporateEvent"][data-id="town_hall"]');
  await townHallForm.locator("button").click();

  // 3. Benefits sub-view -> update Health Insurance policy
  await click("Benefits");
  const benText = await p.locator("main.desk").innerText();
  assert.match(benText, /Company-Wide Employee Benefits/);
  assert.match(benText, /Equity Incentives/);
  assert.match(benText, /Parental & Family Leave/);
  assert.match(benText, /Guild Dues Reimbursement/);
  assert.ok(!benText.includes('">'), label + ': Benefits page must not show stray "> text');
  assert.ok(await p.locator('form[data-action="setBenefitPolicy"] select[name="tierId"]').count() >= 1, label + ": Benefits must render working selects");
  if (artifactDir) {
    await p.screenshot({ path: artifactDir + "/" + label.replace(/\s+/g, "_").toLowerCase() + "_benefits.png", fullPage: true });
  }
  const healthForm = p.locator('form[data-action="setBenefitPolicy"][data-id="healthInsurance"]');
  await healthForm.locator('select[name="tierId"]').selectOption("standard");
  await healthForm.locator("button").click();

  // 4. History sub-view -> verify both Town Hall event and Benefit Policy update are logged
  await p.locator('button[data-action="corpLifeTab"][data-id="history"]').click();
  const histText = await p.locator("main.desk").innerText();
  assert.match(histText, /Town Hall/);
  assert.match(histText, /Health Insurance/);
  assert.match(histText, /Departmental Meetings|Quarterly Slate/);
  assert.ok(!histText.includes('">'), label + ': History page must not show stray "> text');
  if (artifactDir) {
    await p.screenshot({ path: artifactDir + "/" + label.replace(/\s+/g, "_").toLowerCase() + "_history_log.png", fullPage: true });
  }

  // 5. Sandbox Controls -> disable Corporate Life, verify disabled panel, then re-enable
  await click("Sandbox Controls");
  await p.locator('button[data-action="configureSandboxCorporateLife"][data-id="0"]').click();
  await click("Company");
  await click("Corporate Life");
  const disabledText = await p.locator("main.desk").innerText();
  assert.match(disabledText, /Corporate Life · Disabled in Sandbox/);
  await click("Re-enable Corporate Life");
  await click("Culture");
  await click("Profile");
  const reenabledText = await p.locator("main.desk").innerText();
  assert.match(reenabledText, /Workforce Culture & Morale Overview/);

  assert.deepEqual(errors, [], label + ": Zero console/page errors");
  if (artifactDir) {
    await p.screenshot({ path: artifactDir + "/" + label.replace(/\s+/g, "_").toLowerCase() + "_history.png", fullPage: true });
  }
  await p.close();
  await context.close();
  console.log("PASS:", label);
}

await runCheck({ width: 1280, height: 900 }, "Desktop 1280x900");
await runCheck({ width: 390, height: 844 }, "Mobile 390x844");

await browser.close();
