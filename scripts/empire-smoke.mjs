import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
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
  await click("Sandbox Mode");
  await input("scenario").selectOption({ label: "Instant Producer" });
  await input("cash").fill("150000");
  await p.getByText("Empire modifiers", { exact: true }).click();
  await input("openStreaming").check();
  await input("producer").fill("Jordan Lee");
  await input("studio").fill("Pine & Lake Pictures");
  await input("year").fill("2026");
  await click("Start Sandbox");
  assert.match(
    await p.locator(".desk header").innerText(),
    /January 2026 · W01/,
  );
  await click("Company");
  await p.locator("summary").filter({ hasText: / · \$/ }).first().click();
  await click("Secure rights");
  assert.equal((await read(4)).empire.ips[0].deal, "Purchase");
  await click("Executives");
  const president = p.locator(".exec-president");
  assert.equal(await president.locator("strong").innerText(), "Jordan Lee");
  assert.equal(
    await president.locator("span").innerText(),
    "President, Pine & Lake Pictures",
  );
  assert.equal(await p.locator(".exec-seats button").count(), 11);
  const cards = p.locator(".exec-profile");
  assert.equal(await cards.count(), 5);
  const first = await cards.first().getAttribute("data-executive");
  await click("Next");
  assert.equal(await cards.count(), 5);
  assert.notEqual(await cards.first().getAttribute("data-executive"), first);
  await click("Previous");
  await input("execSort").selectOption("Lowest salary");
  await p.locator('[data-id="Marketing"][data-action="department"]').click();
  const hire = Number(await cards.first().getAttribute("data-executive"));
  await click("Hire");
  const hired = (await read(4)).empire.staff[hire];
  assert.ok(hired.hired);
  assert.equal(hired.role, "Marketing");
  assert.equal(await p.locator(".incumbent").count(), 1);
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await click("Streaming");
  await click("Invest $25M");
  await click("+4 weeks");
  assert.ok((await read(4)).empire.service.subs);
  await click("IP Marketplace");
  await p.locator("summary").filter({ hasText: "Purchase" }).first().click();
  await click("Develop adaptation");
  await input("title").fill("Storm Season");
  await input("premise").fill("A shared secret");
  await click("Plan film");
  await input("format").selectOption("Series");
  await click("Order original");
  await input("price").fill("500");
  await click("Hire writer");
  await click("Approve screenplay");
  await click("Finish cut");
  await click("Book release");
  await click("+4 weeks");
  assert.equal((await read(4)).films[0].stage, "Library");
  await click("End series");
  assert.equal((await read(4)).films[0].ended, true);
  await click("Company");
  await click("Annual Reports");
  await click("Set target");
  assert.equal((await read(4)).empire.goals.Revenue, 10);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    375,
  );
  assert.deepEqual(errors, []);
  console.log("Mobile company workflow passed");
} finally {
  await browser.close();
}
