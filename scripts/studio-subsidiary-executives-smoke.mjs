import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
const baseUrl = process.argv[2] || "http://localhost:3000";

async function runCheck(viewport, label) {
  const p = await browser.newPage({ viewport });
  p.setDefaultTimeout(20000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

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

  await p.goto(new URL("/play/studio-empire/game.html", baseUrl).href);
  await click("Sandbox Mode");
  await p.locator('form[data-action="new"] select[name="scenario"]').selectOption({ label: "Unlimited Hollywood" });
  await click("Start Sandbox");

  const createSub = async (name) => {
    await click("Finances");
    await click("IP & Acquisitions");
    await p.getByRole("button", { name: /Owned IP & Subsidiaries/ }).click();
    const form = p.locator('form[data-action="createSubsidiary"]');
    await form.locator('input[name="name"]').fill(name);
    await form.locator("button").click();
  };

  const openExecutives = async () => {
    await click("Company");
    await click("Executives");
  };

  for (const name of ["North Label", "South Label", "East Label", "West Label"]) {
    await createSub(name);
  }
  await openExecutives();
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /Subsidiary Leadership/i, label + ": 1-4 subsidiaries show Subsidiary Leadership");
  assert.doesNotMatch(body, /President, Portfolio Companies/i, label + ": portfolio president stays hidden at 4 subsidiaries");
  for (const name of ["North Label", "South Label", "East Label", "West Label"]) {
    assert.match(body, new RegExp("President, " + name), label + ": " + name + " seat is on the org chart");
  }
  assert.match(body, /Vacant/i, label + ": founded subsidiary seats start vacant");
  assert.ok((await p.locator('button[data-action="hireExecutive"][data-role^="sub:"]').count()) >= 1, label + ": vacant subsidiary seats can be hired");
  await p.locator('button[data-action="appointPlayerExecutive"][data-role^="sub:"]').first().click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Vacate \/ Terminate/, label + ": filled subsidiary president can be replaced");

  await createSub("Central Label");
  await openExecutives();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /President, Portfolio Companies/i, label + ": 5+ subsidiaries add the portfolio president seat");
  const details = p.locator("details.subsidiary-leadership").first();
  assert.equal(await details.count(), 1, label + ": Subsidiary Leadership portfolio is collapsible");
  if (!(await details.evaluate((e) => e.open))) await details.locator("summary").click();
  body = await p.locator("main.desk").innerText();
  for (const name of ["North Label", "South Label", "East Label", "West Label", "Central Label"]) {
    assert.match(body, new RegExp("President, " + name), label + ": expanded portfolio still lists " + name);
  }
  const subControls = await p.locator('button[data-role^="sub:"]').count();
  assert.ok(subControls >= 5, label + ": individual subsidiary hire/replace controls remain");
  const portHire = p.locator('button[data-action="hireExecutive"][data-role="President, Portfolio Companies"]').first();
  assert.ok((await portHire.count()) >= 1, label + ": portfolio president can be hired");
  await p.locator('button[data-action="appointPlayerExecutive"][data-role="President, Portfolio Companies"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /President, Portfolio Companies/, label + ": portfolio president remains on the org chart after hiring");
  assert.ok((await p.locator('button[data-action="terminateExecutive"][data-role="President, Portfolio Companies"]').count()) >= 1, label + ": portfolio president can be replaced");
  if (!(await details.evaluate((e) => e.open))) await details.locator("summary").click();
  assert.ok((await p.locator('button[data-action="terminateExecutive"][data-role^="sub:"]').count()) >= 1, label + ": individual subsidiary executives keep replace controls after the portfolio hire");

  assert.deepEqual(errors, [], label + " unexpected browser/console errors: " + errors.join("; "));
  await p.close();
}

try {
  await runCheck({ width: 1280, height: 900 }, "desktop");
  await runCheck({ width: 390, height: 844 }, "mobile");
  console.log("Subsidiary executive org chart smoke passed (desktop + mobile)");
} finally {
  await browser.close();
}
