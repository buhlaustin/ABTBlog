// Comic-Con & Convention Visual Slate Presentations — UI, Interactive Full-Screen Reveal & Export
// Integrated into Industry Events (Page 11) and Studio Archives (no new permanent sidebar tab).

import {
  SLATE_LAYOUTS,
  SLATE_THEME_LIST,
  initSlatePresentations,
  collectSlateCandidates,
  createTeaserItem,
  buildSlateSpec,
  renderSlateSvg,
  parseConventionYear,
} from "./slate-presentation.js";
import { simDate } from "./history.js";
import { allPhases } from "./universes.js";
import { genres } from "./world.js";

export function createDefaultBuilderState(s, event) {
  initSlatePresentations(s);
  const week = event?.week ?? s.week;
  const convName = event?.name || "San Diego Comic-Con";
  const year = s ? simDate(s).year : 2016;
  const saved = s.slateDrafts?.[week];
  if (saved && Array.isArray(saved.items)) {
    const teasers = saved.items.filter((x) => x.entityType === "teaser");
    const overrides = {};
    for (const it of saved.items) {
      overrides[it.key] = { isFinale: !!it.isFinale, isCrossover: !!it.isCrossover };
    }
    return {
      eventWeek: week,
      layout: saved.layout || "phase-reveal",
      themeId: saved.themeId || "hall-h-midnight",
      customPrimary: saved.customPrimary || "",
      customAccent: saved.customAccent || "",
      conventionName: saved.conventionName || convName,
      conventionYear: saved.conventionYear || year,
      title: saved.title || (s.studio + " · " + convName + " Slate"),
      subtitle: saved.subtitle || "",
      banner: saved.banner || "",
      selectedKeys: saved.items.map((x) => x.key),
      teasers,
      overrides,
      teaserTitle: "",
      teaserGenre: "Sci-Fi",
      teaserFormat: "Film",
      teaserWindow: String(year + 2),
      presetGroup: "",
      touched: true,
    };
  }

  // Default: pre-select up to 5 non-secret public/open candidates so the player sees a rich live preview immediately.
  // CRITICAL: Never auto-select secret projects!
  const publicCandidates = collectSlateCandidates(s, { includeSecret: false });
  return {
    eventWeek: week,
    layout: "phase-reveal",
    themeId: "hall-h-midnight",
    customPrimary: "",
    customAccent: "",
    conventionName: convName,
    conventionYear: year,
    title: (s.studio || "Studio") + " · " + convName + " Slate",
    subtitle: "Official Theatrical & Streaming Roadmap",
    banner: "",
    selectedKeys: publicCandidates.slice(0, 5).map((c) => c.key),
    teasers: [],
    overrides: {},
    teaserTitle: "",
    teaserGenre: "Sci-Fi",
    teaserFormat: "Film",
    teaserWindow: String(year + 2),
    presetGroup: "",
    touched: false,
  };
}

export const SLATE_BUILDER_FIELD_MAP = {
  slateLayout: "layout",
  slateTheme: "themeId",
  slateTitle: "title",
  slateSubtitle: "subtitle",
  slateBanner: "banner",
  slateConvName: "conventionName",
  slateConvYear: "conventionYear",
  slateCustomPrimary: "customPrimary",
  slateCustomAccent: "customAccent",
  slatePreset: "presetGroup",
  slateTeaserTitle: "teaserTitle",
  slateTeaserGenre: "teaserGenre",
  slateTeaserFormat: "teaserFormat",
  slateTeaserWindow: "teaserWindow",
};

/** Fields that drive the live SVG and must not trigger a full-page re-render while editing. */
export const SLATE_LIVE_PREVIEW_FIELDS = new Set([
  "slateLayout",
  "slateTheme",
  "slateTitle",
  "slateSubtitle",
  "slateBanner",
  "slateConvName",
  "slateConvYear",
  "slateCustomPrimary",
  "slateCustomAccent",
]);

export function applySlateBuilderField(st, name, value) {
  const key = SLATE_BUILDER_FIELD_MAP[name];
  if (!st || !key) return false;
  // Keep the raw year string so clearing or typing "2" / "20" / "201" never becomes 0.
  st[key] = name === "slateConvYear" ? String(value ?? "") : value;
  return true;
}

