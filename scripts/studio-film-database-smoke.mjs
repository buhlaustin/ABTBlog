import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});

const baseUrl = process.argv[2] || "http://localhost:3000";

async function runCheck(viewport, label) {
  const p = await browser.newPage({ viewport });
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  await p.goto(new URL("/play/studio-empire/game.html", baseUrl).href);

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

  // Start Sandbox (Historical timeline)
  await click("Sandbox Mode");
  await click("Start Sandbox");

  // 1. Verify merged single sidebar entry under Industry
  const industryNav = p.locator("details.nav-group", { hasText: "Industry" });
  await industryNav.locator("summary").click();
  const navButtons = await industryNav.locator("button").allInnerTexts();
  assert.ok(navButtons.includes("Film Database & Archives"), label + ": merged sidebar button missing");
  assert.equal(navButtons.includes("Studio Legacy"), false, label + ": standalone Studio Legacy should be merged");
  assert.equal(navButtons.includes("Studio Archives"), false, label + ": standalone Studio Archives should be merged");

  // 2. Open Film Database & Archives -> Search "The Avengers" -> Open Film Profile
  await click("Film Database & Archives");
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /Industry Film Database/i);

  await p.locator('input[name="filmDbQuery"]').fill("The Avengers");
  await p.locator('input[name="filmDbQuery"]').dispatchEvent("change");
  await p.locator('button[data-action="openFilmDb"]', { hasText: "The Avengers" }).first().click();

  body = await p.locator("main.desk").innerText();
  assert.match(body, /The Avengers \(2012\)/i);
  assert.match(body, /Audience Rating Distribution/i);
  assert.match(body, /Distribution total: 100%/i);
  assert.match(body, /Critical & Audience Reviews/i);

  // 3. Bidirectional cross-link: Click credited talent -> 5-Tab Talent Profile -> Filmography -> Click film -> Film Profile
  const talentLink = p.locator('button[data-action="openPerson"]').first();
  assert.ok((await talentLink.count()) > 0, label + ": expected clickable talent credit on Film Profile");
  await talentLink.click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Talent Profile ·/i);

  await p.locator('button[data-action="talentProfileTab"][data-id="filmography"]').click();
  const filmFromTalent = p.locator('button[data-action="openFilmDb"]').first();
  assert.ok((await filmFromTalent.count()) > 0, label + ": expected clickable film in Talent Profile Filmography");
  await filmFromTalent.click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Audience Rating Distribution/i);

  // Return to Film Database & Archives via Back -> check Top 250 & Franchise Rankings + Archives + Legacy
  await click("Film Database & Archives");
  await click("Top 250 & Rankings");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /All-Time Top 250 Films/i);

  await click("Franchise & Universe Rankings");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Franchise & Cinematic Universe Rankings/i);
  assert.match(body, /Marvel Cinematic Universe/i);

  await click("Studio Archives");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Studio Archives/i);

  await click("Studio Legacy");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /All-time box office/i);

  if (viewport.width <= 420) {
    const overflow = await p.evaluate(() => document.body.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 2, label + ": unexpected mobile horizontal overflow: " + overflow);
  }

  assert.deepEqual(errors, [], label + " errors: " + errors.join("; "));
  await p.close();
}

try {
  await runCheck({ width: 1280, height: 900 }, "Desktop");
  await runCheck({ width: 390, height: 844 }, "Mobile");
  console.log("Film Database & Merged Archives Playwright E2E passed (Desktop + Mobile, Search, Histogram, Bidirectional Film<->Talent, Top 250, Franchise Rankings, Archives, Legacy)");
} finally {
  await browser.close();
}
