import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/local/bin/google-chrome",
});
const baseUrl = process.argv[2] || "http://127.0.0.1:4173";

async function runViewport(viewport, label) {
  const p = await browser.newPage({ viewport });
  p.setDefaultTimeout(20000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" && !/favicon\.ico|404 \(File not found\)/i.test(m.text())) errors.push(m.text());
  });
  p.on("response", (r) => {
    if (r.status() >= 400 && !/favicon\.ico/i.test(r.url())) errors.push(r.status() + " " + r.url());
  });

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

  await p.goto(new URL("/play/studio-empire/game.html", baseUrl).href);
  await click("Sandbox Mode");
  await p.locator('form[data-action="new"] select[name="scenario"]').selectOption({ label: "Unlimited Hollywood" });
  await click("Start Sandbox");
  await p.locator("main.desk").waitFor();
  await click("+4 weeks");
  const entertainment = p.locator("details.nav-group").filter({ hasText: "Entertainment" }).first();
  if (!(await entertainment.evaluate((e) => e.open))) await entertainment.locator("summary").click();
  await click("Film Festivals");
  await p.getByRole("tab", { name: /Festival Circuit/ }).waitFor();
  await p.getByRole("tab", { name: /Acquisitions Market/ }).click();
  await p.locator("[data-fest-market]").waitFor();

  const body = await p.locator("main.desk").innerText();
  assert.match(body, /Festival market/i, label + " existing festival page");
  assert.equal(await p.getByRole("button", { name: "Film Festivals", exact: true }).count() > 0, true);
  assert.equal(await p.locator("[data-fest-market]").count(), 1, label + " one marketplace");
  assert.equal(await p.getByRole("heading", { name: /Festival Marketplace/i }).count(), 0);

  const cards = p.locator("[data-fest-item]");
  const total = await cards.count();
  assert.ok(total >= 8, label + " expanded inventory, got " + total);
  const visible = await p.locator("[data-fest-item]:not([hidden])").count();
  assert.ok(visible <= 12, label + " pagination shows a page of cards");

  const firstTitle = await p.locator("[data-fest-item] h4").first().innerText();
  await p.locator("[data-fest-search]").fill(firstTitle.slice(0, 6));
  await p.waitForTimeout(100);
  const searched = await p.locator("[data-fest-item]:not([hidden])").count();
  assert.ok(searched >= 1, label + " search finds a title");
  await p.locator("[data-fest-search]").fill("");
  await p.locator('[data-fest-filter="genre"]').selectOption({ index: 1 });
  await p.locator("[data-fest-affordable]").check();
  await p.locator("[data-fest-affordable]").uncheck();
  await p.locator('[data-fest-filter="genre"]').selectOption("");

  if (await p.locator('[data-fest-page="next"]').isEnabled()) {
    await p.locator('[data-fest-page="next"]').click();
    assert.match(await p.locator("[data-fest-pageinfo]").innerText(), /Page 2/);
    await p.locator('[data-fest-page="prev"]').click();
  }

  const titlesBefore = await p.locator("[data-fest-item] h4").allInnerTexts();
  await p.reload();
  await p.getByRole("button", { name: "Load", exact: true }).first().click();
  await p.locator("main.desk").waitFor();
  const entertainmentReload = p.locator("details.nav-group").filter({ hasText: "Entertainment" }).first();
  if (!(await entertainmentReload.evaluate((e) => e.open))) await entertainmentReload.locator("summary").click();
  await click("Film Festivals");
  await p.getByRole("tab", { name: /Acquisitions Market/ }).click();
  await p.locator("[data-fest-market]").waitFor();
  const titlesAfter = await p.locator("[data-fest-item] h4").allInnerTexts();
  assert.deepEqual(titlesAfter, titlesBefore, label + " reload keeps the same slate");

  await click("Dashboard");
  await click("Film Festivals");
  await p.getByRole("tab", { name: /Acquisitions Market/ }).click();
  const titlesNav = await p.locator("[data-fest-item] h4").allInnerTexts();
  assert.deepEqual(titlesNav, titlesBefore, label + " navigation keeps the same slate");

  const acquireCard = p.locator("[data-fest-item]:not([hidden])").first();
  const boughtTitle = await acquireCard.locator("h4").innerText();
  const acquire = acquireCard.locator('form[data-action="acquire"]');
  await acquire.locator('select[name="rights"]').selectOption({ index: 0 });
  await acquire.locator("button").click();
  const afterBuy = await p.locator("main.desk").innerText();
  assert.match(afterBuy, new RegExp(boughtTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), label + " acquired film opens");
  assert.match(afterBuy, /MARKETING|Festival premiere|acquisition|Sold to|acquires/i, label + " acquisition completes");
  await click("Film Festivals");
  await p.getByRole("tab", { name: /Acquisitions Market/ }).click();
  await p.locator("[data-fest-market]").waitFor();
  const soldCard = p.locator("[data-fest-item]").filter({ hasText: boughtTitle }).first();
  const soldText = await soldCard.innerText();
  assert.match(soldText, /Sold to/i, label + " listing marked sold");
  assert.match(soldText, /Worldwide theatrical|Domestic theatrical|Full film ownership|Streaming rights|Home entertainment/i, label + " rights package recorded");

  assert.deepEqual(errors, [], label + " console/page errors: " + errors.join(" | "));
  await p.close();
}

try {
  await runViewport({ width: 1280, height: 800 }, "desktop");
  await runViewport({ width: 375, height: 812 }, "mobile");
  console.log("festival marketplace smoke passed");
} finally {
  await browser.close();
}
