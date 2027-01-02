import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(4000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) =>
    d.accept(d.type() === "prompt" ? "Weekend experiments" : undefined),
  );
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
  const input = (k) => p.locator('[name="' + k + '"]').first();
  const read = (i) =>
    p.evaluate(
      async (i) => (await import("/play/studio-empire/saves.js")).load(i),
      i,
    );
  await click("Open studio →");
  const career = await read(0);
  await click("Saved games");
  await click("Copy to Sandbox");
  assert.deepEqual(await read(0), career);
  assert.equal((await read(4)).mode, "Sandbox");
  await click("Saved games");
  await click("New game");
  await click("Sandbox Mode");
  await input("scenario").selectOption({ label: "Instant Producer" });
  await click("Save preset");
  await click("Start Sandbox");
  assert.equal((await read(4)).preset, "Weekend experiments");
  await click("Sandbox Controls");
  await p.locator('button[data-action="sandboxControlsTab"][data-id="talent"]').click();
  await p.getByText("New professional", { exact: true }).click();
  await p.locator("[data-action=sbTalent] [name=title]").fill("Ty Jay");
  await click("Create talent");
  assert.equal((await read(4)).people.at(-1).name, "Ty Jay");
  await p.getByText("New competing studio", { exact: true }).click();
  await p
    .locator("[data-action=sbStudio] [name=title]")
    .first()
    .fill("My rival");
  await click("Create studio");
  assert.equal((await read(4)).companies.at(-1).label, "My rival");
  await click("Dashboard");
  await click("+ Original project");
  await input("title").fill("A test");
  await input("premise").fill("What happens now?");
  await click("Plan film");
  await input("price").fill("500");
  await click("Hire writer");
  await click("Approve screenplay");
  await click("Finish cut");
  assert.equal((await read(4)).films[0].stage, "Marketing");
  await click("Sandbox Controls");
  await p.locator('button[data-action="sandboxControlsTab"][data-id="outcomes"]').click();
  await p
    .locator("summary")
    .filter({ hasText: "Advanced outcome editor" })
    .click();
  await input("enable").check();
  await input("opening").fill("1357");
  await input("total").fill("3000");
  await click("Direct results");
  await click("Productions");
  await click("A test †");
  await click("Book release");
  await click("Next event ▸");
  assert.equal((await read(4)).films[0].weekly[0].total, 1357);
  await click("Saved games");
  await click("Save");
  await p.reload();
  await p
    .getByText("Sandbox · Slot 1", { exact: true })
    .locator("..")
    .getByRole("button", { name: "Load" })
    .click();
  assert.equal((await read(4)).films[0].override.total, 3000);
  assert.deepEqual(await read(0), career);
  assert.deepEqual(errors, []);
  console.log("Sandbox browser workflow passed");
} finally {
  await browser.close();
}
