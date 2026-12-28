/**
 * Capture Finances → Overview sub-tab screenshots at 1280×800 and 1400×900.
 * Usage: node scripts/studio-finance-overview-ui-screenshots.mjs [baseUrl] [outDir]
 */
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const baseUrl = process.argv[2] || "http://localhost:3000";
const outDir = process.argv[3] || "/opt/cursor/artifacts";
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});

const VIEWPORTS = [
  { width: 1280, height: 800, tag: "1280x800" },
  { width: 1400, height: 900, tag: "1400x900" },
];

const TABS = [
  { id: "balance", name: "Balance Sheet", file: "balance" },
  { id: "commitments", name: "Commitments & Valuation", file: "commitments" },
  { id: "loans", name: "Loans & Credit", file: "loans" },
  { id: "ledger", name: "Ledger", file: "ledger" },
];

async function prepareGame(p) {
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
  const form = p.locator('form[data-action="new"]');
  await form.locator('input[name="year"]').fill("2016");
  await form.locator('select[name="timeline"]').selectOption("historical");
  await click("Open studio →");

  await p.evaluate(async () => {
    const { load, save } = await import("/play/studio-empire/saves.js");
    const { command } = await import("/play/studio-empire/engine.js");
    let s = await load(0);
    s.cash = 250000;
    for (let i = 0; i < 30; i++) {
      s.ledger.push([s.week + i, "Theatrical", 250 + i * 10, 0]);
    }
    s.ledger.push([s.week, "Credit draw", 3100, 0]);
    s.cash += 3100;
    s.debt = (s.debt || 0) + 3100;
    s.drawn = (s.drawn || 0) + 3100;
    s = command(s, "advance", { weeks: 4 });
    await save(0, s);
  });

  await p.reload();
  const header = p.locator("header span").first();
  const loadBtn = p.getByRole("button", { name: "Load", exact: true }).first();
  await header.or(loadBtn).waitFor();
  if (await loadBtn.isVisible()) await loadBtn.click();
  await header.waitFor();
  await click("Finances");
  return { click };
}

async function measureOverflow(p) {
  return p.evaluate(() => {
    const desk = document.querySelector("main.desk");
    const root = document.querySelector(".fin-overview") || desk || document.body;
    const scrollWidth = root.scrollWidth;
    const clientWidth = root.clientWidth;
    const clipped = [...root.querySelectorAll("button, .stats b, .stats small, th, td, h3")].filter((el) => {
      const r = el.getBoundingClientRect();
      const parent = el.closest(".fin-overview") || desk || document.body;
      const pr = parent.getBoundingClientRect();
      return r.right > pr.right + 1 || r.left < pr.left - 1;
    }).length;
    return {
      scrollWidth,
      clientWidth,
      overflow: scrollWidth > clientWidth + 1,
      clipped,
    };
  });
}

try {
  for (const vp of VIEWPORTS) {
    const p = await browser.newPage({ viewport: vp });
    p.setDefaultTimeout(20000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const { click } = await prepareGame(p);

    for (const tab of TABS) {
      await p.locator(`button[data-action="financeOverviewTab"][data-id="${tab.id}"]`).click();
      await p.waitForTimeout(120);
      const sub = await p.locator(".fin-overview").getAttribute("data-finance-overview-sub");
      assert.equal(sub, tab.id, `${vp.tag} active sub-tab should be ${tab.id}`);

      if (tab.id === "ledger") {
        const next = p.locator('button[data-action="ledgerPage"]').first();
        if (await next.count()) {
          await next.click();
          await p.waitForTimeout(80);
          const still = await p.locator(".fin-overview").getAttribute("data-finance-overview-sub");
          assert.equal(still, "ledger", `${vp.tag} ledger paging must stay on Ledger`);
        }
      }

      const metrics = await measureOverflow(p);
      assert.equal(metrics.overflow, false, `${vp.tag} ${tab.name}: horizontal overflow ${metrics.scrollWidth}>${metrics.clientWidth}`);
      assert.equal(metrics.clipped, 0, `${vp.tag} ${tab.name}: clipped elements ${metrics.clipped}`);

      const file = path.join(outDir, `finances-overview-${tab.file}-${vp.tag}.png`);
      await p.locator(".fin-overview").screenshot({ path: file });
      console.log("saved", file, metrics);
    }

    // Re-render persistence: leave Overview via Cap Table, return, same sub-tab.
    await p.locator('button[data-action="financeOverviewTab"][data-id="loans"]').click();
    await click("Cap Table & Startup");
    await click("Overview");
    const after = await p.locator(".fin-overview").getAttribute("data-finance-overview-sub");
    assert.equal(after, "loans", `${vp.tag} sub-tab should persist across Finances re-renders`);

    assert.deepEqual(errors, [], `${vp.tag} console errors: ${errors.join("; ")}`);
    await p.close();
  }
  console.log("Finances Overview screenshots captured for all 4 sub-tabs at 1280x800 and 1400x900");
} finally {
  await browser.close();
}