export function buildActiveSpecFromState(s, st) {
  const candidates = collectSlateCandidates(s, { includeSecret: true });
  const byKey = new Map();
  for (const c of candidates) byKey.set(c.key, c);
  for (const t of st.teasers || []) byKey.set(t.key, t);

  const items = [];
  for (const key of st.selectedKeys || []) {
    const base = byKey.get(key);
    if (!base) continue;
    const ov = st.overrides?.[key];
    items.push({
      ...base,
      isFinale: ov ? !!ov.isFinale : !!base.isFinale,
      isCrossover: ov ? !!ov.isCrossover : !!base.isCrossover,
    });
  }

  return buildSlateSpec(s, {
    layout: st.layout,
    themeId: st.themeId,
    customPrimary: st.customPrimary,
    customAccent: st.customAccent,
    studioName: s.studio,
    conventionName: st.conventionName,
    conventionYear: parseConventionYear(st.conventionYear, s ? simDate(s).year : new Date().getFullYear()),
    title: st.title,
    subtitle: st.subtitle,
    banner: st.banner,
    items,
  });
}

export function collectPresetOptions(s) {
  const opts = [["", "Add full franchise / universe / saga / phase..."]];
  for (const b of s.brands || []) {
    if (b && !b.deleted && !b.archived) opts.push(["brand:" + b.id, "Franchise · " + b.title]);
  }
  for (const u of s.universes || []) {
    opts.push(["universe:" + u.id, "Universe · " + u.title]);
    for (const sg of u.sagas || []) {
      opts.push(["saga:" + sg.id, "Saga · " + u.title + " / " + sg.title]);
    }
    for (const { phase, saga } of allPhases(u)) {
      opts.push([
        "phase:" + phase.id,
        "Phase · " + u.title + (saga ? " / " + saga.title : "") + " / " + phase.title,
      ]);
    }
  }
  return opts;
}

// Add all matching NON-SECRET candidates for a preset group (secret projects remain opt-in)
export function applyPresetToBuilder(s, st, presetVal) {
  if (!presetVal) return 0;
  const [kind, rawId] = String(presetVal).split(":");
  const id = +rawId;
  const candidates = collectSlateCandidates(s, { includeSecret: false });
  let matched = [];
  let bannerText = "";
  if (kind === "brand") {
    matched = candidates.filter((c) => c.brandId === id);
    const b = s.brands?.[id];
    if (b) bannerText = b.title + " Franchise Roadmap";
  } else if (kind === "universe") {
    matched = candidates.filter((c) => c.universeId === id);
    const u = (s.universes || []).find((x) => x.id === id);
    if (u) bannerText = u.title + " · Shared Universe";
  } else if (kind === "saga") {
    matched = candidates.filter((c) => c.sagaId === id);
    for (const u of s.universes || []) {
      const sg = (u.sagas || []).find((x) => x.id === id);
      if (sg) bannerText = u.title + " · " + sg.title;
    }
  } else if (kind === "phase") {
    matched = candidates.filter((c) => c.phaseId === id);
    for (const u of s.universes || []) {
      for (const { phase, saga } of allPhases(u)) {
        if (phase.id === id) {
          bannerText = u.title + (saga ? " · " + saga.title : "") + " · " + phase.title;
        }
      }
    }
  }
  const existing = new Set(st.selectedKeys);
  let added = 0;
  for (const c of matched) {
    if (!existing.has(c.key)) {
      st.selectedKeys.push(c.key);
      existing.add(c.key);
      added++;
    }
  }
  if (bannerText && !st.banner) st.banner = bannerText;
  return added;
}

export function addTeaserToBuilder(st) {
  const item = createTeaserItem({
    title: st.teaserTitle,
    genre: st.teaserGenre || "Sci-Fi",
    format: st.teaserFormat || "Film",
    releaseWindow: st.teaserWindow || "TBD",
  });
  if (!st.teasers.some((x) => x.key === item.key)) {
    st.teasers.push(item);
  }
  if (!st.selectedKeys.includes(item.key)) {
    st.selectedKeys.push(item.key);
  }
  st.teaserTitle = "";
  return item;
}

