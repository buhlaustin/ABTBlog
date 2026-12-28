/**
 * Capture Executives sub-tab screenshots at 1280×800 and 1400×900.
 * Usage: node scripts/studio-executives-subtabs-screenshots.mjs [baseUrl] [outDir]
 */
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const baseUrl = process.argv[2] || "http://localhost:3000";
const outDir = process.argv[3] || "/opt/cursor/artifacts";
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});

const VIEWPORTS = [
  { width: 1280, height: 800, tag: "1280x800" },
  { width: 1400, height: 900, tag: "1400x900" },
];

const TABS = [
  { name: "Org Chart & Recruiting", file: "org" },
  { name: "Subsidiary Leadership", file: "subsidiary" },
  { name: "Full Roster", file: "roster" },
  { name: "Compensation & Equity", file: "comp" },
  { name: "Sandbox Creator", file: "sandbox" },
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
  await click("Sandbox Mode");
  await p.locator('form[data-action="new"] select[name="scenario"]').selectOption({ label: "Unlimited Hollywood" });
  await click("Start Sandbox");

  await p.evaluate(async () => {
    const { load, save } = await import("/play/studio-empire/saves.js");
    const { command } = await import("/play/studio-empire/engine.js");
    const { initExecSuite } = await import("/play/studio-empire/executives-p4c.js");
    let s = await load(4);
    s.cash = 5000000;
    for (const name of ["North Label", "South Label", "East Label", "West Label", "Central Label"]) {
      s = command(s, "createSubsidiary", { name, kind: "Imprint" });
    }
    initExecSuite(s);
    const cfo = s.execSuite.candidates.find((c) => c.role === "CFO");
    if (cfo) s = command(s, "hireExecutive", { candidateId: cfo.id, role: "CFO", signingBonus: 0 });
    const port = s.execSuite.candidates.find((c) => c.role === "President, Portfolio Companies");
    if (port) s = command(s, "hireExecutive", { candidateId: port.id, role: "President, Portfolio Companies", signingBonus: 0 });
    await save(4, s);
  });

  await p.reload();
  const header = p.locator("header span").first();
  const loadBtn = p.getByRole("button", { name: "Load", exact: true }).first();
  await header.or(loadBtn).waitFor();
  if (await loadBtn.isVisible()) await loadBtn.click();
  await header.waitFor();
  await click("Company");
  await click("Executives");
  return { click };
}

async function measureOverflow(p) {
  return p.evaluate(() => {
    const desk = document.querySelector("main.desk");
    const panel = document.querySelector(".exec-panel") || desk;
    const root = panel || document.body;
    const scrollWidth = root.scrollWidth;
    const clientWidth = root.clientWidth;
    const clipped = [...root.querySelectorAll("button, .exec-sub-tabs button, .seat-actions button")].filter((el) => {
      const r = el.getBoundingClientRect();
      const parent = el.closest(".exec-panel") || desk || document.body;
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

async function captureViewport(vp) {
  const p = await browser.newPage({ viewport: vp });
  p.setDefaultTimeout(20000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  await prepareGame(p);
  const results = [];

  for (const tab of TABS) {
    await p.locator(".exec-sub-tabs").getByRole("tab", { name: tab.name, exact: true }).click();
    await p.waitForTimeout(250);

    if (tab.file === "subsidiary") {
      const details = p.locator("details.subsidiary-leadership").first();
      if ((await details.count()) && !(await details.evaluate((e) => e.open))) {
        await details.locator("summary").click();
        await p.waitForTimeout(150);
      }
      const selectBtn = p.getByRole("button", { name: "Select Candidate" }).first();
      if (await selectBtn.count()) {
        await selectBtn.click();
        await p.waitForTimeout(200);
      }
    }

    const metrics = await measureOverflow(p);
    assert.equal(metrics.overflow, false, vp.tag + " " + tab.file + ": horizontal overflow");
    assert.equal(metrics.clipped, 0, vp.tag + " " + tab.file + ": clipped controls " + metrics.clipped);

    const trunc = await p.evaluate(() => {
      const root = document.querySelector(".exec-panel");
      if (!root) return [];
      return [...root.querySelectorAll("button, th, td, .exec-kpi b, .exec-kpi small, .exec-seat-top strong")]
        .map((el) => (el.textContent || "").replace(/\s+/g, " ").trim())
        .filter((t) => t.includes("…") || /\w\.\.\.$/.test(t));
    });
    assert.deepEqual(trunc, [], vp.tag + " " + tab.file + ": truncated text " + JSON.stringify(trunc));

    const file = path.join(outDir, `exec-${tab.file}-${vp.tag}.png`);
    await p.locator(".exec-panel").screenshot({ path: file });
    results.push({ file, metrics, tab: tab.file });
    console.log("saved", file, metrics);
  }

  assert.deepEqual(errors, [], vp.tag + " console errors: " + errors.join("; "));
  await p.close();
  return results;
}

try {
  for (const vp of VIEWPORTS) {
    await captureViewport(vp);
  }
  console.log("Executives UI screenshots captured OK");
} finally {
  await browser.close();
}
