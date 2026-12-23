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

  // 1. Dashboard: Contract & Rights Expiration Alerts panel visible
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /Contract & Rights Expiration Alerts/i);

  // 2. Finances: Balance Sheet, Acquisitions/Subsidiaries, Investors/Dividends/Exec Comp, Commitments Calendar
  await click("Finances");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Balance Sheet · Balanced/i);
  assert.match(body, /Acquisitions & Subsidiaries/i);
  assert.match(body, /Apex Comics Group/i);
  assert.match(body, /Equity Ownership, External Investors/i);
  assert.match(body, /Upcoming Financial Commitments Calendar/i);

  // Raise Angel equity round so we have cash and investor ownership
  await click("Raise Angel");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /92%/);
  assert.match(body, /Westside Media Angels/i);

  // Declare dividend
  const divForm = p.locator('form[data-action="declareDividend"]');
  await divForm.locator('input[name="amount"]').fill("500");
  await divForm.locator("button").click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Dividends Distributed/i);

  // Raise Venture Capital so studio has >$12M cash to acquire Vanguard Pulp ($12M)
  await click("Raise Venture Capital");
  // Acquire external IP catalog (Vanguard Pulp & Genre Press)
  await p.locator('button[data-action="acquireIpCatalog"][data-id="vanguard-pulp"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Owned Subsidiary/i);

  // Open Branded Financial Report Modal, switch to Annual, Copy, and Close
  await click("Quarterly Financial Report");
  const modal = p.locator(".fin-modal");
  await modal.waitFor();
  const modalText = await modal.innerText();
  assert.match(modalText, /OFFICIAL STUDIO FINANCIAL STATEMENT/i);
  assert.match(modalText, /Income Statement/i);
  assert.match(modalText, /Cash Flow Summary/i);
  await click("Annual");
  assert.match(await modal.innerText(), /ANNUAL/i);
  await click("Copy Report");
  await click("Close");
  await assert.rejects(() => modal.waitFor({ timeout: 500 }));

  // 3. Productions: Create a film, configure Studio Co-Production, and test Bulk Production Management
  await click("Productions");
  await click("+ Original project");
  const createForm = p.locator('form[data-action="create"]');
  await createForm.locator('input[name="title"]').fill("Spider-Verse Protocol");
  await createForm.locator('input[name="premise"]').fill("Cross-studio superhero collaboration");
  await createForm.locator("button").click();

  body = await p.locator("main.desk").innerText();
  assert.match(body, /Studio Co-Production & Corporate Attribution/i);

  // Configure co-production with rival studio
  await p.locator("summary", { hasText: /Configure Studio Co-Production/i }).click();
  const coProdForm = p.locator('form[data-action="configureCoProduction"]');
  await coProdForm.locator('select[name="partnerCompany"]').selectOption({ index: 1 });
  await coProdForm.locator('input[name="budgetSplitPct"]').fill("50");
  await coProdForm.locator('input[name="revenueSplitPct"]').fill("60");
  await coProdForm.locator("button").click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Co-Production/i);
  assert.match(body, /60%/);

  // Return to Production slate and apply Bulk Production Action
  await click("← Production slate");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Bulk Production Management/i);
  const bulkForm = p.locator('form[data-action="bulkProduction"]');
  await bulkForm.locator('select[name="op"]').selectOption("setPriority");
  await bulkForm.locator('select[name="priority"]').selectOption("High");
  await bulkForm.locator("button").click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /High/);

  // 4. Visual Release Calendar
  await click("Release Calendar");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Visual Release Calendar/i);
  assert.match(body, /Jan Q1/i);
  assert.match(body, /Dec Q4/i);

  // 5. Film Library: Automatic Licensing Renewals toggle
  await click("Film Library");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Automatic Licensing Renewals/i);
  await click("Enable Studio Auto-Licensing");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Disable Studio Auto-Licensing/i);

  assert.deepEqual(errors, [], "Expected zero console/page errors: " + errors.join("; "));
  console.log("studio-overhaul-p3a-smoke: PASS");
} finally {
  await browser.close();
}
