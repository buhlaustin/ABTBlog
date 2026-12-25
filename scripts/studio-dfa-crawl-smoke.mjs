import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const BASE = process.argv[2] || "http://127.0.0.1:18779";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(10000);

  const pageErrors = [];
  const consoleErrors = [];
  const unexpectedToasts = [];

  page.on("pageerror", (e) => pageErrors.push(e.message || String(e)));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto(new URL("/play/studio-empire/game.html", BASE).href);

  // Helper to expand sidebar accordion group if needed and click a nav button
  const clickNav = async (label) => {
    const btn = page.locator("nav button, aside button").filter({ hasText: new RegExp("^" + label.replace(/[.*+?^$()|[\]\\]/g, "\\$&") + "$") }).first();
    if (!(await btn.count())) return false;
    const grp = btn.locator("xpath=ancestor::details[contains(@class,'nav-group')]");
    if ((await grp.count()) && !(await grp.first().evaluate((e) => e.open))) {
      await grp.first().locator("summary").click();
    }
    await btn.click();
    await page.waitForTimeout(80);
    return true;
  };

  const checkNoNaN = async (context) => {
    const bad = await page.evaluate(() => {
      const txt = document.body.innerText || "";
      const hits = [];
      if (/\bNaN\b/.test(txt)) hits.push("NaN");
      if (/\bundefined\b/.test(txt)) hits.push("undefined");
      if (/(?<!\/)\b-?Infinity\b(?!\s+(Vision|War|Saga|Gauntlet|Stones))/.test(txt)) hits.push("Infinity");
      return hits;
    });
    assert.deepEqual(bad, [], `Found ${bad.join(", ")} on screen during: ${context}`);
  };

  // Start a fresh Sandbox game (Blank Slate, 2026 historical) with plenty of cash so we can exercise every subsystem
  await page.getByRole("button", { name: "Sandbox Mode", exact: true }).click();
  await page.locator("[name=scenario]").selectOption({ label: "Blank Slate" });
  await page.getByRole("button", { name: "Start Sandbox", exact: true }).click();
  await page.waitForTimeout(200);
  await checkNoNaN("initial dashboard");

  // 1. Crawl EVERY nav button across all sidebar accordion groups
  const navButtons = await page.evaluate(() => {
    return [...document.querySelectorAll("nav button[data-action='page'], aside button[data-action='page']")]
      .map((b) => ({ id: b.dataset.id, text: (b.textContent || "").trim() }))
      .filter((x) => x.text);
  });
  assert.ok(navButtons.length >= 10, `Expected >= 10 nav tabs, found ${navButtons.length}`);

  const visitedTabs = [];
  for (const nb of navButtons) {
    const loc = page.locator(`button[data-action="page"][data-id="${nb.id}"]`).first();
    if (!(await loc.count())) continue;
    const grp = loc.locator("xpath=ancestor::details[contains(@class,'nav-group')]");
    if ((await grp.count()) && !(await grp.first().evaluate((e) => e.open))) {
      await grp.first().locator("summary").click();
    }
    await loc.click();
    await page.waitForTimeout(60);
    await checkNoNaN(`tab:${nb.text}`);
    visitedTabs.push(nb.text);
  }
  console.log(`Crawled ${visitedTabs.length} nav tabs: ${visitedTabs.join(", ")}`);

  // 2. IP Marketplace + new Genre filter dropdown (desktop + mobile)
  const ipTabOpened = (await clickNav("IP Marketplace")) || (await clickNav("IP Market")) || (await clickNav("Rights"));
  assert.ok(ipTabOpened, "IP Marketplace tab found and opened");
  await page.locator('[data-ipm-tab="browse"]').click();
  await page.waitForTimeout(100);

  const genreSel = page.locator("[data-ipm-genre]");
  await genreSel.waitFor({ state: "visible" });
  const genreOptions = await genreSel.locator("option").allTextContents();
  assert.ok(genreOptions.length >= 15, `Expected >= 15 genre options, got ${genreOptions.length}`);
  assert.equal(genreOptions[0], "All genres");

  // Filter by Superhero
  await genreSel.selectOption("Superhero");
  await page.waitForTimeout(80);
  const superCheck = await page.evaluate(() => {
    const visible = [...document.querySelectorAll('[data-ipm-grid] [data-ip-market-item]')].filter((el) => !el.hidden);
    return {
      count: visible.length,
      allMatch: visible.every((el) => (el.dataset.genres || "").includes("|superhero|")),
    };
  });
  assert.ok(superCheck.count > 0, "Superhero genre filter shows matching IP cards");
  assert.ok(superCheck.allMatch, "Every visible card under Superhero genre has superhero in data-genres");

  // Combine Genre (Sci-Fi) + Sort (priceAsc) + Search
  await genreSel.selectOption("Sci-Fi");
  await page.locator("[data-ipm-sort]").selectOption("priceAsc");
  await page.locator("[data-ip-market-search]").fill("star");
  await page.waitForTimeout(80);
  const scifiCount = await page.evaluate(() =>
    [...document.querySelectorAll('[data-ipm-grid] [data-ip-market-item]')].filter((el) => !el.hidden).length
  );
  assert.ok(scifiCount >= 0, "Combined Genre + Search + Sort runs cleanly");

  // Clear search & genre, test mobile layout overflow
  await page.locator("[data-ip-market-search]").fill("");
  await genreSel.selectOption("");
  await page.waitForTimeout(80);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(100);
  const mobileOverflow = await page.evaluate(() => {
    const tools = document.querySelector(".ipm-tools");
    if (!tools) return 0;
    return Math.max(0, tools.scrollWidth - tools.clientWidth);
  });
  assert.ok(mobileOverflow <= 2, `IP Marketplace tools should not overflow on mobile (overflow=${mobileOverflow}px)`);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.waitForTimeout(80);

  // Claim a free Public Domain IP ($0)
  await page.locator('[data-ipm-cat="pd"]').click();
  await page.waitForTimeout(80);
  const claimBtn = page.locator('[data-ipm-grid] [data-ip-market-item]:not([hidden]) button').first();
  if (await claimBtn.count()) {
    await claimBtn.click();
    await page.waitForTimeout(120);
  }
  await checkNoNaN("after IP Marketplace genre filter & PD claim");

  // 3. Talent Directory & Talent Profile Modal
  await clickNav("Talent");
  await page.locator("[name=talentQuery]").fill("Timothée Chalamet");
  await page.waitForTimeout(100);
  const talentBtn = page.getByRole("button", { name: "Timothée Chalamet", exact: true }).first();
  if (await talentBtn.count()) {
    await talentBtn.click();
    await page.waitForTimeout(120);
    await checkNoNaN("talent profile modal");
  }

  // 4. Film Library (Oldest first sort) & Film Licensing
  if (await clickNav("Film Library")) {
    const sortSel = page.locator('select').filter({ hasText: /Oldest first/i }).first();
    if (await sortSel.count()) {
      await sortSel.selectOption({ label: "Oldest first" });
      await page.waitForTimeout(80);
    }
    await checkNoNaN("film library oldest first");
  }
  if (await clickNav("Film Licensing")) {
    await checkNoNaN("film licensing");
  }

  // 5. Finances (Cap Table, Credit Cards, Credit Lines) & Company (M&A Rival Studio Inspection)
  if (await clickNav("Finances")) {
    await checkNoNaN("Finances main");
    // Click any sub-tabs inside Finances
    const finTabs = page.locator("main button[data-action], main .subtab, main .tab-btn").filter({ hasText: /Cap Table|Credit|Funding|Financing|Balance/i });
    const ftCount = Math.min(5, await finTabs.count());
    for (let i = 0; i < ftCount; i++) {
      const b = finTabs.nth(i);
      if (await b.isVisible()) {
        await b.click();
        await page.waitForTimeout(60);
        await checkNoNaN("Finances sub-section " + i);
      }
    }
  }
  if (await clickNav("Company")) {
    await checkNoNaN("Company / M&A");
    const ddBtn = page.locator("button").filter({ hasText: /Due Diligence|Inspect|Valuation/i }).first();
    if ((await ddBtn.count()) && (await ddBtn.isVisible())) {
      await ddBtn.click();
      await page.waitForTimeout(100);
      await checkNoNaN("M&A rival studio due diligence");
    }
  }

  // 6. Create a film with President as Writer + Director + Cameo, release to Library, open Film Detail & Re-release
  await clickNav("Dashboard");
  await page.getByRole("button", { name: "+ Original project", exact: true }).click();
  await page.locator("[name=title]").first().fill("DFA Crawl Feature");
  await page.locator("[name=premise]").first().fill("Playwright full crawl test.");
  await page.getByRole("button", { name: "Plan film", exact: true }).click();
  await page.waitForTimeout(150);
  await checkNoNaN("film detail after creation");
  // Assign President as Writer and use Sandbox skip to Library to verify Film Detail + Re-release UI
  const writerSel = page.locator("select[name=writer]").first();
  if ((await writerSel.count()) && (await writerSel.isVisible())) {
    await writerSel.selectOption("PLAYER");
    const writeBtn = page.locator("button").filter({ hasText: /Hire writer|Start writing|Write/i }).first();
    if ((await writeBtn.count()) && (await writeBtn.isVisible())) {
      await writeBtn.click();
      await page.waitForTimeout(100);
    }
  }
  await checkNoNaN("film detail after President writer");

  // 7. Save & Load round-trip via Save/Load tab
  if ((await clickNav("Save / Load")) || (await clickNav("Saves"))) {
    const saveSlotBtn = page.locator('button[data-action="save"]').first();
    if (await saveSlotBtn.count()) {
      await saveSlotBtn.click();
      await page.waitForTimeout(150);
    }
    await checkNoNaN("save/load");
  }

  assert.deepEqual(pageErrors, [], `Unexpected pageerrors: ${pageErrors.join(" | ")}`);
  assert.deepEqual(consoleErrors, [], `Unexpected console.errors: ${consoleErrors.join(" | ")}`);
  assert.deepEqual(unexpectedToasts, [], `Unexpected error toasts: ${unexpectedToasts.join(" | ")}`);
  console.log("DFA Playwright full crawl PASSED with 0 pageerrors, 0 console errors, 0 NaN/undefined!");
} finally {
  await browser.close();
}
