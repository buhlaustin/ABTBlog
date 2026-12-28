import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

const artifactDir = process.env.CAP_TABLE_ARTIFACT_DIR || "";
if (artifactDir) mkdirSync(artifactDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/google-chrome",
});

const baseUrl = process.argv[2] || "http://localhost:3000";

const SUB_TABS = [
  ["Cap Table", /Capitalization Table & Ownership/i],
  ["Financing Hub", /Corporate Lifecycle & Financing Hub/i],
  ["Credit & Liquidity", /Studio Credit & Revolving Liquidity Stack/i],
  ["Capital Structure", /Capital Structure/i],
  ["IPO", /Public Company & IPO/i],
  ["History", /Permanent Funding History|Corporate Lifecycle Milestones|Recent Applications/i],
];

async function runCheck(viewport, label) {
  const context = await browser.newContext({ viewport });
  const p = await context.newPage();
  p.setDefaultTimeout(20000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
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

  // Bootstrapped $0 start surfaces financing Apply buttons for clipping checks
  await click("Career Mode");
  const form = p.locator('form[data-action="new"]');
  await form.waitFor({ state: "visible" });
  const preset = form.locator('select[name="startPreset"]');
  if (await preset.count()) await preset.selectOption("bootstrapped");
  await click("Open studio →");

  // Finance -> Cap Table & Startup
  await click("Finances");
  await click("Cap Table & Startup");

  const shell = p.locator(".cap-startup-shell");
  await shell.waitFor({ state: "visible" });
  assert.equal(await p.locator(".cap-startup-tabs").count(), 1, label + ": sub-tab bar must render");
  assert.equal(await p.locator('.cap-startup-tabs button[data-action="capTableTab"]').count(), 6);

  for (const [tabName, bodyRe] of SUB_TABS) {
    await p.locator(`.cap-startup-tabs button[data-action="capTableTab"]`, { hasText: tabName }).click();
    const selected = p.locator(`.cap-startup-tabs button.selected[data-action="capTableTab"]`);
    assert.equal(await selected.innerText(), tabName, label + ": active tab should be " + tabName);
    const deskText = await p.locator("main.desk").innerText();
    assert.match(deskText, /Founder Ownership/i);
    assert.match(deskText, bodyRe);

    const box = await p.locator("main.desk").evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    assert.ok(
      box.scrollWidth <= box.clientWidth + 2,
      label + " / " + tabName + ": must not require horizontal scrolling (scrollWidth=" + box.scrollWidth + " clientWidth=" + box.clientWidth + ")",
    );

    if (tabName === "Financing Hub") {
      const applyBtns = p.locator('.cap-financing-table button:has-text("Apply")');
      assert.ok((await applyBtns.count()) > 0, label + ": Financing Hub must show Apply buttons");
      const firstApply = applyBtns.first();
      const clip = await firstApply.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const desk = el.closest("main.desk") || document.body;
        const dr = desk.getBoundingClientRect();
        return {
          right: r.right,
          deskRight: dr.right,
          clipped: r.right > dr.right + 1 || r.width < 2 || r.height < 2,
          text: (el.textContent || "").trim(),
        };
      });
      assert.equal(clip.clipped, false, label + ": Apply button must not be clipped at right edge (" + JSON.stringify(clip) + ")");
      assert.match(clip.text, /Apply/);
    }

    if (artifactDir) {
      const slug = tabName.toLowerCase().replace(/[^a-z0-9]+/g, "_");
      const size = viewport.width + "x" + viewport.height;
      await p.screenshot({
        path: artifactDir + "/cap_" + size + "_" + slug + ".png",
        fullPage: true,
      });
    }
  }

  // Stale-alert dismiss control exists after a fresh accept (UI only)
  await p.locator(`.cap-startup-tabs button[data-action="capTableTab"]`, { hasText: "Financing Hub" }).click();
  const apply = p.locator('button[data-action="applyForFinancing"]').first();
  if (await apply.count()) {
    await apply.click();
    // Banner may or may not appear depending on accept odds; dismiss control only when present.
    const dismiss = p.locator('button[data-action="dismissCapTableAlert"]');
    if (await dismiss.count()) {
      await dismiss.click();
      assert.equal(await dismiss.count(), 0, label + ": dismiss must hide the alert banner");
    }
  }

  assert.deepEqual(errors, [], label + ": Zero console/page errors");
  await p.close();
  await context.close();
  console.log("PASS:", label);
}

await runCheck({ width: 1280, height: 800 }, "Desktop 1280x800");
await runCheck({ width: 1400, height: 900 }, "Desktop 1400x900");

await browser.close();
