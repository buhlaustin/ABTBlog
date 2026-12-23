import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 830 } });
  p.setDefaultTimeout(5000);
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
  const field = (name) => p.locator('[name="' + name + '"]').first();
  const read = () =>
    p.evaluate(async () => (await import("./saves.js")).load(0));
  await click("Open studio →");
  await click("Contracts");
  await p.getByText("New agreement", { exact: true }).click();
  await p
    .locator("[name=person]")
    .selectOption({
      index: await field("person").evaluate((x) =>
        Array.from(x.options).findIndex((o) => !o.text.includes("Rival")),
      ),
    });
  await field("base").fill("1800");
  await field("options").fill("1");
  await click("Draft agreement");
  await click("Submit offer");
  assert.equal((await read()).agreements[0].count, 8);
  await click("Exercise option");
  assert.equal((await read()).agreements[0].count, 9);
  await click("Dashboard");
  await click("+ Original project");
  await field("title").fill("Lost Road");
  await field("premise").fill("A map changes");
  await click("Plan film");
  await field("targetWait").fill("780");
  await field("announce").check();
  assert.match(
    await p.locator("[data-action=planDate] output").innerText(),
    /2041/,
  );
  await click("Save release plan");
  await p.getByText("Reserve a contracted appearance", { exact: true }).click();
  await click("Reserve role");
  assert.equal((await read()).agreements[0].slots.length, 1);
  await click("Release Calendar");
  assert.match(await p.locator("main").innerText(), /Announced · 2041/);
  assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log("Contract negotiation, reservation and long slate passed");
} finally {
  await browser.close();
}
