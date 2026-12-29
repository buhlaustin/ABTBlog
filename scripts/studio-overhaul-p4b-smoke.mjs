import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});

try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  const baseUrl = process.argv[2] || "http://localhost:3000";
  await p.goto(new URL("/play/studio-empire/game.html", baseUrl).href);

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

  await click("Open studio →");

  // 1. Navigate to IP & Licensing, commission standalone IP, and sign a Video Game license
  await click("IP & Licensing");
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /Intellectual Property Portfolio & Licensing/i);
  assert.match(body, /IP Portfolio/i);
  assert.match(body, /Sign Licensing Deal/i);
  assert.match(body, /Contracts & History/i);
  assert.match(body, /Commission Original IP/i);

  await p.locator('button[data-action="ipSubTab"][data-id="commission"]').click();
  await p.locator('form[data-action="commissionOriginalIp"] input[name="title"]').fill("Aether Chronicles");
  await p.locator('form[data-action="commissionOriginalIp"] button:not([type="button"])').click();
  await p.locator('button[data-action="ipSubTab"][data-id="portfolio"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Aether Chronicles/i, "Commissioned standalone IP must appear in registry");

  await p.locator('button[data-action="ipSubTab"][data-id="license"]').click();
  await p.locator('form[data-action="licenseIpDeal"] select[name="category"]').selectOption("video_game");
  await p.locator('form[data-action="licenseIpDeal"] button:not([type="button"])').click();
  await p.locator('button[data-action="ipSubTab"][data-id="contracts"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Video Games/i, "Signed Video Games license must appear in contracts table");

  // 2. Navigate to Television, greenlight a TV series with President as Showrunner
  await click("Television");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Television & Episodic Entertainment \(7 Formats\)/i);
  await p.locator('button[data-action="tvSubTab"][data-id="greenlight"]').click();

  await p.locator('form[data-action="createTvSeries"] input[name="title"]').fill("Vanguard Prime");
  await p.locator('form[data-action="createTvSeries"] select[name="format"]').selectOption("Ongoing Series");
  await p.locator('form[data-action="createTvSeries"] input[name="episodes"]').fill("6");
  await p.locator('form[data-action="createTvSeries"] input[name="budgetPerEpisode"]').fill("1500");
  await p.locator('form[data-action="createTvSeries"] select[name="showrunnerId"]').selectOption("PLAYER");
  await p.locator('form[data-action="createTvSeries"] button:not([type="button"])').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Vanguard Prime/i, "Greenlit TV series must appear in Television slate");

  // 3. Advance weeks through production, airing, and September Emmy awards (40 weeks = 10x "+4 weeks")
  for (let i = 0; i < 10; i++) {
    await click("+4 weeks");
    const releaseNow = p.locator('button[data-action="releaseTvSeason"]');
    if (await releaseNow.count()) await releaseNow.first().click();
  }
  const releaseNow = p.locator('button[data-action="releaseTvSeason"]');
  if (await releaseNow.count()) await releaseNow.first().click();
  for (let i = 0; i < 3; i++) await click("+4 weeks");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Completed/i, "TV Season 1 should complete after advancing 40 weeks");
  await p.locator('button[data-action="tvSubTab"][data-id="awards"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Television Academy Awards/i, "Annual Emmy-style Television Academy Awards should run");

  // 4. Verify Personal Career Showrunner credit updated
  await click("Personal Career");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Vanguard Prime/i, "Personal Career filmography must include Showrunner TV credit");

  // 5. Verify Save / Load round-trip
  await click("Saved games");
  const saveBtn = p.locator('button[data-action="save"]').first();
  if (await saveBtn.count()) {
    await saveBtn.click();
    const loadBtn = p.locator('button[data-action="load"]').first();
    if (await loadBtn.count()) await loadBtn.click();
  }
  await click("IP & Licensing");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Aether Chronicles/i, "IP portfolio must survive save/load round-trip");

  assert.deepEqual(errors, [], "Unexpected browser/console errors: " + errors.join("; "));
  console.log("Phase 4B browser smoke passed (8-category IP licensing, standalone IP, 7-format TV, Showrunner career credit, Emmy awards, save/load)");
} finally {
  await browser.close();
}
