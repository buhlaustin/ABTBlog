/**
 * Capture Wealth & Compensation sub-tab screenshots at 1280×800.
 * Usage: node scripts/studio-wealth-compensation.visual.mjs [baseUrl] [outDir]
 */
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const baseUrl = process.argv[2] || "http://localhost:8765";
const outDir = process.argv[3] || "/opt/cursor/artifacts";
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/local/bin/google-chrome",
});

const VIEWS = [
  { tab: "Summary", file: "summary" },
  { tab: "Compensation", file: "compensation" },
  { tab: "Credit & Loans", file: "credit-overview", credit: "Overview" },
  { tab: "Credit & Loans", file: "credit-borrow", credit: "Borrow" },
  { tab: "Credit & Loans", file: "credit-loans", credit: "Active Loans" },
  { tab: "Credit & Loans", file: "credit-fund", credit: "Fund Studio" },
  { tab: "Personal Ledger", file: "ledger" },
  { tab: "Credited Work", file: "credited" },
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

  await p.goto(new URL("/game.html", baseUrl).href);
  await click("Sandbox Mode");
  await p.locator('form[data-action="new"] select[name="scenario"]').selectOption({ label: "Unlimited Hollywood" });
  await click("Start Sandbox");

  await p.evaluate(async () => {
    const { load, save } = await import("/saves.js");
    const { command } = await import("/engine.js");
    const { initCareer } = await import("/career.js");
    let s = await load(4);
    s.cash = 8_000_000;
    s.career.personalWealth = 2500;
    s = command(s, "launchIPO", { ticker: "WLT", floatPct: 18 });
    s = command(s, "executeFounderSale", { pct: 4 });
    s.career.personalWealth = Math.max(s.career.personalWealth || 0, 1800);
    s = command(s, "takeTermLoan", { product: "starter", amount: 12, term: 104 });
    s = command(s, "takeTermLoan", { product: "personal", amount: 40, term: 156 });
    s = command(s, "drawPersonalLine", { amount: 8 });
    s = command(s, "chargePersonalCard", { amount: 1.5 });
    s.career.personalWealth = Math.max(s.career.personalWealth || 0, 80);
    try {
      s = command(s, "buyPersonalAsset", { id: "starter-investment-condo", finance: "mortgage", term: 1560 });
    } catch {
      s.career.personalWealth = 40;
      s = command(s, "buyPersonalAsset", { id: "starter-investment-condo", finance: "mortgage", term: 1560 });
    }
    initCareer(s);
    s.career.earningsLog.push({
      week: s.week || 0,
      role: "Director",
      amount: 220,
      source: "Harbor Lights · Director fee",
      bucket: "directing",
      filmId: 1,
      projectTitle: "Harbor Lights",
    });
    await save(4, s);
  });

  await p.reload();
  const header = p.locator("header span").first();
  const loadBtn = p.getByRole("button", { name: "Load", exact: true }).first();
  await header.or(loadBtn).waitFor();
  if (await loadBtn.isVisible()) await loadBtn.click();
  await header.waitFor();
  await click("Company");
  await click("Personal Career");
  await p.getByRole("tab", { name: "Wealth & Compensation", exact: true }).click();
  return { click };
}

async function measure(p) {
  return p.evaluate(() => {
    const desk = document.querySelector("main.desk") || document.body;
    const overflow = desk.scrollWidth > desk.clientWidth + 2 || document.documentElement.scrollWidth > window.innerWidth + 2;
    const buttons = [...document.querySelectorAll(".pc-loan-actions button")];
    const misaligned = buttons.filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width < 8 || r.height < 8;
    }).length;
    const rawK = [...document.querySelectorAll(".pc-field input[name='amount']")].some((el) => /\.\d{2,}/.test(el.value));
    return { overflow, misaligned, rawK, scrollWidth: desk.scrollWidth, clientWidth: desk.clientWidth };
  });
}

const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.setDefaultTimeout(25000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error" && !/favicon\.ico/.test(m.text()) && !/404/.test(m.text())) errors.push(m.text());
});

try {
  await prepareGame(page);
  for (const view of VIEWS) {
    await page.locator(".wealth-sub-tabs").getByRole("tab", { name: view.tab, exact: true }).click();
    if (view.credit) {
      await page.locator(".credit-sub-tabs").getByRole("tab", { name: view.credit, exact: true }).click();
    }
    await page.waitForTimeout(200);
    const metrics = await measure(page);
    assert.equal(metrics.overflow, false, view.file + " horizontal overflow " + JSON.stringify(metrics));
    assert.equal(metrics.misaligned, 0, view.file + " misaligned loan buttons");
    assert.equal(metrics.rawK, false, view.file + " raw decimal dollar inputs");
    const file = path.join(outDir, "wealth-" + view.file + "-1280x800.png");
    await page.screenshot({ path: file, fullPage: false });
    console.log("saved", file, metrics);
  }
  assert.deepEqual(errors, [], "console errors: " + errors.join("; "));
  console.log("Wealth UI screenshots captured OK");
} finally {
  await browser.close();
}
