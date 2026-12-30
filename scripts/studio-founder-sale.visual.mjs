/**
 * Capture the founder share-sale preview at 1280px via the real in-game path.
 * Usage: node scripts/studio-founder-sale.visual.mjs [baseUrl] [outDir]
 */
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../work/studio-empire/", import.meta.url));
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
      resolve({ server, baseUrl: "http://127.0.0.1:" + port });
    });
  });
}

const outDir = process.argv[3] || "/opt/cursor/artifacts";
mkdirSync(outDir, { recursive: true });

const hosted = process.argv[2] ? { server: null, baseUrl: process.argv[2] } : await startStaticServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/local/bin/google-chrome",
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.setDefaultTimeout(25000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error" && !/favicon\.ico/.test(m.text()) && !/404/.test(m.text())) errors.push(m.text());
});

const openNavFor = async (btn) => {
  if (!(await btn.count())) return;
  const grp = btn.locator("xpath=ancestor::details[contains(@class,'nav-group')]");
  if ((await grp.count()) && !(await grp.first().evaluate((e) => e.open))) {
    await grp.first().locator("summary").click();
  }
};
const click = async (name) => {
  const vis = page.getByRole("button", { name, exact: true }).first();
  const b = page.getByRole("button", { name, exact: true, includeHidden: true }).first();
  await b.waitFor({ state: "attached" });
  if (await vis.isVisible()) return vis.click();
  await openNavFor(b);
  return b.click();
};

try {
  await page.goto(new URL("/game.html", hosted.baseUrl).href);
  await click("Sandbox Mode");
  const scenario = page.locator('form[data-action="new"] select[name="scenario"]');
  if (await scenario.count()) {
    await scenario.selectOption({ label: "Unlimited Hollywood" });
  }
  await click("Start Sandbox");
  await page.waitForSelector("main.desk");

  await page.evaluate(async () => {
    const { load, save } = await import("/saves.js");
    const { command } = await import("/engine.js");
    let s = await load(4);
    s.cash = 8_000_000;
    s = command(s, "launchIPO", { ticker: "NVX", floatPct: 18 });
    await save(4, s);
  });
  await page.reload();
  const header = page.locator("header span").first();
  const loadBtn = page.getByRole("button", { name: "Load", exact: true }).first();
  await header.or(loadBtn).waitFor();
  if (await loadBtn.isVisible()) await loadBtn.click();
  await header.waitFor();

  await click("Finances");
  await click("Cap Table & Startup");
  await page.locator('.cap-startup-tabs button[data-action="capTableTab"]', { hasText: "IPO" }).click();
  await page.locator('.ipo-sub-tabs button[data-action="ipoSubTab"]', { hasText: "Capital Actions" }).click();

  const card = page.locator(".founder-sale-card");
  await card.waitFor({ state: "visible" });
  await card.locator('[name="salePct"]').fill("5");
  await card.locator('[name="salePct"]').dispatchEvent("change");
  await card.getByRole("button", { name: "Review Personal Sale" }).click();

  const preview = page.locator(".founder-sale-card");
  await preview.locator(".stats small", { hasText: /^Discount$/ }).waitFor();
  const text = await preview.innerText();
  assert.match(text, /Discount/i);
  assert.match(text, /Price Per Share/i);
  assert.match(text, /Personal Proceeds/i);
  assert.match(text, /Expected Price Drop/i);
  assert.match(text, /Share Price After/i);
  assert.match(text, /Confirm Personal Sale/i);

  const clip = await preview.evaluate((el) => {
    const cardBox = el.getBoundingClientRect();
    const nodes = [...el.querySelectorAll(".stats b, .stats small, h4, p, button, label")];
    const clipped = nodes.filter((node) => {
      const r = node.getBoundingClientRect();
      return r.width > 0 && (r.right > cardBox.right + 2 || r.left < cardBox.left - 2);
    }).length;
    const overflow = el.scrollWidth > el.clientWidth + 2;
    return { clipped, overflow, cardWidth: cardBox.width, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth };
  });
  assert.equal(clip.overflow, false, "founder sale card overflow " + JSON.stringify(clip));
  assert.equal(clip.clipped, 0, "founder sale preview clipped " + JSON.stringify(clip));

  await preview.scrollIntoViewIfNeeded();
  const file = outDir + "/founder-sale-preview-1280.png";
  await page.screenshot({ path: file, fullPage: false });
  console.log("saved", file, clip);
  assert.deepEqual(errors, [], "console errors: " + errors.join("; "));
} finally {
  await browser.close();
  hosted.server?.close();
}
