import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const p = await browser.newPage({ viewport: { width: 360, height: 780 } });
  const errors = [],
    names = ["A", "B", "C"];
  p.setDefaultTimeout(4000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) =>
    d.accept(d.type() === "prompt" ? names.shift() : undefined),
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
  const input = (name) => p.locator('[name="' + name + '"]').first();
  const layout = async (name) =>
    assert.ok(
      await p.evaluate(() => document.body.scrollWidth <= innerWidth),
      name,
    );
  await click("Sandbox Mode");
  await input("scenario").selectOption({ label: "Blank Slate" });
  await click("Save preset");
  await click("rename");
  await click("duplicate");
  await click("delete");
  await input("scenario").selectOption({ label: "B" });
  await p
    .getByText(/Full roster/)
    .first()
    .waitFor();
  await layout("scenario manager");
  await click("Start Sandbox");
  await click("Sandbox Controls");
  await p.getByText("Simulation settings", { exact: true }).click();
  await p.getByText("Finance modifiers", { exact: true }).click();
  await input("unlimited").check();
  await click("Apply settings");
  assert.equal(
    await p.evaluate(
      async () =>
        (await (await import("/play/studio-empire/saves.js")).load(4)).rules
          .unlimited,
    ),
    true,
  );
  await p.locator('button[data-action="sandboxControlsTab"][data-id="talent"]').click();
  await input("editTalent").selectOption("0");
  await p.locator("#professional [name=title]").fill("A & B");
  await click("Update talent");
  await p.getByText("New competing studio", { exact: true }).click();
  await p
    .locator("[data-action=sbStudio] [name=title]")
    .first()
    .fill("Studio <North>");
  await click("Create studio");
  await layout("custom studios");
  await click("+1 week");
  await click("Release Calendar");
  await p.getByText("Studio <North>", { exact: true }).first().waitFor();
  await input("filter").selectOption("Festival");
  assert.equal(await p.locator("#schedule tbody tr:visible").count(), 10);
  await click("Industry Events");
  await click("Records & Statistics");
  await input("yearFilter").selectOption("0");
  await layout("annual statistics");
  await click("Talent");
  await click("A & B");
  await layout("talent profiles");
  await p.evaluate(() => localStorage.setItem("studio-empire:v1:1", "invalid"));
  await p.reload();
  await p
    .getByText("Unreadable Career save 1", { exact: false })
    .first()
    .waitFor();
  await click("Load");
  await click("Sandbox Controls");
  assert.deepEqual(errors, []);
  console.log(
    "Mobile presets, editors, event filters and damaged slot recovery passed",
  );
} finally {
  await browser.close();
}
