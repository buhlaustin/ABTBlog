import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/local/bin/google-chrome",
});

const baseUrl = process.argv[2] || "http://localhost:3000";
const shotDir = process.env.STREAM_SHOT_DIR || "";
if (shotDir) mkdirSync(shotDir, { recursive: true });

async function runViewport(viewport, label) {
  const p = await browser.newPage({ viewport });
  p.setDefaultTimeout(20000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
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
  const shot = async (name) => {
    if (!shotDir) return;
    await p.screenshot({ path: `${shotDir}/${label}-${name}.png`, fullPage: true });
  };

  await click("Sandbox Mode");
  await p.locator('[name="scenario"]').selectOption({ label: "Instant Producer" });
  await p.locator('[name="cash"]').fill("500000");
  await p.getByText("Empire modifiers", { exact: true }).click();
  await p.locator('[name="openStreaming"]').check();
  await p.locator('[name="studio"]').fill("Signal Pictures");
  await p.locator('[name="producer"]').fill("Austin Buhl");
  await click("Start Sandbox");

  const streamingNav = p.locator('aside button[data-action="page"]', { hasText: /^Streaming$/ });
  assert.equal(await streamingNav.count(), 1, label + ": one Streaming page");
  await openNavFor(streamingNav.first());
  await streamingNav.first().click();
  assert.equal(await p.locator("main.desk h2").innerText(), "Streaming");

  for (const tab of [
    "Overview",
    "My Catalog",
    "Licensing Marketplace",
    "Originals",
    "Subscription Management",
    "Licensing Agreements",
  ]) {
    await click(tab);
    const body = await p.locator("main.desk").innerText();
    assert.match(body, new RegExp(tab.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
    assert.doesNotMatch(body, /title\(s\)/);
    assert.doesNotMatch(body, /\brevshare\b|\bstreaming-license\b/);
    await shot(tab.toLowerCase().replace(/\s+/g, "-"));
  }

  await click("Licensing Marketplace");
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /Packages & Bundles/);
  assert.match(body, /Sort by/);
  assert.match(body, /Affordable Only/);
  assert.match(body, /Page 1 of/);
  assert.doesNotMatch(body, /1 title\(s\)/);
  const cards = p.locator(".stream-offer");
  assert.ok((await cards.count()) >= 1 && (await cards.count()) <= 15, label + ": paginated marketplace cards");
  const firstTitle = await cards.first().locator("strong").innerText();
  await p.getByRole("button", { name: "Next", exact: true }).click();
  const secondTitle = await p.locator(".stream-offer").first().locator("strong").innerText();
  assert.notEqual(firstTitle, secondTitle, label + ": pagination changes offers");
  await p.getByRole("button", { name: "Previous", exact: true }).click();
  await p.locator('[name="streamSort"]').selectOption("priceAsc");
  await p.locator('[name="streamAffordable"]').check();
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Affordable Only/);

  await p.locator('[data-stream-pack="packages"]').click();
  const offer = p.locator(".stream-offer").first();
  const countText = await offer.innerText();
  assert.match(countText, /\d+ (titles|series)/);
  await offer.locator("summary").click();
  await offer.locator('form[data-action="signStreamLicense"] button').click();
  await click("Licensing Agreements");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Exclusive|Non-exclusive|Pay upfront|Weekly payments|Licensing Agreements/i);
  assert.doesNotMatch(body, /\brevshare\b/);
  assert.match(body, /Pay upfront|Weekly payments|Revenue share/);

  await click("Overview");
  await p.locator('form[data-action="launch"] input[name="title"]').fill("Signal Play");
  await p.locator('form[data-action="launch"] button').click();
  await click("+1 week");
  await click("My Catalog");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Licensed/);
  assert.equal(await p.locator('aside button[data-action="page"]', { hasText: /^Streaming$/ }).count(), 1);

  for (const tab of [
    "Overview",
    "My Catalog",
    "Licensing Marketplace",
    "Originals",
    "Subscription Management",
    "Licensing Agreements",
  ]) {
    await click(tab);
    await shot("after-" + tab.toLowerCase().replace(/\s+/g, "-"));
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 24, label + " " + tab + " horizontal overflow " + overflow);
  }

  assert.equal(errors.length, 0, label + " console/page errors: " + errors.join(" | "));
  await p.close();
}

try {
  await runViewport({ width: 1280, height: 900 }, "desktop");
  await runViewport({ width: 390, height: 844 }, "mobile");
  console.log("streaming management smoke ok");
} finally {
  await browser.close();
}
