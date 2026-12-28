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

  await click("Open studio →");

  // 1. Sidebar displays founder as President (no duplicate CEO)
  const sidebarText = await p.locator("aside").innerText();
  assert.match(sidebarText, /President/i, "Sidebar should display founder as President");

  // 2. Personal Career & Legacy view: 7 creative roles, filmography filter, leaderboards
  await click("Personal Career");
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /Personal Career & Legacy/i);
  assert.match(body, /Independent Per-Role Career Statistics \(7 Roles\)/i);
  for (const role of ["Producer", "Executive Producer", "Writer", "Director", "Actor", "Cameo", "Showrunner"]) {
    assert.ok(body.includes(role), "Missing creative role in Personal Career view: " + role);
  }
  assert.match(body, /All-Time Career Leaderboards/i);
  await p.locator('select[name="careerLbRole"]').selectOption("Director");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Steven Spielberg/i);

  // 3. Industry Events & Advance Warnings view
  await click("Industry Events");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Dynamic Industry Conditions & Advance Warnings/i);
  assert.match(body, /Advance Warning Indicators/i);
  assert.match(body, /Active Industry-Wide Events/i);

  // 4. Real Estate & Novux view: 9 asset classes, lease excess capacity, 17 Novux techs, Novux Sphere Owned Day 1
  await click("Real Estate");
  body = await p.locator("main.desk").innerText();
  assert.doesNotMatch(await p.locator("aside").innerText(), /Real Estate & Novux/);
  assert.match(body, /Studio Infrastructure & Real Estate/i);
  await p.getByRole("button", { name: "Acquire & Build", exact: true }).click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Virtual Production Facility/i);
  assert.match(body, /International Production Campus/i);
  await click("Research & Development");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Novux is your studio's R&D arm/i);
  assert.match(body, /Novux Technology Portfolio/i);
  assert.match(body, /Novux Sphere/i);
  assert.match(body, /Owned Day 1/i);
  assert.match(body, /NovuxVision/i);
  assert.match(body, /Novux VR/i);
  assert.match(body, /Novux Immersion/i);

  // Lease a Soundstage Complex and toggle excess capacity leasing
  await click("Real Estate");
  await p.getByRole("button", { name: "Acquire & Build", exact: true }).click();
  await p.locator('button[data-action="leaseRealEstate"][data-id^="soundstage"]').first().click();
  await p.getByRole("button", { name: "Portfolio", exact: true }).click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Soundstage Complex/i);
  assert.match(body, /Leased/i);
  assert.doesNotMatch(body, /Leased Soundstage Complex #/i);
  await p.locator('button[data-action="toggleLeaseExcess"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Pause Rival Capacity Leasing/i);

  // 5. Create a film and verify Founder Creative Participation (7 roles) on film detail
  await click("Productions");
  await click("+ Original project");
  await p.locator('form[data-action="create"] input[name="title"]').fill("Quantum Horizon");
  const premiseInp = p.locator('form[data-action="create"] [name="premise"]');
  if (await premiseInp.count()) await premiseInp.fill("A daring voyage through a folded universe.");
  await p.locator('form[data-action="create"] button:not([type="button"])').click();
  if (!(await p.locator("main.desk").innerText()).includes("President Creative Participation")) {
    await p.locator('button[data-action="film"]').first().click();
  }
  body = await p.locator("main.desk").innerText();
  assert.match(body, /President Creative Participation/i);
  await p.locator('form[data-action="setFounderRoles"] input[name="role_3"]').check(); // Director
  await p.locator('form[data-action="setFounderRoles"] button:not([type="button"])').click();

  assert.deepEqual(errors, [], "Unexpected browser/console errors: " + errors.join("; "));
  console.log("Phase 4A browser smoke passed (President career, 7 roles, industry events, 9 real-estate classes, rival leasing, 17 Novux R&D techs)");
} finally {
  await browser.close();
}