export function slateBuilderPanel(s, event, st, h) {
  const { panel, select, btn, esc } = h;
  initSlatePresentations(s);
  const candidates = collectSlateCandidates(s, { includeSecret: true });
  const selectedSet = new Set(st.selectedKeys || []);
  const spec = buildActiveSpecFromState(s, st);
  const rendered = renderSlateSvg(spec);
  const live = event && event.week === s.week;
  const alreadyRewarded =
    s.presentations.some((p) => p.week === st.eventWeek && p.label === st.conventionName) ||
    s.slatePresentations.some(
      (p) => p.conventionWeek === st.eventWeek && p.conventionName === st.conventionName && p.reception?.rewardApplied,
    );

  const publicFilms = candidates.filter((c) => !c.isSecret && c.entityType !== "tv");
  const publicTv = candidates.filter((c) => !c.isSecret && c.entityType === "tv");
  const secretItems = candidates.filter((c) => c.isSecret);

  const renderCheckList = (list, emptyText) =>
    list.length
      ? '<div class="slate-picker-list">' +
        list
          .map(
            (c) =>
              '<label class="slate-pick-row' +
              (c.isSecret ? " is-secret" : "") +
              '"><input type="checkbox" data-slate-toggle="' +
              esc(c.key) +
              '"' +
              (selectedSet.has(c.key) ? " checked" : "") +
              "><span><strong>" +
              esc(c.title) +
              "</strong> <small>" +
              esc(c.format) +
              " · " +
              esc(c.genre) +
              " · " +
              esc(c.releaseWindow) +
              (c.brandTitle ? " · " + esc(c.brandTitle) : "") +
              (c.isSecret ? " · 🔒 Secret (opt-in reveal)" : "") +
              "</small></span></label>",
          )
          .join("") +
        "</div>"
      : '<p class="panel-hint">' + esc(emptyText) + "</p>";

  const lineupHtml = spec.items.length
    ? '<ol class="slate-lineup">' +
      spec.items
        .map(
          (it, idx) =>
            "<li><span><strong>" +
            (idx + 1) +
            ". " +
            esc(it.title) +
            "</strong> <small>" +
            esc(it.format) +
            " · " +
            esc(it.releaseWindow) +
            (it.isFinale ? " · ★ Finale" : it.isCrossover ? " · ★ Crossover" : "") +
            '</small></span><span class="slate-lineup-btns">' +
            (idx > 0 ? btn("↑", "slateMoveUp", String(idx)) : "") +
            (idx + 1 < spec.items.length ? btn("↓", "slateMoveDown", String(idx)) : "") +
            btn(it.isFinale || it.isCrossover ? "★ Event" : "☆ Event", "slateToggleEvent", it.key) +
            btn("✕", "slateRemoveItem", it.key) +
            "</span></li>",
        )
        .join("") +
      "</ol>"
    : '<p class="panel-hint">No titles selected yet. Pick films, TV series, presets, or add an untitled teaser below.</p>';

  const presetOpts = collectPresetOptions(s);
  const layoutOpts = SLATE_LAYOUTS.map((l) => [l.id, l.label]);
  const themeOpts = SLATE_THEME_LIST.map((t) => [t.id, t.label]);
  const genreOpts = genres.map((g) => [g, g]);
  const formatOpts = [
    ["Film", "Film"],
    ["TV Series", "TV Series"],
    ["Streaming Series", "Streaming Series"],
    ["Special", "TV Special"],
  ];

  const controlsHtml =
    '<div class="slate-builder-grid">' +
    '<div class="slate-builder-col">' +
    "<h4>1 · Branding, Layout & Theme</h4>" +
    '<div class="slate-field-grid">' +
    select("Layout", "slateLayout", layoutOpts, st.layout) +
    select("Color Theme", "slateTheme", themeOpts, st.themeId) +
    '<label>Presentation Title<input type="text" name="slateTitle" value="' + esc(st.title) + '" maxlength="120"></label>' +
    '<label>Subtitle<input type="text" name="slateSubtitle" value="' + esc(st.subtitle) + '" maxlength="120" placeholder="Optional tagline or slate summary"></label>' +
    '<label>Universe / Saga / Phase Banner<input type="text" name="slateBanner" value="' + esc(st.banner) + '" maxlength="120" placeholder="e.g. Phase Two · The Cosmic Saga"></label>' +
    '<label>Convention Name<input type="text" name="slateConvName" value="' + esc(st.conventionName) + '" maxlength="80"></label>' +
    '<label>Convention Year<input type="number" name="slateConvYear" value="' + esc(st.conventionYear) + '" min="1970" max="2100"></label>' +
    '<label>Custom Primary (optional hex)<input type="text" name="slateCustomPrimary" value="' + esc(st.customPrimary) + '" placeholder="#f2c14e" maxlength="7"></label>' +
    '<label>Custom Accent (optional hex)<input type="text" name="slateCustomAccent" value="' + esc(st.customAccent) + '" placeholder="#38bdf8" maxlength="7"></label>' +
    "</div>" +
    "<h4>2 · Quick-Add by Franchise, Universe, Saga or Phase</h4>" +
    '<div class="slate-preset-row">' +
    select("Group preset", "slatePreset", presetOpts, "") +
    btn("Add Group", "slateApplyPreset", "") +
    "</div>" +
    "<h4>3 · Add Untitled / TBD Teaser</h4>" +
    '<div class="slate-teaser-row">' +
    '<label>Teaser Title (optional)<input type="text" name="slateTeaserTitle" value="' + esc(st.teaserTitle) + '" placeholder="Untitled Sci-Fi Project" maxlength="100"></label>' +
    select("Genre", "slateTeaserGenre", genreOpts, st.teaserGenre) +
    select("Format", "slateTeaserFormat", formatOpts, st.teaserFormat) +
    '<label>Target Window<input type="text" name="slateTeaserWindow" value="' + esc(st.teaserWindow) + '" placeholder="Summer 2020 or TBD" maxlength="32"></label>' +
    btn("+ Add Teaser", "slateAddTeaser", "") +
    "</div>" +
    "</div>" +
    '<div class="slate-builder-col">' +
    "<h4>4 · Select Projects (Films, TV & Secret Reveals)</h4>" +
    "<details open><summary>Films & Roadmaps (" + publicFilms.length + ")</summary>" +
    renderCheckList(publicFilms, "No active films or open roadmap entries yet.") +
    "</details>" +
    "<details" + (publicTv.length ? " open" : "") + "><summary>TV, Streaming Series & Specials (" + publicTv.length + ")</summary>" +
    renderCheckList(publicTv, "No active TV or streaming series yet.") +
    "</details>" +
    "<details><summary>Secret / Unannounced Projects (" + secretItems.length + ") — Hidden unless checked</summary>" +
    renderCheckList(secretItems, "No secret projects currently on your roadmap.") +
    "</details>" +
    "<h4>5 · Presentation Reveal Order (" + spec.items.length + ")</h4>" +
    lineupHtml +
    "</div>" +
    "</div>";

  const previewHtml =
    '<div class="slate-preview-wrap" id="slate-live-preview">' +
    '<div class="slate-preview-bar">' +
    "<strong>Live Deterministic Slate Preview</strong>" +
    '<small id="slate-live-preview-meta">' + rendered.width + "×" + rendered.height + " SVG · Zero rewards on preview</small>" +
    "</div>" +
    '<div class="slate-svg-stage" id="slate-live-svg-stage">' + rendered.svg + "</div>" +
    '<div class="slate-action-bar">' +
    btn("Preview Full-Screen Reveal ▸", "slateOpenPreview", "", "gold") +
    btn("Export SVG", "slateExportSvg", "") +
    btn("Export PNG (2×)", "slateExportPng", "") +
    btn("Save Slate Draft", "slateSaveDraft", "") +
    btn(
      live && !alreadyRewarded
        ? "Publish Official Presentation at " + esc(st.conventionName)
        : "Publish & Archive Official Slate",
      "slatePublish",
      "",
      "gold",
    ) +
    "</div>" +
    '<p class="panel-hint">' +
    (alreadyRewarded
      ? "Convention reception was already awarded for this event — publishing archives the visual slate, reveals any selected secret titles, and posts Backlot coverage without double-counting hype."
      : "Publishing reveals selected secret projects, applies convention reception once, logs The Backlot coverage, and saves an immutable snapshot to your Presentation Archives.") +
    "</p>" +
    "</div>";

  return panel(
    "Visual Slate Presentation Builder · " + esc(st.conventionName),
    controlsHtml + previewHtml,
  );
}

