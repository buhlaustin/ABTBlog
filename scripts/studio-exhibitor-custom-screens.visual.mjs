/**
 * Capture custom cinema-chain licensing screenshots at 1280px through in-game navigation.
 * Not part of `npm run test:studio-empire` — CI does not install Playwright.
 *
 * Usage: node scripts/studio-exhibitor-custom-screens.visual.mjs [baseUrl] [outDir]
 */
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../work/studio-empire/", import.meta.url));
const outDir = process.argv[3] || "/opt/cursor/artifacts";
mkdirSync(outDir, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

function startStaticServer() {
  const server = createServer((req, res) => {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    const rel = decodeURIComponent(url.pathname === "/" ? "/game.html" : url.pathname);
    const path = join(root, rel.replace(/^\/+/, ""));
    if (!path.startsWith(root) || !existsSync(path) || !statSync(path).isFile()) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "content-type": MIME[extname(path)] || "application/octet-stream" });
    res.end(readFileSync(path));
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: "http://127.0.0.1:" + port + "/game.html" });
    });
  });
}

const launched = process.argv[2] ? null : await startStaticServer();
const baseUrl = process.argv[2] || launched.baseUrl;

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/google-chrome",
});

async function openNav(page, name) {
  const vis = page.getByRole("button", { name, exact: true }).first();
  const b = page.getByRole("button", { name, exact: true, includeHidden: true }).first();
  await b.waitFor({ state: "attached" });
  if (await vis.isVisible()) return vis.click();
  const grp = b.locator("xpath=ancestor::details[contains(@class,'nav-group')]");
  if ((await grp.count()) && !(await grp.first().evaluate((e) => e.open))) {
    await grp.first().locator("summary").click();
  }
  return b.click();
}

async function layoutCheck(page, label) {
  const metrics = await page.evaluate(() => {
    const desk = document.querySelector("main.desk");
    const form = document.querySelector("form[data-action='licenseNovuxToRival']");
    const quote = document.querySelector(".novux-quote");
    const screens = form?.elements?.licensedScreens;
    const clipped = [form, quote, screens].filter(Boolean).some((el) => {
      const r = el.getBoundingClientRect();
      return r.width < 8 || r.height < 8 || r.right > window.innerWidth + 1 || r.left < -1;
    });
    return {
      doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      body: document.body.scrollWidth - document.body.clientWidth,
      desk: desk ? desk.scrollWidth - desk.clientWidth : 0,
      form: form ? form.scrollWidth - form.clientWidth : 0,
      clipped,
    };
  });
  assert.ok(metrics.doc <= 1, label + " document horizontal scroll " + metrics.doc);
  assert.ok(metrics.body <= 1, label + " body horizontal scroll " + metrics.body);
  assert.ok(metrics.desk <= 1, label + " desk horizontal scroll " + metrics.desk);
  assert.ok(metrics.form <= 1, label + " form horizontal scroll " + metrics.form);
  assert.equal(metrics.clipped, false, label + " form controls are clipped");
  return metrics;
}

async function startMode(page, mode) {
  await page.goto(baseUrl);
  if (mode === "sandbox") {
    await openNav(page, "Sandbox Mode");
    await page.getByRole("button", { name: "Start Sandbox", exact: true }).click();
  } else {
    await page.getByRole("button", { name: "Open studio →" }).click();
  }
  await page.waitForSelector("main.desk");
}

async function unlockVr(page, slot) {
  await page.evaluate(async (slotIndex) => {
    const { load, save } = await import("./saves.js");
    const { initNovux } = await import("./novux.js");
    const s = await load(slotIndex);
    s.cash = 5000000;
    const n = initNovux(s);
    n.techs.novux_vr.unlocked = true;
    n.techs.novux_vr.level = 1;
    n.techs.novux_vr.researching = false;
    await save(slotIndex, s);
  }, slot);
  await page.reload();
  const header = page.locator("header span").first();
  const loadBtn = page.getByRole("button", { name: "Load", exact: true }).first();
  await header.or(loadBtn).waitFor();
  if (await loadBtn.isVisible()) await loadBtn.click();
  await header.waitFor();
}

