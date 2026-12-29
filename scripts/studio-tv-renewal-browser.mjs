import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const base = process.argv[2] || "http://127.0.0.1:8765/game.html";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.setDefaultTimeout(20000);

const click = async (name) => {
  const b = page.getByRole("button", { name, exact: true, includeHidden: true }).first();
  await b.waitFor({ state: "attached" });
  const vis = page.getByRole("button", { name, exact: true }).first();
  if (await vis.isVisible()) return vis.click();
  const grp = b.locator("xpath=ancestor::details[contains(@class,'nav-group')]");
  if ((await grp.count()) && !(await grp.first().evaluate((e) => e.open))) await grp.first().locator("summary").click();
  return b.click();
};

const form = () => page.locator("#tv-renewal-form");
const field = (name) => form().locator('[name="' + name + '"]');

async function snapshot() {
  return {
    episodes: await field("episodes").inputValue(),
    budget: await field("budgetPerEpisode").inputValue(),
    cadence: await field("releaseCadence").inputValue(),
    distribution: await field("distribution").inputValue(),
    partner: await field("partner").inputValue(),
    showrunner: await field("showrunnerId").inputValue(),
    cast: await field("castSlot0").inputValue(),
    seasons: await field("seasonsOrdered").inputValue(),
    selected: await page.locator(".tv-renewal-top").innerText(),
    cost: await page.locator(".tv-renewal-stats").innerText(),
  };
}

async function assertKept(expected, label) {
  const now = await snapshot();
  for (const [key, value] of Object.entries(expected)) {
    assert.equal(now[key], String(value), label + " lost " + key);
  }
  assert.match(now.selected, new RegExp("Selected partner: " + now.partner));
  assert.match(now.cost, /total cost/i, label + " lost the cost figures");
  return now;
}

try {
  await page.goto(base);
  await click("Open studio →");
  await click("Television");
  await page.locator('button[data-action="tvSubTab"][data-id="greenlight"]').click();
  await page.locator('form[data-action="createTvSeries"] input[name="title"]').fill("Renewal Terms");
  await page.locator('form[data-action="createTvSeries"] select[name="format"]').selectOption("Ongoing Series");
  await page.locator('form[data-action="createTvSeries"] input[name="episodes"]').fill("6");
  await page.locator('form[data-action="createTvSeries"] input[name="budgetPerEpisode"]').fill("1500");
  await page.locator('form[data-action="createTvSeries"] select[name="distribution"]').selectOption("Broadcast/Cable");
  await page.locator('form[data-action="createTvSeries"] button').click();

  for (let i = 0; i < 40; i++) {
    await page.locator('button[data-action="tvSubTab"][data-id="shows"]').click();
    const text = await page.locator("main.desk").innerText();
    if (text.includes("Renew S2")) break;
    const release = page.locator('button[data-action="releaseTvSeason"]');
    if (await release.count()) await release.first().click();
    await page.getByRole("button", { name: "+1 week" }).click();
  }
  await page.locator('button[data-action="openTvRenewal"]').click();
  await form().waitFor();

  const kept = {};
  const remember = async (label) => {
    const now = await snapshot();
    Object.assign(kept, {
      episodes: now.episodes,
      budget: now.budget,
      cadence: now.cadence,
      distribution: now.distribution,
      partner: now.partner,
      showrunner: now.showrunner,
      cast: now.cast,
      seasons: now.seasons,
    });
    await assertKept(kept, label);
    return now;
  };

  await field("episodes").fill("10");
  await field("episodes").dispatchEvent("change");
  kept.episodes = "10";
  let now = await remember("episodes");
  const costAfterEpisodes = now.cost;

  await field("budgetPerEpisode").fill("1800");
  await field("budgetPerEpisode").dispatchEvent("change");
  kept.budget = "1800";
  now = await remember("budget");
  assert.notEqual(now.cost, costAfterEpisodes, "budget change must update the cost figures");

  await field("releaseCadence").selectOption("Binge");
  kept.cadence = "Binge";
  await remember("cadence");

  await field("distribution").selectOption("Third-Party License");
  kept.distribution = "Third-Party License";
  now = await remember("distribution");
  const partners = await field("partner").locator("option").evaluateAll((els) => els.map((e) => e.value));
  assert.ok(partners.includes(now.partner), "distribution change must switch to a valid partner");
  kept.partner = now.partner;

  const otherNetwork = partners.find((name) => name !== now.partner);
  await field("partner").selectOption(otherNetwork);
  kept.partner = otherNetwork;
  await remember("network");

  const runners = await field("showrunnerId").locator("option").evaluateAll((els) => els.map((e) => e.value));
  const runner = runners.find((id) => id && id !== "PLAYER") || "PLAYER";
  await field("showrunnerId").selectOption(runner);
  kept.showrunner = runner;
  await remember("showrunner");

  const castIds = await field("castSlot0").locator("option").evaluateAll((els) => els.map((e) => e.value).filter(Boolean));
  assert.ok(castIds.length, "cast picker needs a named actor");
  await field("castSlot0").selectOption(castIds[0]);
  kept.cast = castIds[0];
  await remember("cast");

  await field("seasonsOrdered").fill("2");
  await field("seasonsOrdered").dispatchEvent("change");
  kept.seasons = "2";
  await remember("seasons ordered");

  const selectPartner = partners.find((name) => name !== kept.partner);
  await page.locator('button[data-action="shopTvRenewal"][data-id$="|' + selectPartner + '"]').click();
  kept.partner = selectPartner;
  await remember("select partner");

  const offerText = await page.locator(".tv-renewal-stats").innerText();
  await page.locator('form[data-action="counterTvRenewal"] input[name="counterFee"]').fill("100");
  await page.locator('form[data-action="counterTvRenewal"] button').click();
  await remember("counteroffer");
  const afterCounter = await page.locator(".tv-renewal-side").innerText();
  assert.match(afterCounter, /accepted|refused|left these talks/i);
  assert.notEqual(afterCounter, offerText);

  await page.getByRole("button", { name: "Confirm Renewal" }).click();
  await page.locator('button[data-action="tvSubTab"][data-id="shows"]').click();
  const slate = await page.locator("main.desk").innerText();
  assert.match(slate, /S2 \(10 eps\)/);
  assert.match(slate, new RegExp(kept.partner));
  assert.match(slate, /Binge/);

  console.log("TV renewal browser check passed");
} finally {
  await browser.close();
}
