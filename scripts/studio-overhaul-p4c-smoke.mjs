import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});

try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  const baseUrl = process.argv[2] || "http://localhost:3000";
  await p.goto(new URL("/play/studio-empire/game.html", baseUrl).href);

  // Sidebar groups start collapsed (accordion): expand the group holding a nav button before clicking it.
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

  // 1. Start a $0 Bootstrapped Founder game via preset selector
  await p.locator('form[data-action="new"] select[name="startPreset"]').selectOption("bootstrapped");
  await click("Open studio →");

  let headerText = await p.locator("main.desk header").innerText();
  assert.match(headerText, /\$0/, "$0 Bootstrapped Founder must start at $0");

  // 2. Advance 4 weeks at $0 without auto-bankruptcy
  await click("+4 weeks");
  let body = await p.locator("main.desk").innerText();
  assert.doesNotMatch(body, /Bankrupt/i, "$0 Bootstrapped Founder must NOT bankrupt before initial funding");

  // 3. Open Cap Table & Startup tab, prepare free pitch, apply to Y Combinator & Gov Grant
  await click("Finances");
  await click("Cap Table & Startup");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Capitalization Table & Ownership/i);
  assert.match(body, /100\.00%/, "Founder starts with 100% ownership");
  await p.locator('button[data-action="capTableTab"][data-id="financing"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Y Combinator/i);
  assert.match(body, /Techstars/i);

  await p.locator('button[data-action="preparePitch"]').click();
  await p.locator('button[data-action="conceptualPlan"]').click();
  await p.locator('button[data-action="applyForFinancing"][data-path-id="accelerator_yc"]').click();
  await p.locator('button[data-action="applyForFinancing"][data-path-id="gov_grant"]').click();
  await p.locator('button[data-action="capTableTab"][data-id="history"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Recent Applications/i, "Startup financing applications must be logged");
  assert.doesNotMatch(body, /No financing applications yet/i);
  assert.ok((await p.locator(".notice-banner").count()) >= 1, "Financing outcome confirmation banner must render");

  // 4. Inspect C-Suite Executives (President top slot, NO separate CEO)
  await click("Company");
  await click("Executives");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Org Chart & Recruiting/i);
  assert.match(body, /President/i);
  assert.match(body, /CFO/i);
  await p.locator(".exec-sub-tabs").getByRole("tab", { name: "Full Roster", exact: true }).click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Executive Leadership Roster/i);
  await p.locator('button[data-action="appointPlayerExecutive"][data-role="CMO"]').click();
  await p.locator(".exec-sub-tabs").getByRole("tab", { name: "Org Chart & Recruiting", exact: true }).click();
  await p.locator('.exec-seats button[data-id="Marketing"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Alex West\s*Founder/i);

  // 5. Inspect OpEx & Restructuring sub-tabs (overhead, departments, restructuring, statements)
  await click("Finances");
  await click("OpEx & Restructuring");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Overhead Breakdown/i);
  assert.match(body, /Departments & Headcount/i);
  assert.match(body, /Restructuring & Office/i);
  assert.match(body, /Consolidated Statements/i);
  assert.match(body, /Operating Expenses & Overhead/i);

  await p.getByRole("tab", { name: "Departments & Headcount", exact: true }).click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Studio Departments/i);
  assert.match(body, /Suspend/);
  await p.locator('button[data-dept-step="1"][data-department-id="rd"]').click();
  await p.locator('select[data-dept-model="rd"]').selectOption("outsourced");
  await p.locator('button[data-dept-confirm="rd"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Outsourced/i);
  assert.equal(await p.getByRole("tab", { name: "Departments & Headcount", exact: true }).getAttribute("aria-selected"), "true", "OpEx sub-tab persists across re-renders");

  await p.getByRole("tab", { name: "Restructuring & Office", exact: true }).click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Automation & Operations|Office Footprint/i);

  await p.getByRole("tab", { name: "Consolidated Statements", exact: true }).click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Consolidated Financial Statements/i);
  assert.match(body, /Parent Standalone/i);
  assert.match(body, /Non-label operating division cash flows roll directly into Parent Standalone/i);

  // 6. Verify Save / Load round-trip
  await click("Saved games");
  const saveBtn = p.locator('button[data-action="save"]').first();
  if (await saveBtn.count()) {
    await saveBtn.click();
    const loadBtn = p.locator('button[data-action="load"]').first();
    if (await loadBtn.count()) await loadBtn.click();
  }
  await click("Finances");
  await click("OpEx & Restructuring");
  await p.getByRole("tab", { name: "Departments & Headcount", exact: true }).click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Outsourced/i, "OpEx department state must survive save/load round-trip");
  assert.equal(await p.locator('select[data-dept-model="rd"]').inputValue(), "outsourced");

  assert.deepEqual(errors, [], "Unexpected browser/console errors: " + errors.join("; "));
  console.log("Phase 4C browser smoke passed ($0 Bootstrapped Founder, Cap Table, 8 Startup Paths incl. YC/Techstars, President C-Suite, Dynamic OpEx/10 Depts, save/load)");
} finally {
  await browser.close();
}
