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

  // Start Career
  const form = p.locator('form[data-action="new"]');
  await form.locator('input[name="year"]').fill("2016");
  await form.locator('select[name="timeline"]').selectOption("historical");
  await click("Open studio →");

  // Seed realistic ledger (with $3.1M credit draw + Theatrical revenue + subsidiary) into slot 0
  await p.evaluate(async () => {
    const { load, save } = await import("/play/studio-empire/saves.js");
    const { command } = await import("/play/studio-empire/engine.js");
    let s = await load(0);
    s.cash = 120000;
    s = command(s, "createSubsidiary", { name: "Horizon Genre", kind: "Genre Label" });
    s = command(s, "advance", { weeks: 4 });
    s.ledger.push([s.week, "Credit draw", 3100, 0]);
    s.ledger.push([s.week, "Theatrical", 5400, 0]);
    s.ledger.push([s.week, "Subsidiary catalog · Horizon Genre", 900, 0]);
    s.cash += 9400;
    s.debt = (s.debt || 0) + 3100;
    s.drawn = (s.drawn || 0) + 3100;
    await save(0, s);
  });
  await reloadAndOpen();

  // Verify 8-pillar sidebar structure
  const navSummaries = await p.locator("aside details.nav-group > summary").allInnerTexts();
  assert.deepEqual(
    navSummaries.map((t) => t.trim().toUpperCase()),
    ["STUDIO", "ENTERTAINMENT", "DISTRIBUTION", "CORPORATE", "INDUSTRY", "FOUNDER", "GAME"],
    label + ": 7 collapsible accordion groups (+ pinned Dashboard = 8 pillars)",
  );

  // Verify IP Marketplace lives under Entertainment & Streaming lives under Distribution
  await p.locator("aside details.nav-group > summary", { hasText: "Entertainment" }).click();
  assert.ok(await p.locator("aside details.nav-group[open] button", { hasText: "IP Marketplace" }).isVisible(), label + ": IP Marketplace under Entertainment");
  await p.locator("aside details.nav-group > summary", { hasText: "Distribution" }).click();
  assert.ok(await p.locator("aside details.nav-group[open] button", { hasText: "Streaming" }).isVisible(), label + ": Streaming under Distribution");

  // Click Corporate -> Company and verify it lands directly on Executive Overview
  await click("Company");
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /EXECUTIVE OVERVIEW/i, label + ": Company lands on Executive Overview");
  const companyTabs = await p.locator(".company-tabs button").allInnerTexts();
  assert.deepEqual(
    companyTabs.map((t) => t.trim()),
    ["Executive Overview", "Executives", "Corporate Life", "Annual Reports"],
    label + ": Clean 4 Company sub-tabs (no IP Marketplace / Streaming)",
  );

  // Verify Financial Performance sub-view & inline SVG charts & $3.1M debt exclusion
  await click("Financial Performance");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Authoritative Income Statement & Cash Flow/i, label + ": Financial Performance heading");
  assert.match(body, /Debt Draws \(Non-Operating\)/i, label + ": Debt draws shown separately");
  assert.match(body, /\$6\.3M|\$6,300K/i, label + ": Consolidated operating revenue = $5.4M + $900K = $6.3M (excludes $3.1M debt)");
  const svgCount = await p.locator("svg.exec-chart-svg").count();
  assert.ok(svgCount >= 2, label + ": pure inline SVG trend charts rendered (found " + svgCount + ")");

  // Test Period selector & Scope selector
  await p.locator('select[name="execPeriod"]').selectOption("ytd");
  await p.locator('select[name="execScope"]').selectOption("parent");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /\$5\.4M|\$5,400K/i, label + ": Parent Only scope excludes subsidiary $900K");
  await p.locator('select[name="execScope"]').selectOption("consolidated");

  // Verify remaining 4 sub-views
  await click("Workforce");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Authoritative Workforce Reconciliation/i, label + ": Workforce sub-view");

  await click("Operations");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Operations & Slate Performance/i, label + ": Operations sub-view");

  await click("Market Position");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Market Position & Era-Accurate Competitor Comparison/i, label + ": Market Position sub-view");

  await click("Assets & Ownership");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Unified Facilities, Occupancy & Rival Leasing/i, label + ": Assets & Ownership sub-view");

  // Test Copy Executive Summary button
  await click("Copy Executive Summary");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Summary Copied/i, label + ": Copy Executive Summary feedback");

  assert.deepEqual(errors, [], label + " console/page errors: " + errors.join("; "));
  await p.close();
}

try {
  await runCheck({ width: 1280, height: 900 }, "Desktop");
  await runCheck({ width: 390, height: 844 }, "Mobile");
  console.log("Executive Overview & 8-pillar navigation smoke passed on Desktop (1280x900) and Mobile (390x844)");
} finally {
  await browser.close();
}
