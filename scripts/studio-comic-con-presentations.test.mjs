import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command as act } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { initTelevision } from "../work/studio-empire/tv.js";
import {
  SLATE_LAYOUTS,
  SLATE_THEME_LIST,
  initSlatePresentations,
  collectSlateCandidates,
  createTeaserItem,
  deriveTitleTreatment,
  wrapTitle,
  buildSlateSpec,
  renderSlateSvg,
  saveSlateDraft,
  publishSlatePresentation,
} from "../work/studio-empire/slate-presentation.js";
import {
  createDefaultBuilderState,
  buildActiveSpecFromState,
  applyPresetToBuilder,
  addTeaserToBuilder,
  slugFilename,
  exportSlateSvgFile,
  exportSlatePngFile,
} from "../work/studio-empire/slate-presentation-ui.js";

function assertNoBoxOverlaps(boxes, width, height, label) {
  for (let i = 0; i < boxes.length; i++) {
    const a = boxes[i];
    assert.ok(Number.isFinite(a.x) && Number.isFinite(a.y) && Number.isFinite(a.w) && Number.isFinite(a.h), label + ": finite coords");
    assert.ok(a.w > 0 && a.h > 0, label + ": positive dimensions");
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= width && a.y + a.h <= height, label + ": inside canvas bounds");
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j];
      const overlapX = a.x < b.x + b.w && a.x + a.w > b.x;
      const overlapY = a.y < b.y + b.h && a.y + a.h > b.y;
      assert.ok(!(overlapX && overlapY), `${label}: box ${i} overlaps box ${j}`);
    }
  }
}

