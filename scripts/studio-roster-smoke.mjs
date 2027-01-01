import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
  p.setDefaultTimeout(6000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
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
  await click("Sandbox Mode");
  await p.locator("[name=scenario]").selectOption({ label: "Blank Slate" });
  await click("Start Sandbox");
  await click("Talent");
  const results = p.locator("#talentResults");
  assert.match(await results.innerText(), /2,749/);
  await click("Next");
  await p.getByText(/Page 2 of /).first().waitFor();
  await p.getByText(/51–100 of 2,749/).waitFor();
  for (const [role, count] of [
    ["Actor", 1803],
    ["Director", 529],
    ["Writer", 416],
  ]) {
    await p.locator("[name=talentRole]").selectOption(role);
    const m = (await results.innerText()).match(/[\d,]+–[\d,]+ of ([\d,]+)/);
    assert.ok(m && Number(m[1].replaceAll(",", "")) >= count, role + " count should be >= " + count);
  }
  await p.locator("[name=talentRole]").selectOption("Actor");
  await p.locator("[name=talentQuery]").fill("timothee chalamet");
  await click("Timothée Chalamet");
  await click("Negotiate agreement");
  await p.locator("[data-find=person]").first().fill("Christopher Nolan");
  assert.match(
    await p.locator("select[name=person] option:checked").first().innerText(),
    /Christopher Nolan/,
  );
  await click("Dashboard");
  await click("+ Original project");
  await p.locator("[name=title]").first().fill("Mountain");
  await p.locator("[name=premise]").first().fill("New heights");
  await click("Plan film");
  await p.locator("[data-find=writer]").fill("Aaron Sorkin");
  await p.locator("[name=price]").fill("3000");
  await click("Hire writer");
  await p
    .getByText(/Writing/)
    .first()
    .waitFor();
  const summary = await p.evaluate(async () => {
    const s = await (await import("./saves.js")).load(4);
    return [s.people.length, s.people[s.films[0].writer].name];
  });
  assert.deepEqual(summary, [2749, "Aaron Sorkin"]);
  assert.deepEqual(errors, []);
  console.log(
    "Full mobile roster, paging, search, contracts and hiring passed",
  );
} finally {
  await browser.close();
}
