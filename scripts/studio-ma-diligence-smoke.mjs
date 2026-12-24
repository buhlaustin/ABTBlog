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

  // Start Career in 2016 so we verify era-accurate Fox + date-gated franchises too
  const form = p.locator('form[data-action="new"]');
  await form.locator('input[name="year"]').fill("2016");
  await form.locator('select[name="timeline"]').selectOption("historical");
  await click("Open studio →");

  // Navigate to Finances -> IP & Acquisitions
  await click("Finances");
  await p.locator('button', { hasText: /IP & Acquisitions/i }).first().click();

  // 1. Default sub-tab: External IP & Publishers (must NOT stack Rival Studio Acquisitions)
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /External IP Publishers & Catalogs/i);
  assert.match(body, /Vanguard Pulp & Genre Press/i);
  assert.equal(await p.locator('button[data-action="acquireRivalStudio"]').count(), 0, label + ": Publishers tab must not stack Rival Studios table");
  assert.equal(await p.locator('button[data-action="openMaDiligence"][data-id^="studio:"]').count(), 0, label + ": Publishers tab must not render Rival Studio rows");

  // 2. Open External IP Publisher Due Diligence Profile
  await p.locator('button[data-action="openMaDiligence"][data-id="publisher:vanguard-pulp"]').first().click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /1\. Financial Performance & Valuation Breakdown/i);
  assert.match(body, /2\. Complete IP & Film Library/i);
  assert.match(body, /3\. Existing Licensing & Streaming Obligations/i);
  assert.match(body, /4\. Employees, Executives & Facilities/i);
  assert.match(body, /5\. Debt & Liabilities/i);
  assert.match(body, /6\. Parent Company Willingness to Sell/i);
  assert.match(body, /7\. Available Acquisition Financing Options/i);

  // Navigate back to IP & Acquisitions
  await p.locator('button[data-action="closeMaDiligence"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /External IP Publishers & Catalogs/i);

  // 3. Switch to Rival Studio Acquisitions sub-tab
  await p.locator('button[data-action="acquisitionsTab"][data-id="studios"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Rival Studio Acquisitions/i);
  assert.match(body, /20th Century Fox/i);
  assert.equal(await p.locator('button[data-action="acquireIpCatalog"]').count(), 0, label + ": Studios tab must not stack Publishers table");

  // 4. Open Rival Studio Due Diligence Profile (20th Century Fox)
  const foxBtn = p.locator('button[data-action="openMaDiligence"]', { hasText: /20th Century Fox/i }).first();
  await foxBtn.click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /20th Century Fox/i);
  assert.match(body, /21st Century Fox/i);
  assert.match(body, /1\. Financial Performance & Valuation Breakdown/i);
  assert.match(body, /7\. Available Acquisition Financing Options/i);

  // 5. Click a film inside Section 2 to open Complete Film Profile, then return back to Due Diligence
  const filmLink = p.locator('button[data-action="openFilmDb"]').first();
  if (await filmLink.count()) {
    await filmLink.click();
    body = await p.locator("main.desk").innerText();
    assert.match(body, /Audience Rating Distribution|Critics|Film Profile/i);
    await p.locator('button[data-action="closeFilmDb"]').first().click();
    body = await p.locator("main.desk").innerText();
    assert.match(body, /1\. Financial Performance & Valuation Breakdown/i);
  }

  // Navigate back to IP & Acquisitions & check Owned tab
  await p.locator('button[data-action="closeMaDiligence"]').click();
  await p.locator('button[data-action="acquisitionsTab"][data-id="owned"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Owned IP & Subsidiaries/i);

  if (viewport.width <= 420) {
    const overflow = await p.evaluate(() => document.body.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 2, label + ": unexpected mobile horizontal overflow: " + overflow);
  }

  assert.deepEqual(errors, [], label + " errors: " + errors.join("; "));
  await p.close();
  console.log("PASS:", label);
}

try {
  await runCheck({ width: 1280, height: 900 }, "Desktop 1280x900");
  await runCheck({ width: 390, height: 844 }, "Mobile 390x844");
  console.log("M&A Due Diligence Playwright E2E passed (Desktop + Mobile)");
} finally {
  await browser.close();
}
