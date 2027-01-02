import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});

try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  p.setDefaultTimeout(8000);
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

  await click("Open studio →");

  // 1. Seed a film in Casting stage + 62 ledger entries + 1 active actor agreement
  const starId = await p.evaluate(async () => {
    const { load, save } = await import("/play/studio-empire/saves.js");
    const { command, free, fee } = await import("/play/studio-empire/engine.js");
    let s = await load(0);
    s.cash = 500000;
    const writer = s.people.find((x) => x.role === "Writer" && free(s, x));
    s = command(s, "create", {
      title: "Ensemble Browser Test",
      genre: "Action",
      premise: "Heroes unite in the browser",
      budget: 2000,
    });
    const filmId = s.films.at(-1).id;
    s = command(s, "write", {
      id: filmId,
      writer: writer.id,
      price: fee(writer) * 2,
      weeks: 4,
    });
    s = command(s, "advance", { weeks: 4 });
    s = command(s, "approve", { id: filmId });

    // Sign a 4-film agreement for the first available actor so we verify contract locking in ensemble UI
    const star = s.people.find((x) => x.role === "Actor" && free(s, x));
    s = command(s, "proposeDeal", {
      person: star.id,
      count: 4,
      options: 0,
      base: Math.max(star.fee * 2, 120),
      signing: 0,
      raise: 15,
      bonus: 20,
      backend: 2,
      penalty: 25,
      start: 0,
      end: 520,
      brand: "",
      character: "",
      exclusive: true,
      priority: true,
      Lead: true,
      Supporting: true,
    });
    s = command(s, "submitDeal", { id: s.agreements.at(-1).id });

    // Add 60 extra ledger rows to verify Finance Ledger pagination (25 per page -> 3 pages)
    for (let i = 1; i <= 60; i++) {
      s.ledger.push([s.week, "Smoke Entry #" + i, i % 2 === 0 ? 10 : -5, 0]);
    }
    await save(0, s);
    return star.id;
  });

  await p.reload();
  const header = p.locator("header span").first();
  const loadBtn = p.getByRole("button", { name: "Load", exact: true }).first();
  await header.or(loadBtn).waitFor();
  if (await loadBtn.isVisible()) await loadBtn.click();
  await header.waitFor();

  // 2. Verify Finance Ledger pagination
  await click("Finances");
  await p.locator('button[data-action="financeOverviewTab"][data-id="ledger"]').click();
  const ledger = p.locator("main section", { hasText: "Ledger" });
  const pager = ledger.locator(".ledger-pager");
  const pagerText1 = await pager.innerText();
  assert.match(pagerText1, /Showing 1–25 of \d+ · Page 1 of 3/);
  assert.equal(await ledger.locator("tbody tr").count(), 25);
  assert.equal(
    await pager.getByRole("button", { name: "Previous" }).isDisabled(),
    true,
  );
  await pager.getByRole("button", { name: "Next" }).click();
  assert.match(await pager.innerText(), /Showing 26–50 of \d+ · Page 2 of 3/);
  assert.equal(await ledger.locator("tbody tr").count(), 25);
  await pager.getByRole("button", { name: "Next" }).click();
  assert.match(await pager.innerText(), /Page 3 of 3/);
  assert.equal(
    await pager.getByRole("button", { name: "Next" }).isDisabled(),
    true,
  );
  await pager.getByRole("button", { name: "Previous" }).click();
  assert.match(await pager.innerText(), /Page 2 of 3/);

  // 3. Verify Expanded Casting UI (compact default 2 slots, Add cast up to 30 max, remove, roles, character names, contract locking)
  await click("Productions");
  await p.getByRole("button", { name: /Ensemble Browser Test/ }).click();

  const shootForm = p.locator('form[data-action="shoot"]');
  const slotLocator = shootForm.locator(".cast-slot");
  // Compact default: 2 slots, NOT 10 upfront
  assert.equal(await slotLocator.count(), 2);
  assert.match(await shootForm.locator(".cast-count").innerText(), /2 \/ 30/);

  // Click + Add cast 28 times to reach 30 max
  const addBtn = shootForm.getByRole("button", { name: "+ Add cast" });
  for (let i = 0; i < 28; i++) {
    await addBtn.click();
  }
  assert.equal(await slotLocator.count(), 30);
  assert.match(await shootForm.locator(".cast-count").innerText(), /30 \/ 30/);
  assert.equal(await addBtn.isDisabled(), true, "+ Add cast disabled at 30 max");

  // Slot 30 is wired correctly and 30 rows cause no horizontal overflow (desktop + mobile)
  assert.equal(await slotLocator.last().getAttribute("data-slot"), "30");
  assert.equal(await shootForm.locator('select[name="actor_30"]').count(), 1);
  assert.match(await slotLocator.last().innerText(), /Actor 30/);
  const overflowCheck = () =>
    p.evaluate(() => {
      const doc = document.documentElement;
      const rows = [...document.querySelectorAll('form[data-action="shoot"] .cast-slot')];
      const clipped = rows.filter((r) =>
        [...r.querySelectorAll("select, input, button")].some(
          (el) => el.getBoundingClientRect().right > r.getBoundingClientRect().right + 1,
        ),
      ).length;
      return { pageOverflow: doc.scrollWidth - doc.clientWidth, clipped, rows: rows.length };
    });
  const desk = await overflowCheck();
  assert.ok(desk.pageOverflow <= 1, "no horizontal page overflow at 30 cast slots (desktop): " + JSON.stringify(desk));
  assert.equal(desk.clipped, 0, "no cast-slot control clipped at 30 slots (desktop)");
  await p.setViewportSize({ width: 375, height: 812 });
  const mob = await overflowCheck();
  assert.ok(mob.pageOverflow <= 1, "no horizontal page overflow at 30 cast slots (375px): " + JSON.stringify(mob));
  assert.equal(mob.clipped, 0, "no cast-slot control clipped at 30 slots (375px)");
  await p.setViewportSize({ width: 1280, height: 900 });

  // Remove 25 slots down to 5 slots (we'll fill 4 and leave slot 5 empty to verify optional empty slot stripping)
  for (let i = 0; i < 25; i++) {
    await slotLocator.last().locator(".cast-remove").click();
  }
  assert.equal(await slotLocator.count(), 5);
  assert.equal(await addBtn.isDisabled(), false);

  // Pick contracted star in slot 1 + 3 other distinct actors in slots 2..4
  const actorIds = await shootForm
    .locator('select[name="actor_1"] option')
    .evaluateAll(
      (opts, sid) =>
        opts
          .map((o) => o.value)
          .filter((v) => v !== "" && v !== String(sid))
          .slice(0, 3),
      starId,
    );
  await shootForm.locator('select[name="actor_1"]').selectOption(String(starId));
  await shootForm.locator('select[name="role_1"]').selectOption("Lead");
  await shootForm.locator('input[name="character_1"]').fill("Captain Nova");

  await shootForm.locator('select[name="actor_2"]').selectOption(actorIds[0]);
  await shootForm.locator('select[name="role_2"]').selectOption("Lead");
  await shootForm.locator('input[name="character_2"]').fill("Shadow Lynx");

  await shootForm.locator('select[name="actor_3"]').selectOption(actorIds[1]);
  await shootForm.locator('select[name="role_3"]').selectOption("Supporting");
  await shootForm.locator('input[name="character_3"]').fill("Dr. Orbit");

  await shootForm.locator('select[name="actor_4"]').selectOption(actorIds[2]);
  await shootForm.locator('select[name="role_4"]').selectOption("Cameo");
  await shootForm.locator('input[name="character_4"]').fill("The Watcher");

  // Leave slot 5 empty!
  await shootForm.locator('select[name="actor_5"]').selectOption("");

  // Contract lock banner should recognize our contracted actor
  assert.equal(
    await shootForm.locator(".contract-lock").isVisible(),
    true,
    "Contract lock box visible for contracted ensemble actor",
  );

  // Verify submit button reflects contracted appearance assignment and authorize filming
  const submitBtn = shootForm.locator('button:not([type="button"])').last();
  assert.match(await submitBtn.innerText(), /Contracted/i);
  await submitBtn.click();

  // Verify Production details shows all 4 cast members with roles & character names
  const mainText = await p.locator("main").innerText();
  assert.match(mainText, /Cast \(4\)/);
  assert.match(mainText, /Captain Nova/);
  assert.match(mainText, /Shadow Lynx/);
  assert.match(mainText, /Dr\. Orbit/);
  assert.match(mainText, /The Watcher/);

  assert.deepEqual(errors, []);
  console.log("Expanded casting (1-30 + Add cast + contracts) and finance ledger pagination browser smoke passed");
} finally {
  await browser.close();
}
