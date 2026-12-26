import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});

async function runViewport(viewport, label) {
  const p = await browser.newPage({ viewport });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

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

  await click("Sandbox Mode");
  await click("Start Sandbox");
  await click("Distribution Deals");
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /Theatrical distribution/i, label + " distribution page");
  assert.match(body, /Negotiate a new agreement/i);
  assert.match(body, /Custom distribution agreement/i);

  const form = p.locator('form[data-action="distNegotiate"]');
  await form.locator('select[name="kind"]').selectOption("exhibition");
  await form.locator('select[name="exhibitor"]').selectOption("regal");
  await form.locator('input[name="studioShare"]').fill("45");
  await form.locator('input[name="bookingNoticeWeeks"]').fill("8");
  await form.locator("button").click();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Regal Cinemas/i, label + " signed exhibition deal");

  await click("Sandbox Controls");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Custom distribution agreement/i, label + " sandbox builder");
  const custom = p.locator('form[data-action="distSandboxCreate"]');
  await custom.locator('input[name="title"]').fill("Regal Developmental Distribution Agreement");
  await custom.locator('select[name="kind"]').selectOption("exhibition");
  await custom.locator('select[name="exhibitor"]').selectOption("regal");
  await custom.locator('input[name="signedYear"]').fill("2016");
  await custom.locator('input[name="signedMonth"]').fill("7");
  await custom.locator('input[name="signedDay"]').fill("22");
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
  await custom.locator("button").click();
  await click("Distribution Deals");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Regal Developmental Distribution Agreement/i, label + " custom Regal deal");
  assert.match(body, /Distribution credit/i);
  assert.match(body, /Regal Cinemas/i);

  assert.equal(errors.length, 0, label + " console/page errors: " + errors.join(" | "));
  await p.close();
}

try {
  await runViewport({ width: 1280, height: 900 }, "desktop");
  await runViewport({ width: 390, height: 844 }, "mobile");
} finally {
  await browser.close();
}