export function refreshSlateLivePreview(root, s, st) {
  if (!root || !st) return false;
  const wrap = root.querySelector("#slate-live-preview") || root.querySelector(".slate-preview-wrap");
  if (!wrap) return false;
  const spec = buildActiveSpecFromState(s, st);
  const rendered = renderSlateSvg(spec);
  const meta = wrap.querySelector("#slate-live-preview-meta") || wrap.querySelector(".slate-preview-bar small");
  if (meta) meta.textContent = rendered.width + "×" + rendered.height + " SVG · Zero rewards on preview";
  const stage = wrap.querySelector("#slate-live-svg-stage") || wrap.querySelector(".slate-svg-stage");
  if (stage) stage.innerHTML = rendered.svg;

  const section = wrap.closest("section");
  const heading = section?.querySelector(":scope > h3");
  if (heading) heading.textContent = "Visual Slate Presentation Builder · " + (st.conventionName || spec.conventionName);

  const pub = wrap.querySelector('button[data-action="slatePublish"]');
  if (pub && s) {
    const live = st.eventWeek === s.week;
    const alreadyRewarded =
      (s.presentations || []).some((p) => p.week === st.eventWeek && p.label === st.conventionName) ||
      (s.slatePresentations || []).some(
        (p) => p.conventionWeek === st.eventWeek && p.conventionName === st.conventionName && p.reception?.rewardApplied,
      );
    pub.textContent =
      live && !alreadyRewarded
        ? "Publish Official Presentation at " + (st.conventionName || spec.conventionName)
        : "Publish & Archive Official Slate";
  }
  return true;
}

