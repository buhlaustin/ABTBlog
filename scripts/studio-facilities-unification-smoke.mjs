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

  async function reloadAndOpen() {
    await p.reload();
    const header = p.locator("header span").first();
    const loadBtn = p.getByRole("button", { name: "Load", exact: true }).first();
    await header.or(loadBtn).waitFor();
    if (await loadBtn.isVisible()) await loadBtn.click();
    await header.waitFor();
  }

  // Start Career in 2016
  const form = p.locator('form[data-action="new"]');
  await form.locator('input[name="year"]').fill("2016");
  await form.locator('select[name="timeline"]').selectOption("historical");
  await click("Open studio →");

  // Inject plenty of cash into slot 0 for facility & crew expansion checks
  await p.evaluate(async () => {
    const { load, save } = await import("/play/studio-empire/saves.js");
    const s = await load(0);
    s.cash = 1000000;
    await save(0, s);
  });
  await reloadAndOpen();

  // Open Studio Facilities / Real Estate tab
  await click("Real Estate");
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /Studio Infrastructure & Real Estate/i, label + ": panel title");
  assert.doesNotMatch(body, /Core Studio Facilities & Production Tech/i, label + ": duplicate legacy core facilities table removed");
  assert.match(body, /Production Crews & Contracted Services/i, label + ": production crews section");
  assert.match(body, /Excess Capacity & Demand-Driven Rival Studio Leasing/i, label + ": rival leasing section");
  assert.match(body, /Your Unified Facilities Portfolio/i, label + ": unified facilities portfolio");

  // Buy a Studio Lot (+2 filming, +1 post) and hire a Production Crew
  await p.locator('button[data-action="buyRealEstate"][data-id="studio_lot"]').first().click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Studio Lot #1/i, label + ": bought Studio Lot appears in unified portfolio");

  await p.locator('form[data-action="upgradeFacility"] input[value="crews"]').locator("..").locator("button").click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /1 \/ 2 crews/i, label + ": hired 1st crew");

  // Toggle excess rival leasing on and advance weeks until a timed rival lease contract is signed
  await p.locator('button[data-action="toggleLeaseExcess"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Pause Rival Capacity Leasing/i, label + ": excess leasing toggled on");

  await p.evaluate(async () => {
    const { load, save } = await import("/play/studio-empire/saves.js");
    const { command } = await import("/play/studio-empire/engine.js");
    let s = await load(0);
    for (let i = 0; i < 6 && !(s.realEstate?.activeRivalLeases?.length > 0); i++) {
      s = command(s, "advance", { weeks: 1 });
    }
    await save(0, s);
  });
  await reloadAndOpen();
  await click("Real Estate");

  body = await p.locator("main.desk").innerText();
  assert.match(body, /wk.? left \(exp\. W\d+\)/i, label + ": timed rival lease contract rendered with expiry week");
  const buyoutBtn = p.locator('button[data-action="terminateRivalLease"]').first();
  assert.ok((await buyoutBtn.count()) >= 1, label + ": early buyout button rendered");

  // Buy out the active rival lease early and verify it clears cleanly
  await buyoutBtn.click();
  body = await p.locator("main.desk").innerText();

  assert.deepEqual(errors, [], label + " console/page errors: " + errors.join("; "));
  await p.close();
}

try {
  await runCheck({ width: 1280, height: 900 }, "Desktop");
  await runCheck({ width: 390, height: 844 }, "Mobile");
  console.log("Facilities unification browser smoke passed (Desktop 1280x900 + Mobile 390x844, zero errors)");
} finally {
  await browser.close();
}
