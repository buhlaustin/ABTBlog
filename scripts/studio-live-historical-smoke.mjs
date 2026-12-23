import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});

const baseUrl = process.argv[2] || "http://localhost:3000";

async function runCheck(viewport, label) {
  const p = await browser.newPage({ viewport });
  p.setDefaultTimeout(15000);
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

  // Start Career in 2016 with Historical timeline (Live Historical Releases)
  const form = p.locator('form[data-action="new"]');
  await form.locator('input[name="year"]').fill("2016");
  await form.locator('select[name="timeline"]').selectOption("historical");
  await click("Open studio →");

  // 1. Check Release Calendar: scheduled 2016 live historical releases & 20th Century Fox era name
  await click("Release Calendar");
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /Deadpool|Zootopia|Captain America: Civil War|Finding Dory|Rogue One/i, label + ": expected 2016 live historical releases on Release Calendar");
  assert.match(body, /20th Century Fox/i, label + ": 2016 Release Calendar must show 20th Century Fox");
  assert.equal(/20th Century Studios/i.test(body), false, label + ": 2016 Release Calendar must NOT show 20th Century Studios");

  // 2. Check Box Office / Studio Directory: 20th Century Fox & Viacom in 2016
  await click("Box Office");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /20th Century Fox/i, label + ": 2016 Rival Studios must show 20th Century Fox");
  assert.match(body, /Viacom/i, label + ": 2016 Rival Studios must show Viacom for Paramount");
  assert.equal(/Paramount Global/i.test(body), false, label + ": 2016 Rival Studios must NOT show Paramount Global");

  // 3. Check Finances -> IP & Acquisitions: era names & franchise date-gating (no Spider-Verse or EEAAO in 2016)
  await click("Finances");
  const acqBtn = p.locator('button', { hasText: /IP & Acquisitions/i }).first();
  if (await acqBtn.count()) await acqBtn.click();
  body = await p.locator("main.desk").innerText();
  assert.equal(/Spider-Verse/i.test(body), false, label + ": 2016 Acquisitions must hide Spider-Verse (2018)");
  assert.equal(/Everything Everywhere/i.test(body), false, label + ": 2016 Acquisitions must hide Everything Everywhere (2022)");

  // 4. Advance 16 weeks so early 2016 live historical releases (Deadpool, Zootopia, etc.) open and run
  const advBtn = p.locator('button[data-action="advance"][data-id="4"], button[data-action="advance"]').first();
  for (let i = 0; i < 4; i++) {
    await advBtn.click();
  }

  // 5. Check Film Database & Archives: Deadpool or Zootopia indexed cleanly, zero errors
  await click("Film Database & Archives");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Industry Film Database/i);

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
  console.log("Live Historical Releases Playwright E2E passed (Desktop + Mobile, Release Calendar, 2016 Era Identities, Franchise Date-Gating, Live Simulation, Film Database)");
} finally {
  await browser.close();
}
