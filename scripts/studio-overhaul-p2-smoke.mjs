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
  const openDetails = async (pattern) => {
    const summary = p.locator("summary", { hasText: pattern }).first();
    const isOpen = await summary.evaluate((el) => el.parentElement.open);
    if (!isOpen) await summary.click();
  };

  await click("Open studio →");

  // 1. Go to Franchises / Shared Universes screen and create MCU + Saga + Phase + Franchise
  await click("Franchises");
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /Create Shared Universe/i);

  const createUniForm = p.locator('form[data-action="createUniverse"]');
  await createUniForm.locator('input[name="title"]').fill("Marvel Cinematic Universe");
  await createUniForm.locator('input[name="description"]').fill("Earth-616 interconnected film universe");
  await createUniForm.locator('button').click();

  body = await p.locator("main.desk").innerText();
  assert.match(body, /Shared Universe · Marvel Cinematic Universe/i);
  assert.match(body, /Studio receipts/i);
  assert.match(body, /Active characters/i);

  // Open Manage sagas, phases & franchises
  await openDetails(/Manage sagas, phases & franchises/i);
  const sagaForm = p.locator('form[data-action="createSaga"]').first();
  await sagaForm.locator('input[name="title"]').fill("Infinity Saga");
  await sagaForm.locator('button').click();
  await p.getByText(/Saga: Infinity Saga/i).waitFor();
  await openDetails(/Manage sagas, phases & franchises/i);
  const phaseForm = p.locator('form[data-action="createPhase"]').first();
  await phaseForm.locator('select[name="saga"]').selectOption({ index: 1 });
  await phaseForm.locator('input[name="title"]').fill("Phase One");
  await phaseForm.locator('button').click();
  await p.getByText(/Phase One/i).waitFor();
  await openDetails(/Manage sagas, phases & franchises/i);
  const brandInUniForm = p.locator('form[data-action="createBrandInUniverse"]').first();
  await brandInUniForm.locator('input[name="title"]').fill("Iron Man");
  await brandInUniForm.locator('button').click();
  await p.getByText(/Iron Man · Marvel Cinematic Universe/i).waitFor();

  body = await p.locator("main.desk").innerText();
  assert.match(body, /Saga: Infinity Saga/i);
  assert.match(body, /Phase One/i);
  assert.match(body, /Iron Man · Marvel Cinematic Universe/i);
  assert.match(body, /Worldwide \(Primary\)/i);

  // 2. Navigate to Roadmap via button, create conceptual entry, switch Timeline <-> Hierarchy view
  { const nb = p.locator('aside button[data-action="page"][data-id="16"]').first(); await openNavFor(nb); await nb.click(); }
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Master Development Roadmap/i);
  assert.match(body, /Conceptual \(unfunded\)/i);

  await openDetails(/Add conceptual roadmap entry/i);
  const planForm = p.locator('form[data-action="plan"]').first();
  await planForm.locator('select[name="brand"]').selectOption({ label: "Iron Man" });
  await planForm.locator('select[name="phaseId"]').selectOption({ index: 1 });
  await planForm.locator('input[name="title"]').fill("Iron Man: Genesis");
  await planForm.locator('input[name="secret"]').check();
  await planForm.locator('button').click();

  body = await p.locator("main.desk").innerText();
  assert.match(body, /Iron Man: Genesis/i);
  assert.match(body, /Internal · Secret project/i);
  assert.match(body, /\$0 \(Conceptual\)/i);

  await click("Hierarchical View");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Universe · Marvel Cinematic Universe/i);
  assert.match(body, /Saga: Infinity Saga/i);
  assert.match(body, /Phase One/i);

  // 3. Navigate to Conventions (Comic-Con) and verify Phase/Universe selectors & new activities
  { const nb = p.locator('aside button[data-action="page"][data-id="11"]').first(); await openNavFor(nb); await nb.click(); }
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Reveal entire phase/i);
  assert.match(body, /Phase reveal/i);
  assert.match(body, /Surprise announcement/i);

  // 4. Navigate to Talent Agreements and verify Shared Universe scope select
  { const nb = p.locator('aside button[data-action="page"][data-id="20"]').first(); await openNavFor(nb); await nb.click(); }
  await openDetails(/New agreement/i);
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Shared universe scope/i);

  // 5. Navigate to IP Marketplace and verify granular rights scopes
  { const nb = p.locator('aside button[data-action="page"][data-id="21"]').first(); await openNavFor(nb); await nb.click(); }
  await p.locator("main.desk details summary").first().click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Rights scope/i);

  assert.deepEqual(errors, [], "Unexpected browser page errors: " + errors.join("; "));
  console.log("studio-overhaul-p2-smoke passed!");
} finally {
  await browser.close();
}
