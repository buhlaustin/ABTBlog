import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/local/bin/google-chrome",
});

const baseUrl = process.argv[2] || "http://localhost:3000";

async function runViewport(viewport, label) {
  const p = await browser.newPage({ viewport });
  p.setDefaultTimeout(15000);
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
  }

  await click("Licensing Marketplace");
  const offer = p.locator("details").filter({ has: p.locator('form[data-action="signStreamLicense"]') }).first();
  await offer.locator("summary").click();
  await offer.locator('form[data-action="signStreamLicense"] button').click();
  await click("Licensing Agreements");
  let body = await p.locator("main.desk").innerText();
  assert.match(body, /streaming license|Exclusive|Non-exclusive|Licensing Agreements/i);

  await click("Overview");
  await p.locator('form[data-action="launch"] input[name="title"]').fill("Signal Play");
  await p.locator('form[data-action="launch"] button').click();
  await click("+1 week");
  await click("My Catalog");
  body = await p.locator("main.desk").innerText();
  assert.match(body, /Licensed/);
  assert.equal(await p.locator('aside button[data-action="page"]', { hasText: /^Streaming$/ }).count(), 1);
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