function assertValidStandaloneSvg(rendered, label) {
  assert.ok(rendered.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'), label + ": starts with standalone svg");
  assert.ok(rendered.svg.trim().endsWith("</svg>"), label + ": ends with </svg>");
  assert.ok(!rendered.svg.includes("NaN"), label + ": zero NaN");
  assert.ok(!rendered.svg.includes("undefined"), label + ": zero undefined");
  assert.ok(!rendered.svg.includes("http://fonts") && !rendered.svg.includes("https://fonts"), label + ": zero external font URLs");
  assertNoBoxOverlaps(rendered.boxes, rendered.width, rendered.height, label);
}

function makeSampleItems(count) {
  const genres = ["Sci-Fi", "Action", "Fantasy", "Horror", "Comedy", "Drama", "Thriller", "Animation"];
  const formats = ["Film", "TV Series", "Streaming Series", "Season 2", "Special"];
  const windows = ["Summer 2018", "Summer 2018", "Fall 2018", "May 2019", "May 2019", "Holiday 2019", "Spring 2020", "TBD"];
  const brands = ["Apex Odyssey", "Iron Horizon", "Starlight Chronicles", ""];
  return Array.from({ length: count }, (_, i) => ({
    key: "sample-" + i,
    entityType: i % 3 === 1 ? "tv" : "plan",
    title:
      i === 2
        ? "The Extraordinary Chronicles of the Intergalactic Federation: Part Two — Reckoning of the Fallen Stars"
        : i === count - 1
          ? "Untitled Cosmic Finale"
          : "Project Meridian " + (i + 1),
    format: formats[i % formats.length],
    genre: genres[i % genres.length],
    secondaryGenre: i % 2 === 0 ? "Adventure" : "",
    dueWeek: i === count - 1 ? null : 100 + i * 16,
    releaseWindow: windows[i % windows.length],
    brandTitle: brands[i % brands.length],
    universeTitle: i % 2 === 0 ? "Meridian Shared Universe" : "",
    isCrossover: i === count - 1,
    isFinale: i === count - 1,
    isSecret: false,
    isUntitled: i === count - 1,
  }));
}

test("1. All 5 layouts render valid non-overlapping standalone SVGs for 1, 7, and 16+ project slates including overlapping release windows", () => {
  for (const count of [1, 7, 16]) {
    const items = makeSampleItems(count);
    for (const layout of SLATE_LAYOUTS) {
      const spec = buildSlateSpec(null, {
        studioName: "Beacon Pictures",
        conventionName: "San Diego Comic-Con",
        conventionYear: 2018,
        title: "Beacon Hall H Showcase",
        subtitle: "Theatrical & Streaming Slate",
        banner: "Phase Two · The Horizon Saga",
        layout: layout.id,
        themeId: "hall-h-midnight",
        items,
      });
      const rendered = renderSlateSvg(spec);
      assert.equal(rendered.itemCount, count);
      assert.equal(rendered.boxes.length, count);
      assertValidStandaloneSvg(rendered, `${layout.id}/${count}`);

      // Step-by-step partial reveal keeps identical coordinates & valid SVG
      const partial = renderSlateSvg(spec, { revealCount: Math.max(0, Math.floor(count / 2)) });
      assertValidStandaloneSvg(partial, `${layout.id}/${count}/partial`);
      assert.equal(partial.boxes.length, count);
    }
  }
});

test("2. Mixed films, TV/streaming series, specials, very long titles & untitled/TBD teasers render cleanly", () => {
  let s = create({ studio: "Helios Studios", producer: "Alex Mercer", year: 2016, level: 1, cash: 50000 }, 42);
  // Add a franchise, roadmap plan, and TV series + special
  s = act(s, "brand", { title: "Chrono Drift", genre: "Sci-Fi" });
  s = act(s, "plan", {
    title: "Chrono Drift: The Extremely Long Subtitle That Must Wrap Cleanly Without Overflowing Its Card",
    brand: 0,
    arc: "Phase 1",
    wait: 60,
    kind: "Crossover",
  });
  s = act(s, "createTvSeries", {
    title: "Chrono Drift: Academy",
    format: "Streaming Original",
    genre: "Sci-Fi",
    episodes: 8,
    budgetPerEp: 5000,
    brandId: 0,
  });
  // Add a 1-episode TV Special
  initTelevision(s).series.push({
    id: "tv-special-1",
    title: "Chrono Drift Holiday Special",
    format: "Special",
    genre: "Comedy",
    brandId: 0,
    universeId: null,
    seasons: [{ seasonNumber: 1, episodes: 1, stage: "Development", startWeek: s.week, premiereWeek: s.week + 30 }],
  });

  const candidates = collectSlateCandidates(s, { includeSecret: true });
  const teaser = createTeaserItem({ genre: "Horror", format: "Film", releaseWindow: "TBD" });
  assert.ok(candidates.some((c) => c.format === "Film"), "includes Film");
  assert.ok(candidates.some((c) => c.format === "Streaming Series" || c.format === "TV Series"), "includes TV/Streaming Series");
  assert.ok(candidates.some((c) => c.format === "Special"), "includes Special");
  assert.equal(teaser.releaseWindow, "TBD");
  assert.match(teaser.title, /^Untitled Horror/);

  const wrapped = wrapTitle("The Extraordinary Chronicles of the Intergalactic Federation: Part Two", 20, 3);
  assert.ok(wrapped.length <= 3 && wrapped.every((l) => l.length <= 21));

  const spec = buildSlateSpec(s, {
    layout: "studio-slate",
    items: [...candidates, teaser],
  });
  const rendered = renderSlateSvg(spec);
  assertValidStandaloneSvg(rendered, "mixed-media");
  assert.ok(rendered.svg.includes("SPECIAL"));
  assert.ok(rendered.svg.includes("TBD"));
});

test("3. Secret projects stay hidden by default, never leak unannounced cast/plot, and reveal only when explicitly selected & published", () => {
  let s = create({ studio: "Vanguard Pictures", producer: "Jordan Ellis", year: 2016, level: 1, cash: 50000 }, 42);
  s = act(s, "brand", { title: "Nightfall", genre: "Thriller" });
  s = act(s, "plan", { title: "Nightfall Rising", brand: 0, arc: "Phase 1", wait: 45, secret: false });
  s = act(s, "plan", { title: "Nightfall: Secret Protocol", brand: 0, arc: "Phase 1", wait: 90, secret: true });

  // Attach a film with cast & plot details to the secret plan to verify ZERO leakage
  const secretPlan = s.plans.find((p) => p.title === "Nightfall: Secret Protocol");
  const secretCastMember = s.people.find((p) => p.role === "Actor");
  s.films.push({
    id: 999,
    title: "Nightfall: Secret Protocol",
    genre: "Thriller",
    stage: "Development",
    cast: secretCastMember ? [secretCastMember.id] : [],
    plotSummary: "TOP_SECRET_TWIST_PLOT_SPOILER_XYZ",
    secret: true,
    brands: [0],
  });
  secretPlan.film = 999;

  // Default builder state MUST NOT auto-select secret project
  const st = createDefaultBuilderState(s, { week: s.week, name: "San Diego Comic-Con" });
  assert.ok(!st.selectedKeys.includes("plan:" + secretPlan.id), "secret project hidden from default selection");

  // Preset bulk-add MUST NOT auto-select secret project
  applyPresetToBuilder(s, st, "brand:0");
  assert.ok(!st.selectedKeys.includes("plan:" + secretPlan.id), "secret project hidden from preset bulk-add");

  // Explicitly select secret project -> SVG must NEVER leak cast name or plot spoiler
  st.selectedKeys.push("plan:" + secretPlan.id);
  const spec = buildActiveSpecFromState(s, st);
  const rendered = renderSlateSvg(spec);
  assert.ok(!rendered.svg.includes("TOP_SECRET_TWIST_PLOT_SPOILER_XYZ"), "never leaks plot");
  if (secretCastMember) {
    assert.ok(!rendered.svg.includes(secretCastMember.name), "never leaks unannounced cast");
  }
  // Preview does NOT un-hide secret project in game state
  assert.equal(secretPlan.secret, true, "preview keeps secret flag intact");

  // Officially publishing reveals the selected secret project
  publishSlatePresentation(s, spec, { eventWeek: s.week });
  assert.equal(secretPlan.secret, false, "publish reveals secret project");
  assert.equal(secretPlan.public, true, "publish marks plan public");
});

test("4. Zero duplicate rewards on preview, draft save, or archive replay; publishing applies reception once and logs The Backlot coverage", () => {
  let s = create({ studio: "Crestline Studios", producer: "Samira Patel", year: 2016, level: 1, cash: 50000 }, 42);
  s = act(s, "brand", { title: "Solaris", genre: "Sci-Fi" });
  s = act(s, "plan", { title: "Solaris Dawn", brand: 0, arc: "Phase 1", wait: 40 });
  const plan = s.plans[0];
  const initBuzz = plan.buzz || 0;
  const initPresCount = s.presentations.length;
  const initPressCount = s.press?.items?.length || 0;

  const st = createDefaultBuilderState(s, { week: s.week, name: "San Diego Comic-Con" });
  const spec = buildActiveSpecFromState(s, st);

  // Preview & draft save: ZERO rewards, ZERO presentations, ZERO Backlot articles
  renderSlateSvg(spec);
  renderSlateSvg(spec, { revealCount: 0 });
  renderSlateSvg(spec, { revealCount: 1 });
  saveSlateDraft(s, s.week, spec);
  assert.equal(plan.buzz || 0, initBuzz, "preview/draft gives zero buzz");
  assert.equal(s.presentations.length, initPresCount, "preview/draft adds zero presentations");
  assert.equal(s.press?.items?.length || 0, initPressCount, "preview/draft adds zero Backlot items");

  // Official publish: applies reception ONCE and logs The Backlot article
  const snap1 = publishSlatePresentation(s, spec, { eventWeek: s.week });
  assert.equal(snap1.reception.rewardApplied, true, "first publish applies reception");
  assert.equal(s.presentations.length, initPresCount + 1, "records once in s.presentations");
  assert.ok((s.press?.items?.length || 0) > initPressCount, "publishes The Backlot coverage");
  const buzzAfterFirst = plan.buzz;

  // Archive replay (re-rendering snapshot spec) gives ZERO rewards
  renderSlateSvg(snap1.spec, { revealCount: 1 });
  assert.equal(plan.buzz, buzzAfterFirst, "archive replay gives zero buzz");

  // Second publish for the SAME convention week does NOT double-count reception/buzz
  const snap2 = publishSlatePresentation(s, spec, { eventWeek: s.week });
  assert.equal(snap2.reception.rewardApplied, false, "second publish in same convention week does not double-count");
  assert.equal(plan.buzz, buzzAfterFirst, "buzz unchanged on second publish");
  assert.equal(s.presentations.length, initPresCount + 1, "no duplicate s.presentations entry");
});

test("5. Immutable snapshots: editing, delaying, renaming, or canceling live roadmap projects does not mutate archived presentations", () => {
  let s = create({ studio: "Northstar Pictures", producer: "Devon Brooks", year: 2016, level: 1, cash: 50000 }, 42);
  s = act(s, "plan", { title: "Starbound Alpha", arc: "Phase 1", wait: 52 });
  const plan = s.plans[0];
  const st = createDefaultBuilderState(s, { week: s.week, name: "New York Comic Con" });
  const spec = buildActiveSpecFromState(s, st);
  const snap = publishSlatePresentation(s, spec, { eventWeek: s.week });
  const originalWindow = snap.spec.items[0].releaseWindow;
  const originalSvg = renderSlateSvg(snap.spec).svg;

  // Mutate, delay, rename, and cancel/close the live roadmap project
  plan.title = "Starbound RENAMED & DELAYED";
  plan.due = s.week + 260;
  plan.status = "Cancelled";
  plan.closed = true;

  // Archived snapshot MUST remain 100% untouched
  const archived = s.slatePresentations.find((x) => x.id === snap.id);
  assert.equal(archived.spec.items[0].title, "Starbound Alpha");
  assert.equal(archived.spec.items[0].releaseWindow, originalWindow);
  assert.equal(renderSlateSvg(archived.spec).svg, originalSvg);
});

test("6. Custom branding & theme overrides, deterministic SVG output, export helper contracts, and save migration compatibility", async () => {
  const items = makeSampleItems(4);
  const specA = buildSlateSpec(null, {
    studioName: "Obsidian Filmworks",
    conventionName: "CinemaCon",
    conventionYear: 2019,
    title: "Obsidian 2019 Showcase",
    layout: "franchise-roadmap",
    themeId: "neon-noir",
    customPrimary: "#ff6600",
    customAccent: "#00ffcc",
    items,
  });
  const r1 = renderSlateSvg(specA);
  const r2 = renderSlateSvg(specA);
  assert.equal(r1.svg, r2.svg, "SVG output is 100% deterministic");
  assert.ok(r1.svg.includes("#ff6600") && r1.svg.includes("#00ffcc"), "custom primary/accent colors applied");
  assert.ok(r1.svg.includes("OBSIDIAN FILMWORKS"), "custom studio branding applied");
  assert.ok(r1.svg.includes("CINEMACON · 2019"), "convention badge applied");

  // Procedural title treatments vary deterministically by genre
  const sciFiTr = deriveTitleTreatment({ title: "A", genre: "Sci-Fi" }, SLATE_THEME_LIST[0]);
  const horrorTr = deriveTitleTreatment({ title: "A", genre: "Horror" }, SLATE_THEME_LIST[0]);
  assert.notEqual(sciFiTr.motif, horrorTr.motif);
  assert.notEqual(sciFiTr.gradB, horrorTr.gradB);

  // Export helper contracts work safely in headless Node
  assert.equal(slugFilename("Beacon Hall H Showcase!", "png"), "beacon-hall-h-showcase.png");
  const svgExp = exportSlateSvgFile(r1.svg, "test.svg");
  assert.equal(svgExp.ok, false);
  const pngExp = await exportSlatePngFile(r1.svg, r1.width, r1.height, "test.png", 2);
  assert.equal(pngExp.ok, false);

  // Teaser helper adds cleanly to builder state
  let s = create({ studio: "Atlas Pictures", producer: "Morgan Lee", year: 2016, level: 1, cash: 50000 }, 42);
  const st = createDefaultBuilderState(s, { week: s.week, name: "CinemaCon" });
  st.teaserTitle = "Untitled Mythic Epic";
  st.teaserGenre = "Fantasy";
  st.teaserWindow = "Summer 2021";
  const added = addTeaserToBuilder(st);
  assert.ok(st.selectedKeys.includes(added.key));

  // Save/reload migration compatibility
  delete s.slatePresentations;
  delete s.slateDrafts;
  migrate(s);
  assert.ok(Array.isArray(s.slatePresentations), "migrate initializes s.slatePresentations");
  assert.equal(typeof s.slateDrafts, "object", "migrate initializes s.slateDrafts");

  // Round-trip via JSON serialization preserves archived presentations
  publishSlatePresentation(s, buildActiveSpecFromState(s, st), { eventWeek: s.week });
  const reloaded = migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(reloaded.slatePresentations.length, 1);
  assert.equal(reloaded.slatePresentations[0].spec.items[0].title, "Untitled Mythic Epic");
});
