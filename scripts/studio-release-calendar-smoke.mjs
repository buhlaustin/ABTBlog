import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/google-chrome",
});

async function runViewport(viewport, label) {
  const p = await browser.newPage({ viewport });
  p.setDefaultTimeout(20000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.on("dialog", (d) => d.accept());

  const baseUrl = process.argv[2] || "http://localhost:3000";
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
  const fill = (key, value) => p.locator(`[name="${key}"]`).first().fill(String(value));

  await click("Sandbox Mode");
  await p.locator('select[name="scenario"]').selectOption({ label: "Instant Producer" });
  await click("Start Sandbox");

  await click("Release Calendar");
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /Visual Release Calendar/i, label + " calendar heading");
  assert.match(body, /Centralized Release Calendar/i, label + " centralized calendar");
  assert.match(body, /Jan Q1/i);
  assert.match(body, /Dec Q4/i);
  assert.match(body, /Unscheduled completed films/i);
  assert.match(body, /Scheduling conflicts/i);
  assert.match(body, /Reschedule a release/i);

  for (const name of ["calStudio", "calSubsidiary", "calGenre", "calFranchise", "calPartner", "calStatus"]) {
    assert.equal(await p.locator(`select[name="${name}"]`).count(), 1, label + " missing filter " + name);
  }
  await p.locator('select[name="calStudio"]').selectOption("player");
  await p.locator('select[name="calStudio"]').selectOption("rivals");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Rival studios/i);
  await p.locator('select[name="calStudio"]').selectOption("all");
  await p.locator('select[name="calStatus"]').selectOption("scheduled");
  await p.locator('select[name="calStatus"]').selectOption("unscheduled");
  await p.locator('select[name="calStatus"]').selectOption("marketing");
  await p.locator('select[name="calStatus"]').selectOption("released");
  await p.locator('select[name="calStatus"]').selectOption("commitment");
  await p.locator('select[name="calStatus"]').selectOption("all");
  await p.locator('select[name="calSubsidiary"]').selectOption("parent");
  await p.locator('select[name="calSubsidiary"]').selectOption("all");
  await p.locator('select[name="calGenre"]').selectOption("all");
  await p.locator('select[name="calFranchise"]').selectOption("all");
  await p.locator('select[name="calPartner"]').selectOption("all");

  await click("Productions");
  await click("+ Original project");
  await fill("title", "Calendar Pilot");
  await fill("premise", "A studio tests a new opening weekend.");
  await click("Plan film");
  await click("Hire writer");
  await click("Approve screenplay");
  await click("Finish cut");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Calendar Pilot/i);
  await click("Book release");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Scheduled|Opens|Confirmed/i, label + " film booked");

  await click("Release Calendar");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Calendar Pilot/i, label + " booked film on calendar");
  const genreSelect = p.locator('select[name="calGenre"]');
  const genreCount = await genreSelect.locator("option").count();
  if (genreCount > 1) {
    await genreSelect.selectOption({ index: 1 });
    await genreSelect.selectOption("all");
  }

  const move = p.locator('form[data-action="rescheduleRelease"]');
  await move.locator('input[name="wait"]').fill("10");
  await move.locator('input[name="intlWait"]').fill("12");
  await move.locator('select[name="resolution"]').selectOption("review");
  await move.locator("button").click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Calendar Pilot/i);

  const delay = p.locator('form[data-action="delayRelease"]');
  await delay.locator('select[name="resolution"]').selectOption("review");
  await delay.locator("button").click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Calendar Pilot/i);
  assert.match(body, /Unscheduled completed films|waiting for a date|Place on calendar/i);

  const restore = p.locator('form[data-action="restoreRelease"]');
  await restore.locator('input[name="wait"]').fill("9");
  await restore.locator('select[name="resolution"]').selectOption("review");
  await restore.locator("button").click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Calendar Pilot/i);

  await click("Distribution Deals");
  await click("Negotiate Agreement");
  const deal = p.locator('form[data-action="distNegotiate"]');
  await deal.locator('select[name="kind"]').selectOption("exhibition");
  await deal.locator('input[name="chain_amc"]').check();
  await deal.locator('input[name="bookingNoticeWeeks"]').fill("12");
  await deal.locator('input[name="minRunWeeks"]').fill("4");
  await deal.locator('select[name="filmId"]').selectOption({ label: /Calendar Pilot/ }).catch(async () => {
    const opts = deal.locator('select[name="filmId"] option');
    if (await opts.count()) await deal.locator('select[name="filmId"]').selectOption({ index: 1 });
  });
  await deal.locator("button").click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /AMC Theatres/i, label + " signed agreement");

  await click("Release Calendar");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /AMC Theatres|window/i, label + " contractual window visible");

  const conflictMove = p.locator('form[data-action="rescheduleRelease"]');
  await conflictMove.locator('input[name="wait"]').fill("3");
  await conflictMove.locator('input[name="intlWait"]').fill("3");
  await conflictMove.locator('select[name="resolution"]').selectOption("review");
  await conflictMove.locator("button").click();
  const toast = await p.locator("#toast").innerText();
  body = await p.locator("main.desk").innerText();
  assert.match(
    toast + " " + body,
    /weeks booking notice|contract|conflict|Show the conflict/i,
    label + " contractual conflict display",
  );

  await conflictMove.locator('select[name="resolution"]').selectOption("accept");
  await conflictMove.locator("button").click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Calendar Pilot/i);

  assert.equal(errors.length, 0, label + " console/page errors: " + errors.join(" | "));
  await p.close();
}

try {
  await runViewport({ width: 1280, height: 900 }, "desktop");
  await runViewport({ width: 390, height: 844 }, "mobile");
  console.log("studio-release-calendar-smoke: PASS desktop + mobile");
} finally {
  await browser.close();
}
