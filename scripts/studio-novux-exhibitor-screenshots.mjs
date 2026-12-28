/**
 * Capture Novux Licensing and Entertainment & Venues Division screenshots at 1280×800.
 * Usage: node scripts/studio-novux-exhibitor-screenshots.mjs [baseUrl] [outDir]
 */
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";

const baseUrl = process.argv[2] || "http://localhost:3000";
const outDir = process.argv[3] || "/opt/cursor/artifacts";
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/google-chrome",
});

async function measureOverflow(page) {
  return page.evaluate(() => {
    const desk = document.querySelector("main.desk") || document.body;
    const nodes = [document.documentElement, document.body, desk, ...desk.querySelectorAll("*")];
    let maxOverflow = 0;
    let offender = "";
    for (const el of nodes) {
      const overflow = (el.scrollWidth || 0) - (el.clientWidth || 0);
      if (overflow > maxOverflow + 1) {
        maxOverflow = overflow;
        offender = (el.className || el.tagName || "").toString().slice(0, 80);
      }
    }
    return { maxOverflow, offender, width: window.innerWidth, height: window.innerHeight };
  });
}

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const openNavFor = async (btn) => {
    if (!(await btn.count())) return;
    const grp = btn.locator("xpath=ancestor::details[contains(@class,'nav-group')]");
    if ((await grp.count()) && !(await grp.first().evaluate((e) => e.open))) {
      await grp.first().locator("summary").click();
    }
  };
  const click = async (name) => {
    const vis = page.getByRole("button", { name, exact: true }).first();
    const b = page.getByRole("button", { name, exact: true, includeHidden: true }).first();
    await b.waitFor({ state: "attached" });
    if (await vis.isVisible()) return vis.click();
    await openNavFor(b);
    return b.click();
  };

  await page.goto(new URL("/play/studio-empire/game.html", baseUrl).href);
  await click("Open studio →");

  await page.evaluate(async () => {
    const { load, save } = await import("/play/studio-empire/saves.js");
    const { command } = await import("/play/studio-empire/engine.js");
    const { initNovux, signEnterpriseContract, signExhibitorContract } = await import("/play/studio-empire/novux.js");
    let s = await load(0);
    s.cash = 5000000;
    s = command(s, "createSubsidiary", { name: "Venue Co", kind: "Entertainment & Venues Division" });
    const n = initNovux(s);
    for (const id of ["novux_immersion", "novux_vision", "novux_audio", "novux_vr", "novux_render"]) {
      n.techs[id].unlocked = true;
      n.techs[id].level = 1;
    }
    const pay = (st, _f, type, amt) => {
      st.cash += amt;
      (st.ledger ??= []).push([st.week, type, amt, 0]);
    };
    const marvelIdx = s.companies.findIndex((c) => /Marvel/i.test(c.label));
    signEnterpriseContract(s, { techId: "novux_render", companyIndex: marvelIdx, termYears: 3 }, pay);
    signEnterpriseContract(s, { techId: "novux_audio", companyIndex: marvelIdx, termYears: 5 }, pay);
    signExhibitorContract(s, { techId: "novux_immersion", exhibitorId: "amc", termYears: 5 }, pay);
    signExhibitorContract(s, { techId: "novux_immersion", exhibitorId: "regal", termYears: 3 }, pay);
    signExhibitorContract(s, { techId: "novux_vision", exhibitorId: "cinemark", termYears: 3 }, pay);
    signExhibitorContract(s, { techId: "novux_audio", exhibitorId: "odeon", termYears: 2 }, pay);
    await save(0, s);
  });

  await page.reload();
  const header = page.locator("header span").first();
  const loadBtn = page.getByRole("button", { name: "Load", exact: true }).first();
  await header.or(loadBtn).waitFor();
  if (await loadBtn.isVisible()) await loadBtn.click();
  await header.waitFor();

  await click("Research & Development");
  await page.locator('button[data-action="novuxTab"][data-id="licensing"]').click();
  await page.getByText("Active Cinema Chain / Exhibitor Contracts").waitFor();
  await page.getByText("AMC Theatres").first().waitFor();
  await page.getByText("Active Studio-Wide Enterprise Contracts").scrollIntoViewIfNeeded();
  await page.locator(".novux-exhibitor-table").scrollIntoViewIfNeeded();
  const licensingShot = `${outDir}/novux-licensing-exhibitor-1280x800.png`;
  await page.screenshot({ path: licensingShot, fullPage: false });
  const licensingOverflow = await measureOverflow(page);
  assert.ok(licensingOverflow.maxOverflow <= 2, "Licensing tab overflow: " + JSON.stringify(licensingOverflow));

  await click("Finances");
  await click("IP & Acquisitions");
  await page.locator('button[data-action="acquisitionsTab"][data-id="owned"]').click();
  await page.getByText("Operating Divisions").waitFor();
  await page.getByRole("cell", { name: "Entertainment & Venues Division" }).waitFor();
  await page.getByText("Novux Immersion").first().waitFor();
  await page.locator(".owned-ip-divisions").scrollIntoViewIfNeeded();
  const venuesShot = `${outDir}/venues-division-valuation-1280x800.png`;
  await page.screenshot({ path: venuesShot, fullPage: false });
  const venuesOverflow = await measureOverflow(page);
  assert.ok(venuesOverflow.maxOverflow <= 2, "Venues division overflow: " + JSON.stringify(venuesOverflow));

  assert.equal(errors.length, 0, "page errors: " + errors.join(" | "));
  console.log(JSON.stringify({ licensingShot, venuesShot, licensingOverflow, venuesOverflow }, null, 2));
} finally {
  await browser.close();
}