export function slateArchiveSection(s, h, { title = "Archived Visual Slate Presentations" } = {}) {
  const { panel, table, btn, esc } = h;
  initSlatePresentations(s);
  const items = [...s.slatePresentations].reverse();
  if (!items.length) {
    return panel(
      title,
      '<p class="panel-hint">No visual slate presentations published yet. Build and publish a slate under Industry Events to preserve an immutable snapshot here.</p>',
    );
  }
  const rows = items.map((snap) => [
    "<strong>" + esc(snap.title) + "</strong><br><small>" + esc(snap.conventionName) + " · " + esc(snap.conventionYear) + "</small>",
    esc(snap.dateLabel || ("Week " + snap.week)),
    esc(snap.layout),
    String(snap.spec?.items?.length ?? snap.svgMeta?.itemCount ?? 0) + " titles",
    snap.reception?.reaction ? snap.reception.reaction + "/100" : "—",
    btn("Replay Full-Screen", "slateReplayArchive", snap.id, "gold") +
      " " +
      btn("SVG", "slateArchiveExportSvg", snap.id) +
      " " +
      btn("PNG", "slateArchiveExportPng", snap.id),
  ]);
  return panel(
    title + " (" + items.length + ")",
    '<p class="panel-hint">Immutable historical snapshots — later roadmap edits, delays, or cancellations never alter published slates. Replaying an archive awards zero duplicate rewards.</p>' +
      table("Presentation|Date|Layout|Lineup|Reception|Actions", rows),
  );
}

