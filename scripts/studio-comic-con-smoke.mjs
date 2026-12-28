import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});

const baseUrl = process.argv[2] || "http://localhost:3000";

async function runCheck(viewport, label) {
  const p = await browser.newPage({ viewport });
  p.setDefaultTimeout(15000);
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

  // Start Career in 2016
  const form = p.locator('form[data-action="new"]');
  await form.locator('input[name="studio"]').fill("Beacon Pictures");
  await form.locator('input[name="year"]').fill("2016");
  await click("Open studio →");

  // Confirm NO new permanent sidebar tab was added for Presentations
  const navText = await p.locator("aside nav").innerText();
  assert.ok(!/Slate Presentation|Comic-Con Builder/i.test(navText), "No new permanent sidebar tab");

  // Navigate to Industry Events -> Roadmaps to add a regular + secret project
  await click("Industry Events");
  await click("Roadmaps");
  const planForm = p.locator('form[data-action="plan"]').first();
  await planForm.evaluate((el) => {
    let cur = el;
    while (cur) {
      if (cur.tagName === "DETAILS") cur.open = true;
      cur = cur.parentElement;
    }
  });
  await planForm.locator('input[name="title"]').fill("Starfall Genesis");
  await planForm.locator('input[name="arc"]').fill("Phase 1");
  await planForm.locator('input[name="wait"]').fill("40");
  await planForm.locator('button[type="submit"], button:not([type])').first().click();

  await planForm.locator('input[name="title"]').fill("Starfall: Classified Finale");
  await planForm.locator('input[name="arc"]').fill("Phase 1");
  await planForm.locator('input[name="wait"]').fill("90");
  await planForm.locator('input[name="secret"]').check();
  await planForm.locator('button[type="submit"], button:not([type])').first().click();

  // Go to Industry Events (Conventions) and use Visual Slate Presentation Builder
  await click("Industry Events");
  const builderHeading = await p.locator("main.desk").innerText();
  assert.match(builderHeading, /Visual Slate Presentation Builder/);

  const liveSvgHtml = async () =>
    p.locator("#slate-live-svg-stage svg, .slate-svg-stage svg").first().evaluate((el) => el.outerHTML);

  const typeWithoutLosingFocus = async (name, text, { clear = true } = {}) => {
    const input = p.locator('input[name="' + name + '"]');
    await input.click();
    if (clear) {
      await input.fill("");
      await input.click();
    }
    await input.evaluate((el) => {
      el.dataset.focusProbe = "keep";
    });
    for (const ch of text) {
      await p.keyboard.type(ch);
      const state = await input.evaluate((el) => ({
        focused: document.activeElement === el,
        probe: el.dataset.focusProbe,
        value: el.value,
        caret: el.selectionStart,
      }));
      assert.equal(state.focused, true, name + " lost focus after typing " + JSON.stringify(ch));
      assert.equal(state.probe, "keep", name + " input was replaced after typing " + JSON.stringify(ch));
      if (state.caret != null) {
        assert.equal(state.caret, state.value.length, name + " caret jumped while typing");
      }
    }
    assert.equal(await input.inputValue(), clear ? text : await input.inputValue());
    return input;
  };

  await typeWithoutLosingFocus("slateTitle", "Hall H Live Title");
  assert.match(await liveSvgHtml(), /Hall H Live Title/);

  await typeWithoutLosingFocus("slateSubtitle", "Typed tagline");
  assert.match(await liveSvgHtml(), /Typed tagline/);

  await typeWithoutLosingFocus("slateBanner", "Phase Two Banner");
  assert.match(await liveSvgHtml(), /PHASE TWO BANNER/);

  await typeWithoutLosingFocus("slateConvName", "WonderCon");
  assert.match(await liveSvgHtml(), /WONDERCON/);
  assert.match(await p.locator("main.desk").innerText(), /Visual Slate Presentation Builder · WonderCon/);

  const yearInput = p.locator('input[name="slateConvYear"]');
  await yearInput.click();
  await yearInput.fill("");
  await yearInput.evaluate((el) => {
    el.dataset.focusProbe = "keep";
  });
  assert.equal(await yearInput.inputValue(), "", "cleared year stays empty instead of becoming 0");
  assert.equal(await yearInput.evaluate((el) => document.activeElement === el && el.dataset.focusProbe === "keep"), true);
  const clearedYearSvg = await liveSvgHtml();
  assert.ok(!clearedYearSvg.includes("COMIC-CON · 0") && !clearedYearSvg.includes("WONDERCON · 0"), "empty year falls back instead of previewing 0");
  for (const ch of "2018") {
    await p.keyboard.type(ch);
    const yearState = await yearInput.evaluate((el) => ({
      focused: document.activeElement === el,
      probe: el.dataset.focusProbe,
      value: el.value,
    }));
    assert.equal(yearState.focused, true, "slateConvYear lost focus while typing");
    assert.equal(yearState.probe, "keep", "slateConvYear input was replaced while typing");
    assert.notEqual(yearState.value, "0");
  }
  assert.equal(await yearInput.inputValue(), "2018");
  assert.match(await liveSvgHtml(), /WONDERCON · 2018/);

  await typeWithoutLosingFocus("slateCustomPrimary", "#ff6600");
  await typeWithoutLosingFocus("slateCustomAccent", "#00ffcc");
  const colorSvg = await liveSvgHtml();
  assert.ok(colorSvg.includes("#ff6600") && colorSvg.includes("#00ffcc"), "custom colors appear in the live preview");

  const titleInput = p.locator('input[name="slateTitle"]');
  await titleInput.click();
  await p.locator('select[name="slateLayout"]').selectOption("timeline");
  await p.locator('select[name="slateTheme"]').selectOption("crimson-premiere");
  const layoutSvg = await liveSvgHtml();
  assert.ok(layoutSvg.includes("Hall H Live Title"), "layout/theme changes refresh the live preview");
  assert.ok(!layoutSvg.includes("NaN") && !layoutSvg.includes("undefined"));

  for (const name of ["slateTeaserTitle", "slateTeaserWindow"]) {
    await typeWithoutLosingFocus(name, name === "slateTeaserTitle" ? "Untitled Probe" : "Summer 2022");
  }

  // Secret project must NOT be checked by default
  const secretCheckbox = p.locator('.slate-pick-row.is-secret input[type="checkbox"]').first();
  await secretCheckbox.waitFor({ state: "attached" });
  assert.equal(await secretCheckbox.isChecked(), false, "Secret project unchecked by default");

  // Explicitly select the secret project & add an untitled teaser
  await secretCheckbox.evaluate((el) => {
    const det = el.closest("details");
    if (det) det.open = true;
  });
  await secretCheckbox.check();
  await click("+ Add Teaser");

  // Switch layout to studio-slate and verify live SVG renders with zero NaN
  await p.locator('select[name="slateLayout"]').selectOption("studio-slate");
  const liveSvg = await p.locator(".slate-svg-stage svg").first().evaluate((el) => el.outerHTML);
  assert.ok(liveSvg.includes("STARFALL GENESIS") || liveSvg.includes("Starfall Genesis"), "Live SVG shows selected title");
  assert.ok(!liveSvg.includes("NaN") && !liveSvg.includes("undefined"), "Live SVG has no NaN/undefined");

  // Open Preview Full-Screen Reveal -> Reveal Next -> Reveal All -> Escape
  await click("Preview Full-Screen Reveal ▸");
  await p.locator("[data-slate-modal]").waitFor({ state: "visible" });
  assert.match(await p.locator(".slate-step-counter").innerText(), /^0 \//);
  await click("Reveal Next ▸");
  assert.match(await p.locator(".slate-step-counter").innerText(), /^1 \//);
  await click("Reveal All");
  await p.locator(".slate-modal-summary").waitFor({ state: "visible" });

  // Trigger SVG & PNG exports inside modal without errors
  const modal = p.locator("[data-slate-modal]");
  const [svgDl] = await Promise.all([
    p.waitForEvent("download"),
    modal.getByRole("button", { name: "Export SVG", exact: true }).click(),
  ]);
  assert.match(svgDl.suggestedFilename(), /\.svg$/);

  const [pngDl] = await Promise.all([
    p.waitForEvent("download"),
    modal.getByRole("button", { name: "Export PNG (2×)", exact: true }).click(),
  ]);
  assert.match(pngDl.suggestedFilename(), /\.png$/);

  // Exit modal via Escape key
  await p.keyboard.press("Escape");
  await p.locator("[data-slate-modal]").waitFor({ state: "detached" });

  // Publish Official Presentation & verify immutable archive
  const pubBtn = p.locator('button[data-action="slatePublish"]').first();
  await pubBtn.click();
  await p.locator("[data-slate-modal]").waitFor({ state: "visible" });
  await click("Exit (Esc)");

  // Verify archive appears in Convention Visual Slate Archives
  const eventsText = await p.locator("main.desk").innerText();
  assert.match(eventsText, /Convention Visual Slate Archives \(1\)/);

  // Navigate to Film Database & Archives -> Studio Archives and verify archive replay works there too
  await click("Film Database & Archives");
  await click("Studio Archives");
  const archText = await p.locator("main.desk").innerText();
  assert.match(archText, /Comic-Con & Convention Visual Slate Archives \(1\)/);
  await click("Replay Full-Screen");
  await p.locator("[data-slate-modal]").waitFor({ state: "visible" });
  assert.match(await p.locator(".slate-mode-badge").innerText(), /ARCHIVE REPLAY/);
  await click("Exit (Esc)");

  assert.deepEqual(errors, [], `${label}: zero console/page errors`);
  await p.close();
  console.log(`PASS [${label}] Comic-Con visual slate builder, reveal, export, publish & archive replay`);
}

try {
  await runCheck({ width: 1280, height: 900 }, "Desktop 1280x900");
  await runCheck({ width: 390, height: 844 }, "Mobile 390x844");
} finally {
  await browser.close();
}
