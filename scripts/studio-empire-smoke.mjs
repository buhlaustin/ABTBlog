import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

// Run against the static export or the Next development server.
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage();
  page.on("dialog", (dialog) => dialog.accept());
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(
    new URL("/work/studio-empire/", process.argv[2] || "http://localhost:3000")
      .href,
  );
  assert.equal(
    await page.locator('iframe[title="Studio Empire"]').getAttribute("src"),
    "/play/studio-empire/game.html",
  );
  for (const file of ["index.html", "package.json"]) {
    const response = await page.request.get(
      new URL("/play/studio-empire/" + file, page.url()).href,
    );
    assert.equal(response.status(), 404, file);
  }
  const game = page.frameLocator('iframe[title="Studio Empire"]');
  // Sidebar groups start collapsed (accordion): expand the group holding a nav button before clicking it.
  const openNavFor = async (btn) => {
    if (!(await btn.count())) return;
    const grp = btn.locator("xpath=ancestor::details[contains(@class,'nav-group')]");
    if ((await grp.count()) && !(await grp.first().evaluate((e) => e.open))) {
      await grp.first().locator("summary").click();
    }
  };
  const click = async (name) => {
    const vis = game.getByRole("button", { name, exact: true }).first();
    const b = game.getByRole("button", { name, exact: true, includeHidden: true }).first();
    await b.waitFor({ state: "attached" });
    if (await vis.isVisible()) return vis.click();
    await openNavFor(b);
    return b.click();
  };
  const fill = (key, value) => game.locator('[name="' + key + '"]').fill(value);
  const read = () =>
    page.evaluate(async () =>
      (await import("/play/studio-empire/saves.js")).load(0),
    );
  await click("Open studio →");
  await click("+ Original project");
  await fill("title", "The Sound");
  await fill("premise", "A bell echoes under the sea.");
  await click("Plan film");
  await fill("price", "400");
  for (const label of [
    "Hire writer",
    "Next event ▸",
    "Approve screenplay",
    "Authorize filming",
    "Next event ▸",
    "Delay two weeks",
    "Next event ▸",
    "Finish cut",
    "Next event ▸",
    "Book release",
    "Next event ▸",
    "Next event ▸",
  ])
    await click(label);
  assert.equal((await read()).films[0].stage, "Library");
  await click("Franchises");
  for (const key of ["title", "description", "characters", "canon"])
    await fill(key, "Bells");
  await click("Register");
  await click("Add film");
  await click("Franchises");
  await click("Plan installment");
  await fill("title", "Second Sound");
  await fill("premise", "The bell returns.");
  await click("Plan film");
  await click("Script Marketplace");
  await game
    .getByRole("button", { name: /^Buy \$/ })
    .first()
    .click();
  await click("Saved games");
  await click("Save");
  const before = await read();
  assert.equal(before.films.length, 3);
  assert.deepEqual(before.films[1].brands, [0]);
  await page.reload();
  await game
    .getByText("Slot 1", { exact: true })
    .locator("..")
    .getByRole("button", { name: "Load" })
    .click();
  await game.getByRole("heading", { name: "Dashboard" }).waitFor();
  assert.deepEqual(await read(), before);
  await page.setViewportSize({ width: 385, height: 810 });
  for (const label of [
    "Dashboard",
    "Productions",
    "Talent",
    "Franchises",
    "Release Calendar",
    "Box Office",
    "Film Library",
    "Finances",
    "Industry News",
    "Saved games",
  ]) {
    await click(label);
    assert.ok(
      await game.locator("body").evaluate((e) => e.scrollWidth <= innerWidth),
      label,
    );
  }
  assert.deepEqual(errors, []);
  console.log("Studio Empire browser workflow passed");
} finally {
  await browser.close();
}