export function slatePresentationModal(modalState, h) {
  if (!modalState || !modalState.spec) return "";
  const { btn, esc } = h;
  const spec = modalState.spec;
  const total = spec.items.length;
  const revealCount = Math.max(0, Math.min(total, modalState.revealCount ?? 0));
  const complete = total > 0 && revealCount >= total;
  const rendered = renderSlateSvg(spec, { revealCount });

  const modeBadge =
    modalState.mode === "archive"
      ? "ARCHIVE REPLAY · IMMUTABLE SNAPSHOT · NO REWARDS"
      : modalState.mode === "published"
        ? "OFFICIAL PUBLISHED SLATE"
        : "PREVIEW MODE · ZERO GAMEPLAY REWARDS";

  // Summary breakdown when reveal completes
  let summaryHtml = "";
  if (complete) {
    const formats = {};
    for (const it of spec.items) {
      formats[it.format] = (formats[it.format] || 0) + 1;
    }
    const formatSummary = Object.entries(formats)
      .map(([k, v]) => v + " " + k + (v === 1 ? "" : "s"))
      .join(" · ");
    const windows = spec.items.map((it) => it.releaseWindow).filter((w) => w && w !== "TBD");
    const span = windows.length ? windows[0] + (windows.length > 1 ? " → " + windows[windows.length - 1] : "") : "TBD";
    summaryHtml =
      '<div class="slate-modal-summary">' +
      "<strong>Complete Slate Summary</strong>" +
      "<span>" + total + " " + (total === 1 ? "Title" : "Titles") + " (" + esc(formatSummary) + ")</span>" +
      "<span>Release Span: " + esc(span) + "</span>" +
      (modalState.reception?.reaction
        ? "<span>Reception: " + modalState.reception.reaction + "/100 · Press: " + (modalState.reception.media || 0) + "/100</span>"
        : "") +
      "</div>";
  }

  return (
    '<div class="slate-modal-backdrop" data-slate-modal role="dialog" aria-modal="true" aria-label="' +
    esc(spec.title) +
    '">' +
    '<div class="slate-modal">' +
    '<div class="slate-modal-header">' +
    "<div>" +
    '<small class="slate-mode-badge">' + esc(modeBadge) + "</small>" +
    "<h3>" + esc(spec.title) + "</h3>" +
    "</div>" +
    '<div class="slate-modal-controls">' +
    '<span class="slate-step-counter">' + revealCount + " / " + total + " Revealed</span>" +
    (!complete ? btn("Reveal Next ▸", "slateModalNext", "", "gold") : "") +
    (!complete ? btn("Reveal All", "slateModalAll", "") : "") +
    (revealCount > 0 ? btn("Restart", "slateModalRestart", "") : "") +
    btn("Export SVG", "slateModalExportSvg", "") +
    btn("Export PNG (2×)", "slateModalExportPng", "") +
    btn("Exit (Esc)", "slateModalClose", "") +
    "</div>" +
    "</div>" +
    '<div class="slate-modal-stage">' + rendered.svg + "</div>" +
    summaryHtml +
    '<p class="slate-modal-hint">Keyboard: Space / → to reveal next title · Esc to exit</p>' +
    "</div>" +
    "</div>"
  );
}

export function slugFilename(title, ext) {
  const base = String(title || "slate-presentation")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64) || "slate-presentation";
  return base + "." + ext;
}

export function exportSlateSvgFile(svgString, filename) {
  if (typeof Blob === "undefined" || typeof URL === "undefined" || typeof document === "undefined") {
    return { ok: false, reason: "no-dom" };
  }
  const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename || "slate-presentation.svg";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { ok: true, filename: a.download, bytes: blob.size };
}

export function exportSlatePngFile(svgString, width, height, filename, scale = 2) {
  if (typeof Blob === "undefined" || typeof URL === "undefined" || typeof document === "undefined") {
    return Promise.resolve({ ok: false, reason: "no-dom" });
  }
  return new Promise((resolve) => {
    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        const ctx = canvas.getContext("2d");
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);
        const trigger = (pngUrl, size) => {
          const a = document.createElement("a");
          a.href = pngUrl;
          a.download = filename || "slate-presentation.png";
          document.body.appendChild(a);
          a.click();
          a.remove();
          if (pngUrl.startsWith("blob:")) setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
          resolve({ ok: true, filename: a.download, width: canvas.width, height: canvas.height, bytes: size });
        };
        if (canvas.toBlob) {
          canvas.toBlob((pngBlob) => {
            if (!pngBlob) return resolve({ ok: false, reason: "blob-failed" });
            trigger(URL.createObjectURL(pngBlob), pngBlob.size);
          }, "image/png");
        } else {
          const dataUrl = canvas.toDataURL("image/png");
          trigger(dataUrl, dataUrl.length);
        }
      } catch (err) {
        URL.revokeObjectURL(url);
        resolve({ ok: false, reason: String(err?.message || err) });
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ ok: false, reason: "image-load-failed" });
    };
    img.src = url;
  });
}
