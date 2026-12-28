import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});

try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  const baseUrl = process.argv[2] || "http://localhost:3000";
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

  await click("Open studio →");
  await click("Company");
  await click("Executives");

  await p.locator('button[data-action="appoint"]').first().click();
  await p.locator('form[data-action="renegotiateExecutive"]').waitFor();

  const form = p.locator('form[data-action="renegotiateExecutive"]');
  await form.locator('select[name="role"]').selectOption("CFO");
  const hiredSalary = await form.locator('input[name="baseSalary"]').inputValue();
  assert.notEqual(hiredSalary, "800", "form must load the hired CFO salary, not the old hardcoded default");

  await form.locator('input[name="baseSalary"]').fill("1875");
  await form.locator('input[name="performanceBonusPct"]').fill("18");
  await form.locator('input[name="profitParticipationPct"]').fill("1.25");
  await form.locator('input[name="equityGrantPct"]').fill("0.5");
  await form.getByRole("button", { name: "Update Compensation Package" }).click();

  await p.locator("#toast").filter({ hasText: "Compensation package updated" }).waitFor();
  const saved = p.locator('form[data-action="renegotiateExecutive"]');
  assert.equal(await saved.locator('input[name="baseSalary"]').inputValue(), "1875");
  assert.equal(await saved.locator('input[name="performanceBonusPct"]').inputValue(), "18");
  assert.equal(await saved.locator('input[name="profitParticipationPct"]').inputValue(), "1.25");
  assert.equal(await saved.locator('input[name="equityGrantPct"]').inputValue(), "0");

  const body = await p.locator("main.desk").innerText();
  assert.match(body, /\$1\.88M\/yr|\$1\.875M\/yr|\$1\.9M\/yr/);
  assert.match(body, /0\.5\d%/);

  await p.locator('button[data-action="department"][data-id="COO"]').click();
  await p.locator('button[data-action="hireExecutive"][data-role="COO"]').first().click();
  const cooForm = p.locator('form[data-action="renegotiateExecutive"]');
  assert.equal(await cooForm.locator('select[name="role"]').inputValue(), "COO");
  await cooForm.locator('input[name="baseSalary"]').fill("2100");
  await cooForm.locator('input[name="performanceBonusPct"]').fill("16");
  await cooForm.locator('input[name="profitParticipationPct"]').fill("2.5");
  await cooForm.locator('input[name="equityGrantPct"]').fill("0.5");
  await cooForm.getByRole("button", { name: "Update Compensation Package" }).click();
  await p.locator("#toast").filter({ hasText: "Compensation package updated" }).waitFor();
  assert.equal(await p.locator('form[data-action="renegotiateExecutive"] input[name="baseSalary"]').inputValue(), "2100");

  await p.locator('form[data-action="renegotiateExecutive"] select[name="role"]').selectOption("CFO");
  assert.equal(await p.locator('form[data-action="renegotiateExecutive"] input[name="baseSalary"]').inputValue(), "1875");
  assert.equal(await p.locator('form[data-action="renegotiateExecutive"] input[name="performanceBonusPct"]').inputValue(), "18");

  await click("Saved games");
  const saveBtn = p.locator('button[data-action="save"]').first();
  if (await saveBtn.count()) await saveBtn.click();
  await p.reload();
  await p.getByRole("button", { name: "Load" }).first().click();
  await click("Company");
  await click("Executives");
  const reloaded = p.locator('form[data-action="renegotiateExecutive"]');
  await reloaded.locator('select[name="role"]').selectOption("CFO");
  assert.equal(await reloaded.locator('input[name="baseSalary"]').inputValue(), "1875");
  assert.equal(await reloaded.locator('input[name="profitParticipationPct"]').inputValue(), "1.25");

  assert.deepEqual(errors, [], "Unexpected browser/console errors: " + errors.join("; "));
  console.log("Executive compensation renegotiation Playwright smoke passed");
} finally {
  await browser.close();
}