async function openCustomExhibitorForm(page) {
  await openNav(page, "Research & Development");
  await page.locator('button[data-action="novuxTab"][data-id="licensing"]').click();
  const details = page.locator("details.novux-custom-deal");
  await details.waitFor();
  if (!(await details.evaluate((e) => e.open))) await details.locator("summary").click();
  await page.locator("form[data-action='licenseNovuxToRival'] select[name='partnerType']").selectOption("exhibitor");
  await page.locator("form[data-action='licenseNovuxToRival'] select[name='techId']").selectOption("novux_vr");
  await page.locator("form[data-action='licenseNovuxToRival'] select[name='exhibitorId']").selectOption("amc");
  await page.locator("input[name='licensedScreens']").waitFor();
}

async function typeScreens(page, value) {
  const input = page.locator("input[name='licensedScreens']");
  await input.click();
  await input.fill("");
  await input.type(String(value), { delay: 20 });
  assert.equal(await input.evaluate((el) => document.activeElement === el), true, "Screens input should keep focus while typing");
}

async function runMode(mode) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => d.accept());
  const slot = mode === "sandbox" ? 4 : 0;
  await startMode(page, mode);
  await unlockVr(page, slot);
  await openCustomExhibitorForm(page);

  const screens = page.locator("input[name='licensedScreens']");
  const defaultValue = await screens.inputValue();
  assert.equal(defaultValue, "69", mode + " should prefill the default AMC VR screen count");
  const rangeText = await page.locator(".novux-screen-range").innerText();
  if (mode === "sandbox") {
    assert.match(rangeText, /1–8,000 screens/i);
    await typeScreens(page, 1200);
  } else {
    assert.match(rangeText, /1–207 screens/i);
    await typeScreens(page, 120);
  }
  await page.locator(".novux-quote").getByText("per screen").waitFor();
  const quote = await page.locator(".novux-quote").innerText();
  assert.match(quote, /Installed screens/i);
  assert.equal(/Allowed range/i.test(quote), false, mode + " quote preview should not repeat the allowed range");
  await page.locator("details.novux-custom-deal").scrollIntoViewIfNeeded();
  const shot = `${outDir}/exhibitor-custom-screens-${mode}-1280.png`;
  await page.screenshot({ path: shot, fullPage: false });
  const overflow = await layoutCheck(page, mode);
  assert.equal(errors.length, 0, mode + " page errors: " + errors.join(" | "));
  await page.close();
  return { shot, overflow, quote };
}

async function runResign() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => d.accept());
  await startMode(page, "career");
  await page.evaluate(async () => {
    const { load, save } = await import("./saves.js");
    const { initNovux, signExhibitorContract, novuxWeek } = await import("./novux.js");
    const s = await load(0);
    s.cash = 5000000;
    const n = initNovux(s);
    n.techs.novux_vr.unlocked = true;
    n.techs.novux_vr.level = 1;
    const pay = (st, _f, type, amt) => {
      st.cash += amt;
      (st.ledger ??= []).push([st.week, type, amt, 0]);
    };
    const contract = signExhibitorContract(
      s,
      { techId: "novux_vr", exhibitorId: "amc", termYears: 1, licensedScreens: 207, autoRenew: false },
      pay,
    );
    s.week = contract.endWeek;
    novuxWeek(s, pay);
    await save(0, s);
  });
  await page.reload();
  const header = page.locator("header span").first();
  const loadBtn = page.getByRole("button", { name: "Load", exact: true }).first();
  await header.or(loadBtn).waitFor();
  if (await loadBtn.isVisible()) await loadBtn.click();
  await header.waitFor();
  await openCustomExhibitorForm(page);
  const screens = page.locator("input[name='licensedScreens']");
  assert.equal(await screens.inputValue(), "207", "re-sign should prefill the last contract screen count");
  assert.match(await page.locator(".novux-screen-range").innerText(), /1–621 screens/i);
  await page.locator(".novux-quote").getByText("207").waitFor();
  await page.locator("details.novux-custom-deal").scrollIntoViewIfNeeded();
  const shot = `${outDir}/exhibitor-custom-screens-resign-1280.png`;
  await page.screenshot({ path: shot, fullPage: false });
  const overflow = await layoutCheck(page, "resign");
  assert.equal(errors.length, 0, "resign page errors: " + errors.join(" | "));
  await page.close();
  return { shot, overflow };
}

try {
  const career = await runMode("career");
  const sandbox = await runMode("sandbox");
  const resign = await runResign();
  console.log(JSON.stringify({ career, sandbox, resign }, null, 2));
} finally {
  await browser.close();
  launched?.server.close();
}
