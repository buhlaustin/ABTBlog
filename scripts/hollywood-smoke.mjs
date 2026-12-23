import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => d.accept());
  await page.goto(
    new URL(
      "/play/studio-empire/game.html",
      process.argv[2] || "http://localhost:3000",
    ).href,
  );
  // Sidebar groups start collapsed (accordion): expand the group holding a nav button before clicking it.
  const openNavFor = async (pg, btn) => {
    if (!(await btn.count())) return;
    const grp = btn.locator("xpath=ancestor::details[contains(@class,'nav-group')]");
    if ((await grp.count()) && !(await grp.first().evaluate((e) => e.open))) {
      await grp.first().locator("summary").click();
    }
  };
  const click = async (t) => {
    const vis = page.getByRole("button", { name: t, exact: true }).first();
    const b = page.getByRole("button", { name: t, exact: true, includeHidden: true }).first();
    await b.waitFor({ state: "attached" });
    if (await vis.isVisible()) return vis.click();
    await openNavFor(page, b);
    return b.click();
  };
  const fill = (key, value) =>
    page
      .locator('[name="' + key + '"]')
      .first()
      .fill(value);
  const read = () =>
    page.evaluate(async () =>
      (await import("/play/studio-empire/saves.js")).load(0),
    );
  await fill("cash", "100000");
  await click("Open studio →");
  await click("Industry Events");
  await click("Roadmaps & Characters");
  await fill("title", "Orchard");
  await click("Add concept");
  for (let i = 0; i < 3; i++) await click("+1 week");
  await click("Film Festivals");
  await page.locator("summary").filter({ hasText: "until" }).first().click();
  await click("Acquire");
  await fill("wait", "5");
  await click("Book release");
  await click("Marketing");
  await fill("campaignQuery", "no results xyz");
  assert.equal(await page.locator('form[data-action="spot"]').count(), 0);
  await click("Show all releases");
  await page.locator("[name=campaignScope]").selectOption("Scheduled");
  const booked = (await read()).films[0];
  await fill("campaignQuery", booked.title);
  assert.equal(
    await page.locator("[name=campaignId]").inputValue(),
    String(booked.id),
  );
  await click("Schedule");
  await click("+4 weeks");
  assert.ok((await read()).films[0].spots[0].response >= 0);
  await click("+1 week");
  await click("Awards");
  await click("Submit for awards");
  assert.ok((await read()).films[0].entered);
  await click("Industry Events");

  await page.locator('[name^="p"]').first().check();
  await page.locator("[name=a0]").check();
  assert.match(await page.locator(".con-editor output").innerText(), /115K/);
  await click("Save draft");
  await click("Dashboard");
  while ((await read()).week < 14) await click("+1 week");
  await click("Schedule Convention · CinemaCon");
  assert.ok(await page.locator("[name=a0]").isChecked());
  await click("Present at CinemaCon");
  await click("Dashboard");
  assert.equal(
    await page.locator('[data-action="chooseConvention"]').count(),
    0,
  );
  assert.equal((await read()).presentations.length, 1);
  while ((await read()).week < 53) await click("Next event ▸");
  await click("Awards");
  await page
    .locator("summary")
    .filter({ hasText: "Golden Globe" })
    .first()
    .click();
  await click("Attend");
  await click("Reveal next category");
  assert.equal((await read()).ceremonies[0].visible, 1);
  await click("Licensing");
  await click("accept");
  assert.equal((await read()).films[0].deals.length, 1);
  await page.setViewportSize({ width: 385, height: 810 });
  await click("Film Library");
  await fill("libQuery", "missing picture xyz");
  assert.equal(await page.locator(".lib-card").count(), 0);
  await fill("libQuery", booked.title);
  await click("Compare");
  await click("Details");
  await click("← Film Library");
  assert.equal(
    await page.locator("[name=libQuery]").inputValue(),
    booked.title,
  );
  assert.equal(await page.locator(".lib-card").count(), 1);
  assert.ok(
    await page.locator("body").evaluate((e) => e.scrollWidth <= innerWidth),
  );
  await click("Licensing");
  for (const name of [
    "Film Festivals",
    "Awards",
    "Marketing",
    "Records & Statistics",
    "Roadmaps & Characters",
    "Licensing",
    "Release Calendar",
  ]) {
    await click(name);
    assert.ok(
      await page.locator("body").evaluate((e) => e.scrollWidth <= innerWidth),
      name,
    );
  }
  await click("Saved games");
  await click("Save");
  const state = await read();
  await page.reload();
  await click("Load");
  assert.deepEqual(await read(), state);
  assert.deepEqual(errors, []);
  console.log("Hollywood browser workflow passed");
} finally {
  await browser.close();
}
