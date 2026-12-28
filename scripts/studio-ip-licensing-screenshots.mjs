import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

const outDir = process.env.ARTIFACT_DIR || "/opt/cursor/artifacts";
mkdirSync(outDir, { recursive: true });

const viewports = [
  { width: 1280, height: 800, tag: "1280x800" },
  { width: 1400, height: 900, tag: "1400x900" },
];

const tabs = [
  ["portfolio", "IP Portfolio"],
  ["license", "Sign Licensing Deal"],
  ["contracts", "Contracts & History"],
  ["commission", "Commission Original IP"],
];

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});

try {
  const baseUrl = process.argv[2] || "http://localhost:3000";
  const page = await browser.newPage({ viewport: viewports[0] });
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  await page.goto(new URL("/play/studio-empire/game.html", baseUrl).href);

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
  await click("IP & Licensing");

  // Seed portfolio with a long eligibility string so clipping would show if present
  await page.locator('button[data-action="ipSubTab"][data-id="commission"]').click();
  await page.locator('form[data-action="commissionOriginalIp"] input[name="title"]').fill("Chronicles of the Franchise Sequel Television Series Spin-Off");
  await page.locator('form[data-action="commissionOriginalIp"] button:not([type="button"])').click();
  await page.locator('button[data-action="ipSubTab"][data-id="portfolio"]').click();
  await page.locator('button[data-action="licenseIpPrefill"]').first().click();
  await page.locator('form[data-action="licenseIpDeal"] select[name="category"]').selectOption("video_game");
  await page.locator('form[data-action="licenseIpDeal"] button.gold').click();
  await page.locator('button[data-action="ipSubTab"][data-id="portfolio"]').click();

  for (const vp of viewports) {
    await page.setViewportSize(vp);
    for (const [id, label] of tabs) {
      await page.locator(`button[data-action="ipSubTab"][data-id="${id}"]`).click();
      await page.waitForTimeout(200);
      const desk = page.locator("main.desk");
      await desk.waitFor({ state: "visible" });

      const metrics = await page.evaluate(() => {
        const root = document.querySelector("main.desk") || document.body;
        const scrollers = [document.documentElement, document.body, root, ...root.querySelectorAll("*")];
        let maxOverflow = 0;
        let offender = "";
        for (const el of scrollers) {
          const overflow = (el.scrollWidth || 0) - (el.clientWidth || 0);
          if (overflow > maxOverflow) {
            maxOverflow = overflow;
            offender = (el.className || el.tagName || "").toString().slice(0, 120);
          }
        }
        const kpi = root.querySelector(".ip-kpis");
        const kpiRect = kpi?.getBoundingClientRect();
        const clipped = [...root.querySelectorAll(".ip-portfolio-table td, .ip-eligibility, .ip-deal-preview, .form-actions button")]
          .some((el) => {
            const r = el.getBoundingClientRect();
            return r.right > window.innerWidth + 1;
          });
        return {
          docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          deskOverflow: root.scrollWidth - root.clientWidth,
          maxOverflow,
          offender,
          clipped,
          kpiCols: kpi ? getComputedStyle(kpi).gridTemplateColumns.split(" ").length : 0,
          kpiWidth: kpiRect ? Math.round(kpiRect.width) : 0,
        };
      });

      assert.ok(metrics.docOverflow <= 0, `${vp.tag} ${label}: document horizontal overflow ${metrics.docOverflow}`);
      assert.ok(metrics.deskOverflow <= 0, `${vp.tag} ${label}: desk horizontal overflow ${metrics.deskOverflow}`);
      assert.ok(metrics.maxOverflow <= 1, `${vp.tag} ${label}: element overflow ${metrics.maxOverflow} on ${metrics.offender}`);
      assert.equal(metrics.clipped, false, `${vp.tag} ${label}: right-edge clipping detected`);
      if (vp.width >= 1280) {
        assert.equal(metrics.kpiCols, 4, `${vp.tag} ${label}: KPI strip should be 4 columns`);
      }

      const file = join(outDir, `ip-licensing-${id}-${vp.tag}.png`);
      await desk.screenshot({ path: file });
      console.log("saved", file, metrics);
    }
  }

  assert.deepEqual(errors, [], "Unexpected browser/console errors: " + errors.join("; "));
  console.log("IP licensing screenshots captured with zero horizontal overflow");
} finally {
  await browser.close();
}
