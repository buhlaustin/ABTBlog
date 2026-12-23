import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const context = await browser.newContext();
  const url = new URL(
    "/play/studio-empire/game.html",
    process.argv[2] || "http://localhost:3000",
  ).href;
  const errors = [];
  async function tab() {
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    page.setDefaultTimeout(4000);
    await page.goto(url);
    return page;
  }
  // Sidebar groups start collapsed (accordion): expand the group holding a nav button before clicking it.
  const openNavFor = async (btn) => {
    if (!(await btn.count())) return;
    const grp = btn.locator("xpath=ancestor::details[contains(@class,'nav-group')]");
    if ((await grp.count()) && !(await grp.first().evaluate((e) => e.open))) {
      await grp.first().locator("summary").click();
    }
  };
  const click = async (p, name) => {
    const vis = p.getByRole("button", { name, exact: true }).first();
    const b = p.getByRole("button", { name, exact: true, includeHidden: true }).first();
    await b.waitFor({ state: "attached" });
    if (await vis.isVisible()) return vis.click();
    await openNavFor(b);
    return b.click();
  };
  const first = await tab();
  await click(first, "Open studio →");
  const other = await tab();
  await click(other, "Load");
  await click(first, "+4 weeks");
  await click(other, "+1 week");
  const week = (p, i) =>
    p.evaluate(
      async (i) =>
        (await (await import("/play/studio-empire/saves.js")).load(i)).week,
      i,
    );
  assert.equal(
    await week(first, 0),
    4,
    "stale tab replaced the newer autosave",
  );
  await other.getByText(/changed in another tab/).waitFor();
  await click(other, "Saved games");
  await click(other, "Save");
  assert.equal(await week(other, 1), 1);
  assert.equal(await week(first, 0), 4);
  await first.evaluate(() =>
    localStorage.setItem(
      "studio-empire:v1:2",
      JSON.stringify({ version: 2, films: [], ledger: [], people: [] }),
    ),
  );
  await first.reload();
  await first
    .getByText(/Unreadable Career save 2/)
    .first()
    .waitFor();
  await click(first, "Load");
  assert.equal(await week(first, 0), 4);
  // A pre-IndexedDB slot must migrate at startup without player action.
  await first.evaluate(async () => {
    const { load } = await import("./saves.js");
    const legacy = await load(0);
    legacy.studio = "Legacy library";
    delete legacy.empire;
    localStorage.setItem("studio-empire:v1:3", JSON.stringify(legacy));
  });
  await first.reload();
  await first
    .getByText(/Legacy library/)
    .first()
    .waitFor();
  assert.equal(
    await first.evaluate(() => localStorage.getItem("studio-empire:v1:3")),
    null,
  );
  await first.reload();
  assert.equal(await week(first, 3), 4);
  const history = await first.evaluate(async () => {
    const { create } = await import("./world.js");
    const { command } = await import("./engine.js");
    const { save, load } = await import("./saves.js");
    let s = create(
      {
        studio: "Archive",
        producer: "Lee",
        year: 1990,
        level: 1,
        cash: 200000,
      },
      42,
    );
    while (s.week < 2600) {
      if (s.bankrupt) throw Error("Unexpected closure");
      s = command(s, "advance", { weeks: Math.min(103, 2600 - s.week) });
    }
    const json = JSON.stringify(s);
    await save(3, s);
    const restored = await load(3);
    const company = restored.companies.find((c) => c.awards?.length);
    const award = company.awards[0];
    return {
      years: restored.empire.reports.length,
      articles: restored.press.items.length,
      expired: restored.markets.some((m) => m.end <= restored.week),
      shared: restored.competition[-award.film - 1].awards.includes(award),
      bytes: json.length,
      identical: JSON.stringify(restored) === json,
    };
  });
  assert.equal(history.years, 50);
  assert.ok(history.articles > 500);
  assert.ok(
    history.shared && history.identical && !history.expired,
    JSON.stringify(history),
  );
  await first.reload();
  assert.equal(await week(first, 3), 2600);
  console.log("Migrated legacy slot and round-tripped 50 years", history);
  assert.deepEqual(errors, []);
  console.log(
    "Cross-tab autosave protection, manual recovery and partial save rejection passed",
  );
  const { checkCurrency } = await import("./studio-currency-smoke.mjs");
  await checkCurrency(chromium);
} finally {
  await browser.close();
}
