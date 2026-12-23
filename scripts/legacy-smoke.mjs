import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const p = await browser.newPage({ viewport: { width: 360, height: 780 } });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(
    new URL(
      "/play/studio-empire/game.html",
      process.argv[2] || "http://localhost:3000",
    ).href,
  );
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
  const input = (name) => p.locator('[name="' + name + '"]').first();
  await click("Sandbox Mode");
  await click("Start Sandbox");
  await click("Film Database & Archives");
  await click("Studio Legacy");
  const first = p.locator("tbody tr").first();
  assert.match(await first.innerText(), /Avatar.*\$2\.924B/s);
  await input("legacy_offset").selectOption("50");
  assert.match(
    await p.locator("tbody").first().innerText(),
    /Toy Story 5.*July 2026/s,
  );
  await input("legacy_metric").selectOption("Domestic");
  assert.match(await first.innerText(), /Force Awakens/);
  await input("legacy_decade").selectOption("1990s");
  assert.match(await first.innerText(), /Titanic/);
  assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await click("Sandbox Controls");
  await p.getByText("Custom box office benchmark", { exact: true }).click();
  await p.locator('form[data-action="sbBenchmark"] [name="title"]').fill("Over the Moon");
  await click("Add benchmark");
  await click("+1 week");
  await click("Film Database & Archives");
  await click("Studio Legacy");
  assert.match(await first.innerText(), /Over the Moon/);
  assert.deepEqual(errors, []);
  console.log("Legacy mobile checks passed");
} finally {
  await browser.close();
}
