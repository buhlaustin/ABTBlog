/**
 * Capture Real Estate sub-tab screenshots at 1280×800 and 1400×900.
 * Usage: node scripts/studio-real-estate-ui-screenshots.mjs [baseUrl] [outDir]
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
  { name: "Portfolio", file: "portfolio", setup: "portfolio" },
  { name: "Acquire & Build", file: "acquire", setup: "acquire" },
  { name: "Rival Leasing", file: "leasing", setup: "leasing" },
  { name: "Crews & Overview", file: "crews", setup: "crews" },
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
    s.cash = 5000000;
    s = command(s, "buyRealEstate", { type: "soundstage" });
    const id = s.realEstate.assets[0].id;
    for (let i = 0; i < 4; i++) s = command(s, "upgradeRealEstate", { id });
    s = command(s, "buyRealEstate", { type: "studio_lot" });
    s = command(s, "buyRealEstate", { type: "virtual_production" });
    s = command(s, "buyRealEstate", { type: "vfx_facility" });
    s = command(s, "buyRealEstate", { type: "post_facility" });
    s = command(s, "leaseRealEstate", { type: "indie_micro_stage" });
    s = command(s, "leaseRealEstate", { type: "intl_campus" });
    s = command(s, "toggleLeaseExcess", { enabled: true });
    for (let w = 0; w < 8 && !(s.realEstate.activeRivalLeases?.length > 0); w++) {
      s = command(s, "advance", { weeks: 1 });
    }
    await save(0, s);
  });

  await p.reload();
  const header = p.locator("header span").first();
  const loadBtn = p.getByRole("button", { name: "Load", exact: true }).first();
  await header.or(loadBtn).waitFor();
  if (await loadBtn.isVisible()) await loadBtn.click();
  await header.waitFor();
  await click("Real Estate");
  return { click };
}

async function measureOverflow(p) {
  return p.evaluate(() => {
    const desk = document.querySelector("main.desk");
    const panel = document.querySelector(".re-panel") || desk;
    const root = panel || document.body;
    const scrollWidth = root.scrollWidth;
    const clientWidth = root.clientWidth;
    const clipped = [...root.querySelectorAll("button, .re-max-tier, .re-qty-btn")].filter((el) => {
      const r = el.getBoundingClientRect();
      const parent = el.closest(".re-panel") || desk || document.body;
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

  const { click } = await prepareGame(p);
  const results = [];

  for (const tab of TABS) {
    await p.locator(".re-sub-tabs").getByRole("tab", { name: tab.name, exact: true }).click();
    await p.waitForTimeout(200);

    if (tab.setup === "portfolio") {
      assert.ok((await p.locator(".re-portfolio-toolbar").count()) >= 1, vp.tag + ": portfolio toolbar present");
      assert.ok((await p.locator(".re-type-meta").count()) >= 1, vp.tag + ": facility type subtitle present");
      assert.ok(
        (await p.locator('button[data-action="upgradeAllRealEstate"]').count()) >= 2,
        vp.tag + ": bulk upgrade controls present",
      );
      const listFile = path.join(outDir, `re-portfolio-list-${vp.tag}.png`);
      await p.locator(".re-panel").screenshot({ path: listFile });
      console.log("saved", listFile);

      await p.locator('button[data-action="setRealEstateView"][data-id="group"]').click();
      await p.waitForTimeout(150);
      assert.ok((await p.locator(".re-group-head").count()) >= 1, vp.tag + ": grouped type headers present");
      const groupedMetrics = await measureOverflow(p);
      assert.equal(groupedMetrics.overflow, false, vp.tag + " portfolio-group: horizontal overflow");
      assert.equal(groupedMetrics.clipped, 0, vp.tag + " portfolio-group: clipped controls " + groupedMetrics.clipped);
      const groupFile = path.join(outDir, `re-portfolio-group-${vp.tag}.png`);
      await p.locator(".re-panel").screenshot({ path: groupFile });
      console.log("saved", groupFile);
      results.push({ file: groupFile, metrics: groupedMetrics, tab: "portfolio-group" });

      await p.locator('button[data-action="setRealEstateView"][data-id="list"]').click();
      await p.waitForTimeout(150);

      // Ensure Max Tier row is visible + show Confirm Sell state
      const sell = p.locator('button[data-action="promptSellRealEstate"]').first();
      if (await sell.count()) await sell.click();
      await p.waitForTimeout(150);
      const maxTier = p.locator(".re-max-tier").first();
      assert.ok((await maxTier.count()) >= 1, vp.tag + ": Max Tier pill present");
      assert.ok(
        (await p.locator('button[data-action="confirmSellRealEstate"]').count()) >= 1,
        vp.tag + ": Confirm Sell visible",
      );
    }
    if (tab.setup === "acquire") {
      await p.locator('button[data-action="setRealEstateQty"][data-qty="3"]').first().click();
      await p.waitForTimeout(150);
      assert.ok(
        (await p.locator(".re-qty-ctrl").count()) >= 1,
        vp.tag + ": quantity selector present",
      );
    }

    const metrics = await measureOverflow(p);
    assert.equal(metrics.overflow, false, vp.tag + " " + tab.file + ": horizontal overflow");
    assert.equal(metrics.clipped, 0, vp.tag + " " + tab.file + ": clipped controls " + metrics.clipped);

    if (tab.setup === "portfolio" || tab.setup === "acquire") {
      const trunc = await p.evaluate(() => {
        const root = document.querySelector(".re-portfolio-table, .re-acquire-table");
        if (!root) return [];
        return [...root.querySelectorAll("td, .re-prop-cell strong, .re-asset-cell strong, .re-cat-meta, .re-own-pill, .re-build-cell")]
          .map((el) => (el.textContent || "").replace(/\s+/g, " ").trim())
          .filter((t) => t.includes("…") || /\w\.\.\.|[A-Za-z0-9]\.\.\.$/.test(t) || / · \d*\.\.\.|\$[\d.]+[MK]? · \.\.\./.test(t));
      });
      assert.deepEqual(trunc, [], vp.tag + " " + tab.file + ": truncated cell text " + JSON.stringify(trunc));
      if (tab.setup === "portfolio") {
        const owns = await p.locator(".re-own-pill").allTextContents();
        assert.ok(owns.some((t) => t.trim() === "Owned"), vp.tag + ": Owned pill fully visible");
        assert.ok(owns.some((t) => t.trim() === "Leased"), vp.tag + ": Leased pill fully visible");
      }
      if (tab.setup === "acquire") {
        const builds = await p.locator(".re-build-cell").evaluateAll((els) =>
          els.map((el) => el.innerText.replace(/\s+/g, " ").trim()),
        );
        assert.ok(builds.length > 0, vp.tag + ": build cells present");
        for (const b of builds) {
          assert.match(b, /\$[\d.,]+[KMB]?\s+\d+w/, vp.tag + ": build cost+weeks readable: " + b);
          assert.ok(!b.includes("..."), vp.tag + ": build cell truncated: " + b);
        }
      }
    }

    const file = path.join(outDir, `re-${tab.file}-${vp.tag}.png`);
    await p.locator(".re-panel").screenshot({ path: file });
    results.push({ file, metrics, tab: tab.file });
    console.log("saved", file, metrics);

    // Cancel pending sell before leaving portfolio so later tabs stay clean
    if (tab.setup === "portfolio") {
      const cancel = p.locator('button[data-action="cancelSellRealEstate"]').first();
      if (await cancel.count()) await cancel.click();
    }
  }

  assert.deepEqual(errors, [], vp.tag + " console errors: " + errors.join("; "));
  await p.close();
  return results;
}

try {
  for (const vp of VIEWPORTS) {
    await captureViewport(vp);
  }
  console.log("Real Estate UI screenshots captured OK");
} finally {
  await browser.close();
}
