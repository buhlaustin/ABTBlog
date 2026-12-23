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

  async function reloadAndOpen() {
    await p.reload();
    const header = p.locator("header span").first();
    const loadBtn = p.getByRole("button", { name: "Load", exact: true }).first();
    await header.or(loadBtn).waitFor();
    if (await loadBtn.isVisible()) await loadBtn.click();
    await header.waitFor();
  }
  await click("Open studio →");

  // 1. Dashboard shows WIP valuation & Filming capacity
  const dashText = await p.locator("main.desk").innerText();
  assert.match(dashText, /WIP productions/i);
  assert.match(dashText, /Filming capacity/i);

  // 2. Give studio cash and verify Facilities + Novux Sphere upgrade in Finances UI
  await p.evaluate(async () => {
    const { load, save } = await import("/play/studio-empire/saves.js");
    const s = await load(0);
    s.cash = 300000;
    await save(0, s);
  });
  await reloadAndOpen();
  await click("Finances");
  let finText = await p.locator("main.desk").innerText();
  assert.match(finText, /Studio valuation/i);
  assert.match(finText, /Work in progress/i);
  assert.match(finText, /Studio facilities & production tech/i);

  // Upgrade Virtual Production 3 times -> Novux Sphere
  await p.locator('form[data-action="upgradeFacility"] input[value="virtualStage"]').locator("..").locator('button').click();
  await p.locator('form[data-action="upgradeFacility"] input[value="virtualStage"]').locator("..").locator('button').click();
  await p.locator('form[data-action="upgradeFacility"] input[value="virtualStage"]').locator("..").locator('button').click();
  finText = await p.locator("main.desk").innerText();
  assert.match(finText, /Novux Sphere/i);

  // 3. Verify Co-writer in Development, Producer & Queue Shoot in Casting, Test Screening / Reshoots / Shelving in Marketing
  await p.evaluate(async () => {
    const { load, save } = await import("/play/studio-empire/saves.js");
    const { command, free, fee } = await import("/play/studio-empire/engine.js");
    let s = await load(0);
    const writers = s.people.filter((x) => x.role === "Writer" && free(s, x));
    s = command(s, "create", {
      title: "Phase 1 Smoke Film",
      genre: writers[0].genre,
      premise: "Smoke test for Phase 1 UI",
      budget: 2000,
    });
    const filmId = s.films.at(-1).id;
    await save(0, s);
    window.__smokeFilmId = filmId;
  });
  await reloadAndOpen();
  await click("Productions");
  await p.getByRole("button", { name: /Phase 1 Smoke Film/i }).first().click();
  assert.equal(await p.locator('select[name="coWriter"]').count(), 1, "Co-writer select should render");

  // Advance film to Casting and verify Producer + Queue Shoot UI
  await p.evaluate(async () => {
    const { load, save } = await import("/play/studio-empire/saves.js");
    const { command, free, fee } = await import("/play/studio-empire/engine.js");
    let s = await load(0);
    const f = s.films.at(-1);
    const [w1, w2] = s.people.filter((x) => x.role === "Writer" && free(s, x));
    s = command(s, "write", { id: f.id, writer: w1.id, coWriter: w2.id, price: fee(w1) * 2, weeks: 5 });
    while (s.films.find((x) => x.id === f.id).stage === "Writing") {
      s = command(s, "advance", { weeks: 1 });
    }
    s = command(s, "approve", { id: f.id });
    await save(0, s);
  });
  await reloadAndOpen();
  await click("Productions");
  await p.getByRole("button", { name: /Phase 1 Smoke Film/i }).first().click();
  assert.equal(await p.locator('select[name="producer"]').count(), 1, "Producer select should render");
  assert.equal(await p.locator('form[data-action="queueShoot"]').count(), 1, "Queue shoot form should render");

  // Advance film to Marketing and verify Test Screening, Reshoots, and Shelving/Unshelving
  await p.evaluate(async () => {
    const { load, save } = await import("/play/studio-empire/saves.js");
    const { command, free } = await import("/play/studio-empire/engine.js");
    let s = await load(0);
    const f = s.films.at(-1);
    const dir = s.people.find((x) => x.role === "Director" && free(s, x));
    const [a1, a2] = s.people.filter((x) => x.role === "Actor" && free(s, x));
    s = command(s, "shoot", {
      id: f.id,
      director: dir.id,
      producer: s.producers[0].id,
      lead: a1.id,
      support: a2.id,
      budget: 5000,
      weeks: 5,
    });
    while (true) {
      const cur = s.films.find((x) => x.id === f.id);
      if (cur.event) { s = command(s, "resolve", { id: f.id, choice: "pay" }); continue; }
      if (cur.stage === "Post") break;
      s = command(s, "advance", { weeks: 1 });
    }
    s = command(s, "post", { id: f.id, editing: 300, effects: 300, sound: 200, testing: 0, reshoots: 0 });
    while (s.films.find((x) => x.id === f.id).stage === "Finishing") {
      s = command(s, "advance", { weeks: 1 });
    }
    await save(0, s);
  });
  await reloadAndOpen();
  await click("Productions");
  await p.getByRole("button", { name: /Phase 1 Smoke Film/i }).first().click();

  // Run Test Screening via UI
  await p.locator('form[data-action="testScreen"] button').click();
  const afterTest = await p.locator("main.desk").innerText();
  assert.match(afterTest, /Test Screening #1/i);
  assert.match(afterTest, /Flagged area:/i);

  // Shelve film (vault hold) via UI, then Unshelve via UI
  await p.locator("summary", { hasText: "Shelve completed film" }).click();
  await p.locator('form[data-action="shelveFilm"] button').click();
  const afterShelve = await p.locator("main.desk").innerText();
  assert.match(afterShelve, /Shelved in studio vault/i);
  await p.getByRole("button", { name: "Unshelve for release" }).click();
  const afterUnshelve = await p.locator("main.desk").innerText();
  assert.match(afterUnshelve, /Test screenings & reshoots/i);

  assert.deepEqual(errors, [], "No uncaught browser errors expected");
  console.log("studio-overhaul-p1-smoke: PASS");
} finally {
  await browser.close();
}
