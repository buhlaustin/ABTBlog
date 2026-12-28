import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
const baseUrl = process.argv[2] || "http://localhost:3000";

async function assertActionsFit(page, locator, label) {
  const count = await locator.count();
  assert.ok(count >= 1, label + ": action buttons are present");
  for (let i = 0; i < count; i++) {
    const btn = locator.nth(i);
    const box = await btn.boundingBox();
    const parent = await btn.evaluate((el) => {
      const host = el.closest("details.subsidiary-leadership, section, .scroll") || el.parentElement;
      const r = host.getBoundingClientRect();
      return { left: r.left, right: r.right };
    });
    assert.ok(box, label + ": action button has a box");
    assert.ok(box.x >= parent.left - 1, label + ": action button is not clipped on the left");
    assert.ok(box.x + box.width <= parent.right + 1, label + ": action button is not clipped on the right");
    const text = (await btn.innerText()).trim();
    assert.ok(!text.endsWith("…") && text.length >= 4, label + ": action label is fully visible (" + text + ")");
  }
}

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

  const createSub = async (name, kind) => {
    await click("Finances");
    await click("IP & Acquisitions");
    await p.getByRole("button", { name: /Owned IP & Subsidiaries/ }).click();
    const form = p.locator('form[data-action="createSubsidiary"]');
    await form.locator('input[name="name"]').fill(name);
    if (kind) await form.locator('select[name="kind"]').selectOption(kind);
    await form.locator("button").click();
  };

  const openExecutives = async () => {
    await click("Company");
    await click("Executives");
  };

  const leadership = () => p.locator("section").filter({ has: p.locator("h3", { hasText: /^Leadership team$/ }) }).first();

  await createSub("Sample Sub", "Imprint");
  await openExecutives();
  const chart = leadership();
  assert.equal(await chart.locator('.exec-seats button[data-org-seat="subsidiary"]').count(), 1, label + ": Sample Sub president is inside the Leadership team chart");
  assert.equal(await chart.locator(".exec-sub-seats").count(), 0, label + ": subsidiary seats share the main org-chart grid");
  assert.match(await chart.innerText(), /President, Sample Sub/, label + ": President, Sample Sub appears inside the Leadership team box");
  assert.equal(await p.locator("h3", { hasText: /^Subsidiary Leadership$/ }).count(), 0, label + ": 1-4 subsidiaries do not repeat a second leadership table");
  await chart.locator('.exec-seats button[data-org-seat="subsidiary"]').click();
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /President, Sample Sub/, label + ": selecting the subsidiary card opens its inspection panel");
  assert.ok((await p.locator('button[data-action="hireExecutive"][data-role^="sub:"]').count()) >= 1, label + ": vacant subsidiary seats can be hired from the inspector");
  assert.ok((await p.locator('button[data-action="appointPlayerExecutive"][data-role^="sub:"]').count()) >= 1, label + ": vacant subsidiary seats can appoint self from the inspector");
  const appointSub = p.locator('button[data-action="appointPlayerExecutive"][data-role^="sub:"]').first();
  await appointSub.scrollIntoViewIfNeeded();
  await appointSub.click();
  await p.locator('button[data-action="terminateExecutive"][data-role^="sub:"]').first().waitFor();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Vacate \/ Terminate/, label + ": filled subsidiary president can be replaced");

  for (const name of ["North Label", "South Label", "East Label"]) {
    await createSub(name);
  }
  await openExecutives();
  assert.equal(await leadership().locator('.exec-seats button[data-org-seat="subsidiary"]').count(), 4, label + ": 4 subsidiaries stay as individual org-chart cards");
  assert.doesNotMatch(await leadership().innerText(), /President, Portfolio Companies/i, label + ": portfolio president stays hidden at 4 subsidiaries");
  assert.equal(await leadership().locator('.exec-seats button[data-org-seat="portfolio"]').count(), 0, label + ": portfolio president card stays off the org chart at 4 subsidiaries");

  await createSub("Central Label");
  await openExecutives();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /President, Portfolio Companies/i, label + ": 5+ subsidiaries add the portfolio president seat");
  assert.equal(await leadership().locator('.exec-seats button[data-org-seat="portfolio"]').count(), 1, label + ": portfolio president is inside the Leadership team chart");
  assert.equal(await leadership().locator('.exec-seats button[data-org-seat="subsidiary"]').count(), 0, label + ": individual subsidiary cards leave the visual tree at 5+");
  await click("Subsidiary Leadership");
  const details = p.locator("details.subsidiary-leadership").first();
  assert.equal(await details.count(), 1, label + ": Subsidiary Leadership portfolio is collapsible");
  if (!(await details.evaluate((e) => e.open))) await details.locator("summary").click();
  body = await p.locator("main.desk").innerText();
  for (const name of ["Sample Sub", "North Label", "South Label", "East Label", "Central Label"]) {
    assert.match(body, new RegExp("President, " + name), label + ": expanded portfolio still lists " + name);
  }
  await assertActionsFit(p, details.locator(".seat-actions button"), label);
  const subControls = await p.locator('button[data-role^="sub:"]').count();
  assert.ok(subControls >= 5, label + ": individual subsidiary hire/replace controls remain");
  const centralRow = details.locator("tr").filter({ hasText: "President, Central Label" });
  await centralRow.getByRole("button", { name: "Select Candidate" }).click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /President, Central Label/, label + ": selecting a portfolio subsidiary opens its candidate inspector");
  const centralHire = p.locator('button[data-action="hireExecutive"][data-role^="sub:"]');
  assert.ok((await centralHire.count()) >= 2, label + ": inspector lists multiple Subsidiary President candidates");
  const chosenHire = centralHire.nth(1);
  const chosenRole = await chosenHire.getAttribute("data-role");
  const chosenCard = chosenHire.locator("xpath=ancestor::div[contains(@class,'exec-profile')]");
  const chosenName = ((await chosenCard.locator("strong").first().innerText()) || "").trim();
  assert.ok(chosenRole && chosenRole.startsWith("sub:"), label + ": hire targets the selected subsidiary seat");
  await chosenHire.scrollIntoViewIfNeeded();
  await chosenHire.click();
  await p.locator('button[data-action="terminateExecutive"][data-role="' + chosenRole + '"]').first().waitFor();
  body = await p.locator("main.desk").innerText();
  assert.match(body, new RegExp(chosenName), label + ": hired candidate is assigned to the selected subsidiary");
  assert.equal(await p.locator("details.subsidiary-leadership").first().evaluate((e) => e.open), true, label + ": Subsidiary Leadership stays open after hiring");
  await leadership().locator('.exec-seats button[data-org-seat="portfolio"]').click();
  const portHire = p.locator('button[data-action="hireExecutive"][data-role="President, Portfolio Companies"]').first();
  assert.ok((await portHire.count()) >= 1, label + ": portfolio president can be hired");
  const appointPort = p.locator('button[data-action="appointPlayerExecutive"][data-role="President, Portfolio Companies"]').first();
  await appointPort.scrollIntoViewIfNeeded();
  await appointPort.click();
  await p.locator('button[data-action="terminateExecutive"][data-role="President, Portfolio Companies"]').first().waitFor();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /President, Portfolio Companies/, label + ": portfolio president remains on the org chart after hiring");
  assert.ok((await p.locator('button[data-action="terminateExecutive"][data-role="President, Portfolio Companies"]').count()) >= 1, label + ": portfolio president can be replaced");
  if (!(await details.evaluate((e) => e.open))) await details.locator("summary").click();
  assert.ok((await p.locator('button[data-action="terminateExecutive"][data-role^="sub:"]').count()) >= 1, label + ": individual subsidiary executives keep replace controls after the portfolio hire");

  await createSub("Summit Distribution", "Distribution Arm");
  await click("Distribution Deals");
  await click("Negotiate Agreement");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Summit Distribution/, label + ": Distribution Arm appears in distribution studio labels");
  const distSelect = p.locator('select[name="entityId"]').first();
  assert.ok((await distSelect.count()) >= 1, label + ": distribution deals expose a studio label picker");
  const optionText = await distSelect.locator("option").allTextContents();
  assert.ok(optionText.some((t) => /Summit Distribution/.test(t)), label + ": Distribution Arm is selectable as a distribution entity");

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
