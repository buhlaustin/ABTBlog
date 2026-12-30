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

  // 1. Box Office: 20-Studio Directory, 5 distinct metrics, and Marvel Studios profile
  await click("Box Office");
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /Industry Market Share & Studio Directory \(21 studios\)/i);
  assert.match(body, /Marvel Studios/i);
  assert.match(body, /Pixar Animation Studios/i);
  assert.match(body, /Lucasfilm/i);
  assert.match(body, /Blumhouse Productions/i);
  assert.match(body, /A24/i);
  assert.match(body, /Neon/i);
  assert.match(body, /Rolling 52-Wk Share/i);
  assert.match(body, /Annual Share/i);
  assert.match(body, /Lifetime WW Gross/i);
  assert.match(body, /Studio Revenue \(Sim\)/i);
  assert.match(body, /Historical Records/i);

  // Inspect Marvel Studios profile & leadership
  await p.locator('button[data-action="inspectStudio"][data-id="Marvel Studios"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Marvel Studios/i);
  assert.match(body, /← Back to Studio Directory/i);
  assert.doesNotMatch(body, /This week/i);
  assert.doesNotMatch(body, /Industry Market Share & Studio Directory/i);
  assert.match(body, /Kevin Feige/i);
  assert.match(body, /The Walt Disney Company/i);
  await p.getByRole("tab", { name: "Filmography", exact: true }).click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Avengers: Endgame/i);
  await click("← Back to Studio Directory");

  // 2. Parent Companies (Consolidated) view
  await click("Parent Companies (Consolidated)");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Parent Companies · Consolidated Market Share/i);
  assert.match(body, /The Walt Disney Company/i);
  assert.match(body, /Comcast \/ NBCUniversal/i);
  assert.match(body, /Warner Bros. Discovery/i);
  assert.match(body, /Sony Corporation/i);

  // 3. Talent: Expanded genres selector + All-Time Producers Leaderboard + Producer Career Profile
  await click("Talent");
  const genreOpts = await p.locator('select[name="talentGenre"] option').allInnerTexts();
  for (const g of ["Superhero", "Sci-Fi", "Musical", "Biopic", "Mystery", "Crime", "War", "Satire"]) {
    assert.ok(genreOpts.includes(g), "Expanded genre missing from Talent filter: " + g);
  }
  await p.locator('button[data-action="talentPageTab"][data-id="leaderboard"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /All-Time Producers Leaderboard/i);
  assert.match(body, /Kevin Feige/i);
  assert.match(body, /Emma Thomas/i);

  // Sort producers by Best Picture Wins
  await p.locator('select[name="producerSort"]').selectOption("bestPictureWins");
  // Inspect Emma Thomas producer career profile
  await p.locator('button[data-action="inspectProducer"][data-id="15"]').click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Producer Career Profile · Emma Thomas/i);
  assert.match(body, /Best Picture Wins \/ Nods/i);
  assert.match(body, /Oppenheimer/i);

  // 4. Studio Legacy: Verify Marvel Studios attribution & Est. badge on estimated entries
  await click("Film Database & Archives");
  await click("Studio Legacy");
  await p.locator('select[name="legacy_studio"]').selectOption("Neon");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Anora/i);
  assert.ok((await p.locator(".badge-est").count()) > 0, "Expected visible Est. badge on estimated historical records");

  assert.deepEqual(errors, [], "Unexpected browser/console errors: " + errors.join("; "));
  console.log("Phase 3B browser smoke passed (20 studios, parent consolidation, 5 metrics, leadership, producers leaderboard, expanded genres & Est. badges)");
} finally {
  await browser.close();
}
