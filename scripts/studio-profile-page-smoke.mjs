import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/local/bin/google-chrome",
});

const shotDir = process.env.STUDIO_PROFILE_SHOTS || "";
if (shotDir) mkdirSync(shotDir, { recursive: true });

async function openStudio(page) {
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
  await click("Open studio →");
  await click("Box Office");
  return click;
}

async function assertDirectoryFits(page, viewport) {
  const wrap = page.locator(".studio-dir .scroll").first();
  await wrap.waitFor();
  const metrics = await wrap.evaluate((el) => {
    const table = el.querySelector("table");
    const last = table?.querySelector("thead th:last-child");
    const wrapBox = el.getBoundingClientRect();
    const lastBox = last?.getBoundingClientRect();
    return {
      wrapWidth: wrapBox.width,
      tableScroll: table?.scrollWidth || 0,
      wrapScroll: el.scrollWidth,
      lastRight: lastBox ? lastBox.right : 0,
      lastLeft: lastBox ? lastBox.left : 0,
      wrapRight: wrapBox.right,
      lastText: last?.textContent || "",
    };
  });
  assert.match(metrics.lastText, /Historical Records/i);
  if (viewport.width >= 1280) {
    assert.ok(
      metrics.lastRight <= metrics.wrapRight + 1,
      "Historical Records column is clipped on desktop: lastRight=" +
        metrics.lastRight +
        " wrapRight=" +
        metrics.wrapRight,
    );
    assert.ok(
      metrics.wrapScroll <= metrics.wrapWidth + 2,
      "Directory table overflows desktop wrapper: scrollWidth=" + metrics.wrapScroll + " clientWidth=" + metrics.wrapWidth,
    );
  } else {
    const overflowX = await wrap.evaluate((el) => getComputedStyle(el).overflowX);
    assert.ok(["auto", "scroll"].includes(overflowX), "Mobile directory wrapper should scroll horizontally");
    assert.ok(
      metrics.wrapScroll > metrics.wrapWidth,
      "Mobile directory table should extend past the viewport so remaining columns can be scrolled into view",
    );
  }
}

async function runViewport(viewport, label) {
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  const baseUrl = process.argv[2] || "http://localhost:3000";
  await page.goto(new URL("/play/studio-empire/game.html", baseUrl).href);
  const click = await openStudio(page);

  let body = await page.locator("main.desk").innerText();
  assert.match(body, /This week/i);
  assert.match(body, /Industry Market Share & Studio Directory/i);
  await assertDirectoryFits(page, viewport);
  if (shotDir) await page.screenshot({ path: shotDir + "/studio_directory_" + label + ".png", fullPage: true });

  await page.locator('button[data-action="inspectStudio"][data-id="Marvel Studios"]').click();
  body = await page.locator("main.desk").innerText();
  assert.match(body, /Marvel Studios/i);
  assert.match(body, /← Back to Studio Directory/i);
  assert.doesNotMatch(body, /This week/i);
  assert.doesNotMatch(body, /Industry Market Share & Studio Directory/i);
  assert.equal(await page.locator(".studio-profile").count(), 1);

  for (const tab of ["Overview", "Filmography", "Leadership & Ownership", "Market & Slate"]) {
    await page.getByRole("tab", { name: tab, exact: true }).click();
    body = await page.locator("main.desk").innerText();
    assert.match(body, new RegExp(tab.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
    assert.doesNotMatch(body, /This week/i);
    assert.doesNotMatch(body, /Industry Market Share & Studio Directory/i);
    if (tab === "Filmography") assert.match(body, /Avengers: Endgame/i);
    if (tab === "Leadership & Ownership") assert.match(body, /Kevin Feige/i);
    if (tab === "Overview" && shotDir) {
      await page.screenshot({ path: shotDir + "/studio_profile_overview_" + label + ".png", fullPage: true });
    }
    if (tab === "Filmography" && shotDir) {
      await page.screenshot({ path: shotDir + "/studio_profile_filmography_" + label + ".png", fullPage: true });
    }
  }

  await page.locator('button.studio-parent-pill[data-action="inspectStudio"]').click();
  body = await page.locator("main.desk").innerText();
  assert.match(body, /The Walt Disney Company/i);
  assert.equal(await page.locator(".studio-profile").count(), 1);
  assert.doesNotMatch(body, /Industry Market Share & Studio Directory/i);

  await click("← Back to Studio Directory");
  body = await page.locator("main.desk").innerText();
  assert.match(body, /This week/i);
  assert.match(body, /Industry Market Share & Studio Directory/i);

  await click("Parent Companies (Consolidated)");
  body = await page.locator("main.desk").innerText();
  assert.match(body, /Parent Companies · Consolidated Market Share/i);
  await page.locator('button[data-action="inspectStudio"][data-id="parent:The Walt Disney Company"]').click();
  body = await page.locator("main.desk").innerText();
  assert.match(body, /The Walt Disney Company/i);
  assert.doesNotMatch(body, /Parent Companies · Consolidated Market Share/i);
  await click("← Back to Studio Directory");
  body = await page.locator("main.desk").innerText();
  assert.match(body, /Parent Companies · Consolidated Market Share/i);

  assert.deepEqual(errors, [], "Unexpected browser/console errors: " + errors.join("; "));
  await page.close();
}

try {
  await runViewport({ width: 1280, height: 900 }, "desktop");
  await runViewport({ width: 390, height: 844 }, "mobile");
  console.log("Studio profile page smoke passed (desktop 1280x900 and mobile 390x844)");
} finally {
  await browser.close();
}
