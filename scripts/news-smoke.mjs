import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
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
  const input = (k) => p.locator('[name="' + k + '"]').first();
  await click("Open studio →");
  await click("Contracts");
  await p.getByText("New agreement", { exact: true }).click();
  await input("base").fill("2200");
  await click("Draft agreement");
  await click("Submit offer");
  await click("Industry News");
  const story = p.locator(".front .link");
  const headline = await story.innerText();
  await p.locator(".front .flash").waitFor();
  await input("paperSection").selectOption("Analysis");
  assert.equal(await story.count(), 0);
  await input("paperSection").selectOption("Talent");
  assert.equal(await story.innerText(), headline);
  await click("+1 week");
  await click("← Previous week");
  assert.equal(await story.innerText(), headline);
  await click("All editions");
  await input("archive").fill(headline);
  const result = p.locator("#archive .link");
  assert.equal(await result.count(), 1);
  await result.first().click();
  assert.equal(await p.locator("article h2").innerText(), headline);
  assert.ok((await p.locator("article p").count()) >= 2);
  await p.locator("article button").first().click();
  assert.ok((await p.locator(".paper").innerText()).includes(headline));
  assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await click("Open actor profile");
  await p.getByText("Negotiate agreement", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Weekly editions, breaking lead, filters, archive search, article and talent navigation passed",
  );
} finally {
  await browser.close();
}
