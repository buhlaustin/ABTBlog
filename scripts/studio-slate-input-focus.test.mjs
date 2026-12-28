import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import {
  parseConventionYear,
  buildSlateSpec,
  renderSlateSvg,
} from "../work/studio-empire/slate-presentation.js";
import {
  createDefaultBuilderState,
  buildActiveSpecFromState,
  applySlateBuilderField,
  slateBuilderPanel,
  SLATE_LIVE_PREVIEW_FIELDS,
} from "../work/studio-empire/slate-presentation-ui.js";

const h = {
  panel: (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>",
  select: (label, name, opts, value) =>
    '<label>' + label + '<select name="' + name + '">' +
    (opts || []).map(([v, t]) => '<option value="' + v + '"' + (v === value ? " selected" : "") + ">" + t + "</option>").join("") +
    "</select></label>",
  btn: (label, action, id = "", cls = "") =>
    '<button type="button" class="' + cls + '" data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  esc: (v) => String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;"),
};

function studio() {
  return create({ studio: "Beacon Pictures", producer: "Alex Mercer", year: 2016, level: 1, cash: 50000 }, 42);
}

test("parseConventionYear keeps complete in-range years and falls back for empty or partial typing", () => {
  assert.equal(parseConventionYear(2018, 2016), 2018);
  assert.equal(parseConventionYear("2019", 2016), 2019);
  assert.equal(parseConventionYear("", 2016), 2016);
  assert.equal(parseConventionYear("2", 2016), 2016);
  assert.equal(parseConventionYear("20", 2016), 2016);
  assert.equal(parseConventionYear("201", 2016), 2016);
  assert.equal(parseConventionYear("0", 2016), 2016);
  assert.equal(parseConventionYear(0, 2016), 2016);
  assert.equal(parseConventionYear("1969", 2016), 2016);
  assert.equal(parseConventionYear("2101", 2016), 2016);
});

test("buildSlateSpec never turns a cleared convention year into 0", () => {
  const spec = buildSlateSpec(null, {
    studioName: "Beacon Pictures",
    conventionName: "San Diego Comic-Con",
    conventionYear: "",
    title: "Beacon Hall H Showcase",
    items: [],
  });
  assert.notEqual(spec.conventionYear, 0);
  assert.equal(spec.conventionYear, new Date().getFullYear());
  const rendered = renderSlateSvg(spec);
  assert.ok(!rendered.svg.includes("COMIC-CON · 0"));
  assert.ok(rendered.svg.includes("COMIC-CON · " + spec.conventionYear));
});

test("slate builder live fields keep raw year text and update the preview spec without coercing 0", () => {
  const s = studio();
  const st = createDefaultBuilderState(s, { week: s.week, name: "San Diego Comic-Con" });
  assert.equal(st.conventionYear, 2016);

  applySlateBuilderField(st, "slateConvYear", "");
  assert.equal(st.conventionYear, "");
  let spec = buildActiveSpecFromState(s, st);
  assert.equal(spec.conventionYear, 2016);
  assert.ok(!renderSlateSvg(spec).svg.includes(" · 0</") && !renderSlateSvg(spec).svg.includes("COMIC-CON · 0"));

  applySlateBuilderField(st, "slateConvYear", "20");
  assert.equal(st.conventionYear, "20");
  spec = buildActiveSpecFromState(s, st);
  assert.equal(spec.conventionYear, 2016);

  applySlateBuilderField(st, "slateConvYear", "2018");
  spec = buildActiveSpecFromState(s, st);
  assert.equal(spec.conventionYear, 2018);
  assert.ok(renderSlateSvg(spec).svg.includes("COMIC-CON · 2018"));
});

test("typing slate branding fields updates the live SVG spec immediately", () => {
  const s = studio();
  const st = createDefaultBuilderState(s, { week: s.week, name: "San Diego Comic-Con" });

  applySlateBuilderField(st, "slateTitle", "Hall H Live Title");
  applySlateBuilderField(st, "slateSubtitle", "Typed tagline");
  applySlateBuilderField(st, "slateBanner", "Phase Two Banner");
  applySlateBuilderField(st, "slateConvName", "WonderCon");
  applySlateBuilderField(st, "slateCustomPrimary", "#ff6600");
  applySlateBuilderField(st, "slateCustomAccent", "#00ffcc");
  applySlateBuilderField(st, "slateLayout", "studio-slate");
  applySlateBuilderField(st, "slateTheme", "neon-noir");

  const spec = buildActiveSpecFromState(s, st);
  const rendered = renderSlateSvg(spec);
  assert.equal(spec.title, "Hall H Live Title");
  assert.equal(spec.subtitle, "Typed tagline");
  assert.equal(spec.banner, "Phase Two Banner");
  assert.equal(spec.conventionName, "WonderCon");
  assert.equal(spec.layout, "studio-slate");
  assert.equal(spec.themeId, "neon-noir");
  assert.ok(rendered.svg.includes("Hall H Live Title"));
  assert.ok(rendered.svg.includes("Typed tagline"));
  assert.ok(rendered.svg.includes("PHASE TWO BANNER"));
  assert.ok(rendered.svg.includes("WONDERCON"));
  assert.ok(rendered.svg.includes("#ff6600"));
  assert.ok(rendered.svg.includes("#00ffcc"));
});

test("incomplete custom hex colors fall back to the theme until a full #RRGGBB value is typed", () => {
  const s = studio();
  const st = createDefaultBuilderState(s, { week: s.week, name: "San Diego Comic-Con" });
  applySlateBuilderField(st, "slateCustomPrimary", "#f");
  applySlateBuilderField(st, "slateCustomAccent", "#38b");
  const spec = buildActiveSpecFromState(s, st);
  assert.equal(spec.customPrimary, "");
  assert.equal(spec.customAccent, "");
  const rendered = renderSlateSvg(spec);
  assert.ok(!rendered.svg.includes("#f\"") && !rendered.svg.includes("#38b\""));
});

test("slate builder markup keeps live preview targets and never lists teaser fields as full-render inputs", () => {
  const s = studio();
  const st = createDefaultBuilderState(s, { week: s.week, name: "San Diego Comic-Con" });
  const html = slateBuilderPanel(s, { week: s.week, name: "San Diego Comic-Con" }, st, h);
  for (const name of [
    "slateTitle",
    "slateSubtitle",
    "slateBanner",
    "slateConvName",
    "slateConvYear",
    "slateCustomPrimary",
    "slateCustomAccent",
    "slateTeaserTitle",
    "slateTeaserWindow",
  ]) {
    assert.match(html, new RegExp('name="' + name + '"'));
  }
  assert.match(html, /id="slate-live-preview"/);
  assert.match(html, /id="slate-live-svg-stage"/);
  assert.match(html, /id="slate-live-preview-meta"/);
  for (const name of SLATE_LIVE_PREVIEW_FIELDS) {
    assert.ok(html.includes('name="' + name + '"'), name + " is present in the builder");
  }
});
