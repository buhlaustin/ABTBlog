import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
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
  await click("Distribution Deals");
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /Overview & Agreements/i, label + " overview tab");
  assert.match(body, /Available Partners/i, label + " partners tab");
  assert.match(body, /Negotiate Agreement/i, label + " negotiate tab");
  assert.match(body, /Custom Agreement/i, label + " custom tab");
  assert.match(body, /Theatrical distribution/i, label + " distribution page");
  assert.match(body, /Default Self-Distribution Reach/i, label + " self-distribution capability card");
  assert.match(body, /domestic screens?/i, label + " domestic capability");
  assert.match(body, /worldwide screens?/i, label + " worldwide capability");

  await click("Available Partners");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Available partners this year/i);
  assert.doesNotMatch(body, /walt-disney-pictures|Self-distribution\s+self/i, label + " no raw partner slugs");
  assert.match(body, /Regal Cinemas exhibition agreement/i);
  assert.match(body, /12 weeks/i, label + " Regal notice is 12 weeks");

  await click("Negotiate Agreement");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Negotiate a new agreement/i);
  assert.match(body, /Premium Format Clauses/i, label + " format clauses");
  assert.match(body, /IMAX/i, label + " IMAX available without Novux R&D");
  assert.match(body, /Dolby Cinema/i, label + " Dolby Cinema option");
  assert.match(body, /3D/i, label + " 3D option");
  assert.match(body, /4DX/i, label + " 4DX option");
  assert.match(body, /NovuxVision/i, label + " NovuxVision listed");
  assert.match(body, /unlock in Research/i, label + " locked Novux formats noted");

  await click("Custom Agreement");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Custom distribution agreement/i);
  await click("Negotiate Agreement");

  const checkDealForm = async (dealForm) => {
    await dealForm.locator('select[name="kind"]').selectOption("exhibition");
    assert.equal(await dealForm.locator('select[name="distributor"]').isDisabled(), true, label + " exhibition disables distributor");
    assert.equal(await dealForm.locator('select[name="partner"]').isDisabled(), true, label + " exhibition disables co-distribution partner");
    assert.equal(await dealForm.locator('input[name="chain_regal"]').isDisabled(), false, label + " exhibition enables cinema chains");
    await dealForm.locator('select[name="kind"]').selectOption("third-party");
    assert.equal(await dealForm.locator('select[name="distributor"]').isDisabled(), false, label + " third-party enables distributor");
    assert.equal(await dealForm.locator('select[name="partner"]').isDisabled(), true, label + " third-party disables partner");
    assert.equal(await dealForm.locator('input[name="chain_regal"]').isDisabled(), true, label + " third-party disables cinema chains");
    await dealForm.locator('select[name="kind"]').selectOption("co-distribution");
    assert.equal(await dealForm.locator('select[name="partner"]').isDisabled(), false, label + " co-distribution enables partner");
    assert.equal(await dealForm.locator('select[name="distributor"]').isDisabled(), true, label + " co-distribution disables distributor");
    assert.equal(await dealForm.locator('input[name="chain_regal"]').isDisabled(), true, label + " co-distribution disables cinema chains");
    const kindText = await dealForm.locator('select[name="kind"]').innerText();
    assert.match(kindText, /Direct Exhibition/);
    assert.match(kindText, /Third-Party Studio Distribution/);
    assert.match(kindText, /Co-Distribution/);
    assert.doesNotMatch(kindText, /^self$/m);
    assert.doesNotMatch(kindText, /streaming-license/);
    const exclusivityText = await dealForm.locator('select[name="exclusivity"]').innerText();
    assert.match(exclusivityText, /First release only/);
    assert.doesNotMatch(exclusivityText, /first-release/);
    const marketingText = await dealForm.locator('select[name="marketing"]').innerText();
    assert.match(marketingText, /Studio pays/);
    assert.match(marketingText, /Distributor pays/);
    assert.match(marketingText, /Shared/);
  };
  await click("Negotiate Agreement");
  const form = p.locator('form[data-action="distNegotiate"]');
  await checkDealForm(form);
  await click("Custom Agreement");
  await checkDealForm(p.locator('form[data-action="distSandboxCreate"]'));
  await click("Negotiate Agreement");
  await form.locator('select[name="kind"]').selectOption("exhibition");
  await form.locator('input[name="chain_regal"]').check();
  await form.locator('input[name="chain_amc"]').check();
  await form.locator('input[name="studioShare"]').fill("45");
  await form.locator('input[name="bookingNoticeWeeks"]').fill("8");
  assert.equal(await form.locator('[data-format-screens="IMAX"]').isHidden(), true, label + " IMAX screens hidden until checked");
  await form.locator('input[name="format_imax"]').check();
  await form.locator('input[name="format_dolby"]').check();
  assert.equal(await form.locator('[data-format-screens="IMAX"]').isHidden(), false, label + " IMAX screens appear when checked");
  await form.locator('input[name="guaranteedImaxScreens"]').fill("80");
  await form.locator('input[name="premiumStudioShare"]').fill("52");
  await form.locator('select[name="formatExclusivity"]').selectOption("opening");
  await form.locator("button").click();
  await click("Overview & Agreements");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Regal Cinemas/i, label + " signed exhibition deal");
  assert.match(body, /IMAX/i, label + " IMAX commitment on signed deal");

  await click("Custom Agreement");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Custom distribution agreement/i, label + " sandbox builder");
  const custom = p.locator('form[data-action="distSandboxCreate"]');
  await custom.locator('input[name="title"]').fill("Regal Developmental Distribution Agreement");
  await custom.locator('select[name="kind"]').selectOption("exhibition");
  await custom.locator('input[name="chain_regal"]').check();
  await custom.locator('input[name="signedYear"]').fill("2016");
  await custom.locator('select[name="signedMonth"]').selectOption("7");
  assert.equal(await custom.locator('input[name="signedDay"]').count(), 0, label + " signed day field removed");
  await custom.locator('input[name="endYear"]').fill("2020");
  await custom.locator('input[name="studioShare"]').fill("45");
  await custom.locator('input[name="exhibitorShare"]').fill("55");
  await custom.locator('input[name="minRunWeeks"]').fill("5");
  await custom.locator('input[name="bookingNoticeWeeks"]').fill("12");
  await custom.locator('select[name="exclusivity"]').selectOption("first-release");
  await custom.locator('select[name="marketing"]').selectOption("studio");
  await custom.locator('input[name="guaranteedFilms"]').fill("1");
  await custom.locator('input[name="optionFilms"]').fill("4");
  await custom.locator('input[name="performanceThreshold"]').fill("50000");
  await custom.locator('input[name="grant"]').fill("180");
  await custom.locator('input[name="revolver"]').fill("2000");
  await custom.locator('input[name="revolverYears"]').fill("5");
  assert.equal(await custom.locator('[data-format-screens="IMAX"]').isHidden(), true, label + " custom IMAX screens hidden until checked");
  await custom.locator('input[name="format_imax"]').check();
  assert.equal(await custom.locator('[data-format-screens="IMAX"]').isHidden(), false, label + " custom IMAX screens appear when checked");
  await custom.locator('input[name="format_3d"]').check();
  await custom.locator('input[name="format_novux_vision"]').check();
  await custom.locator('input[name="guaranteedImaxScreens"]').fill("60");
  await custom.locator("button").click();
  await click("Distribution Deals");
  await click("Overview & Agreements");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Regal Developmental Distribution Agreement/i, label + " custom Regal deal");
  assert.match(body, /Distribution credit/i);
  assert.match(body, /Regal Cinemas/i);
  assert.match(body, /IMAX/i, label + " sandbox IMAX clause");
  assert.match(body, /3D/i, label + " sandbox 3D clause");

  await click("Productions");
  await click("+ Original project");
  await fill("title", "Format Pilot");
  await fill("premise", "A studio tests premium theatrical formats.");
  await click("Plan film");
  await click("Hire writer");
  await click("Approve screenplay");
  await click("Finish cut");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Format Pilot/i);
  assert.match(body, /IMAX/i, label + " IMAX release option without NovuxVision");
  assert.match(body, /Dolby Cinema|3D/i, label + " third-party formats on booking");
  assert.match(body, /unlock in Research/i, label + " NovuxVision still locked on booking");
  const book = p.locator('form[data-action="market"]');
  await book.locator('input[name="format_imax"]').check();
  await book.locator('input[name="format_3d"]').check();
  await book.locator('input[name="wait"]').fill("8");
  await click("Book release");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Scheduled|Opens|Confirmed|Format Pilot/i, label + " IMAX film booked");

  await click("Distribution Deals");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Format Pilot/i, label + " booking lists the film");
  assert.match(body, /IMAX/i, label + " booking shows IMAX");

  await click("Release Calendar");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Regal Cinemas|window/i, label + " contractual window visible");
  assert.match(body, /IMAX/i, label + " calendar commitment shows format clause");

  assert.equal(errors.length, 0, label + " console/page errors: " + errors.join(" | "));
  await p.close();
}

try {
  await runViewport({ width: 1280, height: 900 }, "desktop");
  await runViewport({ width: 390, height: 844 }, "mobile");
  console.log("studio-distribution-smoke: PASS desktop + mobile");
} finally {
  await browser.close();
}
