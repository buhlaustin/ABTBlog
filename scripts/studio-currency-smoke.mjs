// Browser regression for Studio Empire currency presentation.
import assert from "node:assert/strict";
export async function checkCurrency(chromium) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    page.on("dialog", (d) => d.accept());
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const url = new URL(
      "/play/studio-empire/game.html",
      process.argv[2] || "http://localhost:3000",
    ).href;
    await page.goto(url);
    const enterStudio = async () => {
      const header = page.locator("header span").first();
      const load = page
        .getByRole("button", { name: "Load", exact: true })
        .first();
      await header.or(load).waitFor();
      if (await load.isVisible()) await load.click();
      await header.waitFor();
    };
    const preview = (input) =>
      input.locator("xpath=following-sibling::*[1]").textContent();
    const type = async (input, value) => {
      await input.fill(value);
      await input.dispatchEvent("input");
      return preview(input);
    };

    // Setup: label names the thousands unit and the preview shows dollars.
    const capital = page.locator("input[name=cash]");
    assert.match(
      await capital.locator("xpath=..").textContent(),
      /Capital \(\$K, thousands\)/,
    );
    assert.equal(await preview(capital), "= $10,000,000 · $10M");
    assert.equal(await type(capital, "50000"), "= $50,000,000 · $50M");
    assert.equal(await type(capital, "1500"), "= $1,500,000 · $1.5M");
    await type(capital, "10000");
    await page.getByRole("button", { name: "Open studio →" }).click();

    // Seed presentation edge cases without touching simulation rules.
    const seeded = await page.evaluate(async () => {
      const { load, save } = await import("/play/studio-empire/saves.js");
      const s = await load(0);
      s.cash = 50000;
      s.ledger.push(
        [s.week, "Currency income", 2923706, 0],
        [s.week, "Currency cost", -1500, 0],
        [s.week, "Currency zero", 0, 0],
      );
      await save(0, s);
      return JSON.stringify({ cash: s.cash, ledger: s.ledger });
    });
    await page.reload();
    await enterStudio();
    assert.match(
      await page.locator("header span").first().textContent(),
      /^\$50M/,
    );

    const nav = async (name) => {
      const nb = page
        .locator("aside")
        .getByRole("button", { name, exact: true, includeHidden: true })
        .first();
      const grp = nb.locator("xpath=ancestor::details[contains(@class,'nav-group')]");
      if ((await nb.count()) && (await grp.count()) && !(await grp.first().evaluate((e) => e.open)))
        await grp.first().locator("summary").click();
      await nb.click();
      await page.waitForTimeout(150);
    };
    await nav("Finances");
    const financeTab = (id) =>
      page.locator(`button[data-action="financeOverviewTab"][data-id="${id}"]`).click();
    await financeTab("ledger");
    const ledger = page.locator("main section", { hasText: "Ledger" });
    const rows = await ledger.locator("tbody tr").allInnerTexts();
    const amount = (label) =>
      rows
        .find((r) => r.includes(label))
        .split("\t")
        .at(-1)
        .trim();
    assert.equal(amount("Currency income"), "+$2,923,706,000");
    assert.equal(amount("Currency cost"), "-$1,500,000");
    assert.equal(amount("Currency zero"), "$0");
    await financeTab("loans");
    const loan = page.locator("form[data-action=borrow] input[name=amount]");
    assert.equal(await type(loan, "250000"), "= $250,000,000 · $250M");
    assert.equal(await type(loan, "500"), "= $500,000 · $500K");

    // Every page renders adaptive amounts, never the old $...k style.
    const names = await page.locator("aside nav button").evaluateAll((bs) => bs.map((b) => b.textContent));
    assert.ok(names.length >= 10);
    const checkPage = async (name) => {
      await page.evaluate(() =>
        document.querySelectorAll("main details").forEach((d) => (d.open = true)),
      );
      const text = await page.locator("main").innerText();
      const stray = text
        .split("\n")
        .filter((l) => /\$[\d,.]+k\b|\$k\b|\(\dk\b/.test(l));
      assert.deepEqual(stray, [], name + " still shows $k formatting");
      const labelled = await page
        .locator("label")
        .filter({ hasText: "($K, thousands)" })
        .locator("input")
        .count();
      const previewed = await page.locator("input + .money-preview").count();
      assert.equal(
        previewed,
        labelled,
        name + " money inputs missing previews",
      );
    };
    for (const name of names.map((n) => n.trim())) {
      await nav(name);
      await checkPage(name);
      if (name === "Finances") {
        for (const id of ["balance", "commitments", "loans", "ledger"]) {
          await financeTab(id);
          await checkPage(name + " " + id);
        }
      }
    }

    // Negative balance displays with a leading minus.
    await page.evaluate(async () => {
      const { load, save } = await import("/play/studio-empire/saves.js");
      const s = await load(0);
      s.cash = -1500;
      await save(0, s);
    });
    await page.reload();
    await enterStudio();
    assert.match(
      await page.locator("header span").first().textContent(),
      /^-\$1\.5M/,
    );

    // Rendering never rewrites saved accounting.
    await page.evaluate(async () => {
      const { load, save } = await import("/play/studio-empire/saves.js");
      const s = await load(0);
      s.cash = 50000;
      await save(0, s);
    });
    const after = await page.evaluate(async () => {
      const { load } = await import("/play/studio-empire/saves.js");
      const s = await load(0);
      return JSON.stringify({ cash: s.cash, ledger: s.ledger });
    });
    assert.equal(after, seeded);
    assert.deepEqual(errors, []);
    console.log(
      "Currency labels, live previews, adaptive pages, exact ledger and save compatibility passed",
    );
  } finally {
    await browser.close();
  }
}
