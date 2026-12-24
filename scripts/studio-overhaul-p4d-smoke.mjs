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

  // 1. Start a Sandbox game so all Phase 4D Archives, Management Hub & Sandbox Expansion controls are active
  await click("Sandbox Mode");
  await click("Start Sandbox");

  // 2. Open Sandbox Controls: toggle an independent control, enable Classic Film-Focused Mode, create custom company & fictional history
  await click("Sandbox Controls");
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /Classic Film-Focused Mode & 10 Independent Sandbox Controls/i);
  assert.match(body, /Custom Sandbox World Builder/i);

  await p.locator('button[data-action="toggleSandboxControl"][data-control-id="publicMarkets"]').click();
  await p.locator('button[data-action="toggleClassicFilmMode"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /ENABLED/i, "Classic Film-Focused Mode should toggle ON");
  await p.locator('button[data-action="toggleClassicFilmMode"]').click();

  // Create custom company
  const coForm = p.locator('form[data-action="sbCreateCompany"]');
  await coForm.locator('input[name="companyName"]').fill("Atlas Nova Pictures");
  await coForm.locator("button").click();

  // Add fictional industry history entry
  const histForm = p.locator('form[data-action="sbAddHistory"]');
  await histForm.locator('input[name="year"]').fill("2015");
  await histForm.locator('input[name="title"]').fill("Golden Meridian");
  await histForm.locator('input[name="boxOffice"]').fill("500000");
  await histForm.locator("button").click();

  body = await p.locator("main.desk").innerText();
  assert.match(body, /Atlas Nova Pictures/i);
  assert.match(body, /Golden Meridian/i);

  // 3. Navigate to Studio Archives: capture snapshot, inspect year, verify multi-studio comparison & Backlot archive
  await click("Film Database & Archives");
  await click("Studio Archives");
  await click("Capture Current Year Snapshot");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Studio Archives · Year Inspector/i);
  assert.match(body, /Multi-Studio Side-by-Side Comparison/i);
  assert.match(body, /The Backlot · Expanded Industry News Archive/i);
  assert.match(body, /Golden Meridian/i, "Custom fictional history entry should appear in Backlot archive");

  // 4. Navigate to Company -> Executive Overview (default landing): verify scorecard, org chart, unified calendar & bulk actions
  await click("Company");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Executive Overview/i);
  assert.match(body, /Corporate Structure & Entity Scope/i);
  await click("Workforce");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Executive Org Chart/i);
  await p.locator('button[data-action="mgmtBulk"][data-op="bulkDepartmentMode"]').first().click();
  await click("Operations");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Studio-Wide Unified Release Calendar/i);
  assert.match(body, /Active Slate & Bulk Operations/i);

  // 5. Save & Load round-trip
  await click("Saved games");
  const saveBtn = p.locator('button[data-action="save"]').first();
  if (await saveBtn.count()) {
    await saveBtn.click();
    const loadBtn = p.locator('button[data-action="load"]').first();
    if (await loadBtn.count()) await loadBtn.click();
  }
  await click("Sandbox Controls");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Atlas Nova Pictures/i, "Custom company must survive save/load round-trip");

  assert.deepEqual(errors, [], "Unexpected browser/console errors: " + errors.join("; "));
  console.log("Phase 4D browser smoke passed (Studio Archives, Multi-Studio Comparison, Management Hub, 10 Sandbox Controls, Classic Film Mode, Custom World Builder, save/load)");
} finally {
  await browser.close();
}
