// Comic-Con & Convention Visual Slate Presentations
// Pure deterministic SVG generator, procedural title treatments, visibility & immutable archiving.
// Zero external APIs, zero external fonts/assets, zero hardcoded franchise/studio branding.

import { check, clamp, date, news, roll, sum } from "./world.js";
import { simDate } from "./history.js";
import { getUniverse, getPhase, allPhases, planUniverse } from "./universes.js";
import { castPopularity } from "./casting.js";
import { publishBacklotEvent } from "./archives.js";
import { initTelevision } from "./tv.js";
import { isSoldStudioFilm } from "./sold-film.js";

export const SLATE_LAYOUTS = [
  { id: "phase-reveal", label: "Phase Reveal", description: "Alternating above/below a central branded timeline bar with finale emphasis" },
  { id: "timeline", label: "Chronological Timeline", description: "Horizontal multi-row chronological progression with release markers" },
  { id: "studio-slate", label: "Multi-Year Studio Slate", description: "Year-by-year studio release lanes for large multi-project announcements" },
  { id: "franchise-roadmap", label: "Franchise Roadmap", description: "Horizontal tracks grouped by franchise or shared universe with sequential connectors" },
  { id: "project-announcement", label: "Project Announcement", description: "Hero centerpiece announcement card for a flagship title or surprise reveal" },
];

export const SLATE_THEMES = {
  "hall-h-midnight": {
    id: "hall-h-midnight",
    label: "Hall H Midnight",
    bgStart: "#070b1a",
    bgEnd: "#111b36",
    panelBg: "#121d38",
    panelBorder: "#2c4272",
    primary: "#f2c14e",
    accent: "#38bdf8",
    text: "#f8fafc",
    muted: "#94a3b8",
    barColor: "#f2c14e",
  },
  "crimson-premiere": {
    id: "crimson-premiere",
    label: "Crimson Premiere",
    bgStart: "#16070c",
    bgEnd: "#2c0d18",
    panelBg: "#240e17",
    panelBorder: "#6b2137",
    primary: "#f59e0b",
    accent: "#fb7185",
    text: "#fff7ed",
    muted: "#fda4af",
    barColor: "#f59e0b",
  },
  "neon-noir": {
    id: "neon-noir",
    label: "Neon Noir",
    bgStart: "#090814",
    bgEnd: "#181330",
    panelBg: "#141028",
    panelBorder: "#3b2e6e",
    primary: "#22d3ee",
    accent: "#e879f9",
    text: "#f1f5f9",
    muted: "#a5b4fc",
    barColor: "#22d3ee",
  },
  "emerald-mythic": {
    id: "emerald-mythic",
    label: "Emerald Mythic",
    bgStart: "#061410",
    bgEnd: "#0e2922",
    panelBg: "#0d221c",
    panelBorder: "#1f5c4a",
    primary: "#34d399",
    accent: "#fcd34d",
    text: "#ecfdf5",
    muted: "#a7f3d0",
    barColor: "#34d399",
  },
  "silver-screen": {
    id: "silver-screen",
    label: "Silver Screen Classic",
    bgStart: "#111214",
    bgEnd: "#23252a",
    panelBg: "#1c1e22",
    panelBorder: "#4b505c",
    primary: "#e5e7eb",
    accent: "#d4af37",
    text: "#fafafa",
    muted: "#a1a1aa",
    barColor: "#d4af37",
  },
};

export const SLATE_THEME_LIST = Object.values(SLATE_THEMES);

export function initSlatePresentations(s) {
  if (!s) return s;
  if (!Array.isArray(s.slatePresentations)) s.slatePresentations = [];
  if (!s.slateDrafts || typeof s.slateDrafts !== "object") s.slateDrafts = {};
  if (!Array.isArray(s.presentations)) s.presentations = [];
  return s;
}

// Deterministic 32-bit FNV-1a hash
export function hashSeed(str) {
  let h = 0x811c9dc5;
  const input = String(str || "");
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function escapeXml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function validHex(c) {
  return typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c.trim()) ? c.trim() : null;
}

/** Accept only a complete 4-digit year in the builder's allowed range. Partial/empty typing falls back. */
export function parseConventionYear(value, fallbackYear) {
  const fallback = Number.isInteger(+fallbackYear) ? +fallbackYear : new Date().getFullYear();
  if (value == null) return fallback;
  const raw = String(value).trim();
  if (!/^\d{4}$/.test(raw)) return fallback;
  const n = +raw;
  if (n < 1970 || n > 2100) return fallback;
  return n;
}

function deepClone(val) {
  return JSON.parse(JSON.stringify(val));
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function formatReleaseWindow(s, week, fallbackLabel = "") {
  if (fallbackLabel && typeof fallbackLabel === "string" && fallbackLabel.trim()) {
    return fallbackLabel.trim();
  }
  if (week == null || !Number.isFinite(+week) || +week < 0) return "TBD";
  const w = Math.floor(+week);
  const startYear = s?.startYear ?? 2016;
  const year = startYear + Math.floor(w / 52);
  const woy = ((w % 52) + 52) % 52;
  const monthIdx = Math.min(11, Math.floor((woy / 52) * 12));
  // Use seasonal windows when far out (>78 weeks), specific Month Year when closer
  if (s && w - (s.week ?? 0) > 78) {
    if (woy >= 17 && woy <= 33) return "Summer " + year;
    if (woy >= 34 && woy <= 44) return "Fall " + year;
    if (woy >= 45 || woy <= 6) return "Holiday " + (woy <= 6 ? year : year);
    return "Spring " + year;
  }
  return MONTHS[monthIdx] + " " + year;
}

export function extractReleaseYear(releaseWindow, dueWeek, startYear = 2016) {
  const m = String(releaseWindow || "").match(/\b(19\d{2}|20\d{2}|21\d{2})\b/);
  if (m) return m[1];
  if (dueWeek != null && Number.isFinite(+dueWeek)) {
    return String(startYear + Math.floor(+dueWeek / 52));
  }
  return "TBD";
}

function findSagaAndPhase(s, universeId, phaseId, sagaId) {
  const u = getUniverse(s, universeId);
  if (!u) return { universeTitle: "", sagaTitle: "", phaseTitle: "" };
  let sagaTitle = "";
  let phaseTitle = "";
  if (phaseId != null) {
    const found = getPhase(u, phaseId);
    if (found) {
      phaseTitle = found.phase?.title || "";
      sagaTitle = found.saga?.title || "";
    }
  }
  if (!sagaTitle && sagaId != null) {
    const sg = (u.sagas || []).find((x) => x.id === sagaId);
    if (sg) sagaTitle = sg.title || "";
  }
  return { universeTitle: u.title || "", sagaTitle, phaseTitle };
}

// Collect all authoritative slate candidates (films, roadmap plans, TV series/seasons/specials).
// CRITICAL: Never includes unannounced cast, plot details, or unrevealed characters.
export function collectSlateCandidates(s, { includeSecret = true } = {}) {
  initSlatePresentations(s);
  const candidates = [];
  const linkedFilmIds = new Set();

  // 1. Open Roadmap Plans (films, sequels, crossovers, untitled/TBD teasers, secret projects)
  for (const r of s.plans || []) {
    if (r.closed) continue;
    const isSecret = !!r.secret;
    if (!includeSecret && isSecret) continue;
    const film = r.film != null ? (s.films || []).find((f) => f.id === r.film) : null;
    if (film) linkedFilmIds.add(film.id);
    const brand = r.brand != null ? s.brands?.[r.brand] : null;
    const uniId = planUniverse(s, r);
    const { universeTitle, sagaTitle, phaseTitle } = findSagaAndPhase(s, uniId, r.phaseId, r.sagaId);
    const rawTitle = String(r.title || "").trim();
    const isUntitled = !rawTitle || /^untitled\b/i.test(rawTitle) || /\bTBD\b/i.test(rawTitle);
    const genre = film?.genre || brand?.genre || r.genre || "Action";
    const secondaryGenre = film?.subgenre || film?.tone || (r.kind === "Crossover" ? "Ensemble" : "");
    const dueWeek = r.due ?? film?.announced ?? film?.release ?? null;
    const isCrossover = r.kind === "Crossover" || film?.crossoverType === "Ensemble" || film?.crossoverType === "Major";
    const isFinale = /finale|endgame|conclusion|part\s*ii|part\s*2/i.test(rawTitle) || r.kind === "Crossover";
    const displayTitle = isUntitled && !rawTitle
      ? "Untitled " + genre + " Project"
      : rawTitle;
    candidates.push({
      key: "plan:" + r.id,
      entityType: "plan",
      planId: r.id,
      filmId: film?.id ?? null,
      seriesId: null,
      title: displayTitle,
      format: "Film",
      genre,
      secondaryGenre,
      dueWeek,
      releaseWindow: formatReleaseWindow(s, dueWeek),
      brandId: r.brand ?? null,
      brandTitle: brand?.title || "",
      universeId: uniId ?? null,
      universeTitle,
      sagaId: r.sagaId ?? null,
      sagaTitle,
      phaseId: r.phaseId ?? null,
      phaseTitle,
      kind: r.kind || "Standalone",
      arc: r.arc || "",
      isCrossover,
      isFinale,
      isSecret,
      isPublic: !!r.public,
      isUntitled,
    });
  }

  // 2. Active unlinked Films on the player's slate (not already represented by a roadmap plan)
  for (const f of s.films || []) {
    if (linkedFilmIds.has(f.id)) continue;
    if (isSoldStudioFilm(f) || ["Library", "Cancelled", "Shelved"].includes(f.stage)) continue;
    const brandId = f.primaryBrand ?? f.brands?.[0] ?? null;
    const brand = brandId != null ? s.brands?.[brandId] : null;
    const uniId = f.universe ?? brand?.universe ?? null;
    const { universeTitle, sagaTitle, phaseTitle } = findSagaAndPhase(s, uniId, f.phaseId, f.sagaId);
    const dueWeek = f.announced ?? f.release ?? null;
    const rawTitle = String(f.title || "").trim();
    const isUntitled = !rawTitle || /^untitled\b/i.test(rawTitle);
    const isCrossover = f.kind === "Crossover" || f.crossoverType === "Ensemble" || f.crossoverType === "Major";
    candidates.push({
      key: "film:" + f.id,
      entityType: "film",
      planId: null,
      filmId: f.id,
      seriesId: null,
      title: rawTitle || "Untitled " + (f.genre || "Feature") + " Film",
      format: "Film",
      genre: f.genre || "Drama",
      secondaryGenre: f.subgenre || "",
      dueWeek,
      releaseWindow: formatReleaseWindow(s, dueWeek),
      brandId,
      brandTitle: brand?.title || "",
      universeId: uniId ?? null,
      universeTitle,
      sagaId: f.sagaId ?? null,
      sagaTitle,
      phaseId: f.phaseId ?? null,
      phaseTitle,
      kind: f.kind || "Standalone",
      arc: "",
      isCrossover,
      isFinale: isCrossover,
      isSecret: !!f.secret,
      isPublic: !!(f.announced || f.release),
      isUntitled,
    });
  }

  // 3. Television & Streaming Series, Seasons & Specials
  const tv = initTelevision(s);
  for (const show of tv.series || []) {
    const isSecret = !!show.secret;
    if (!includeSecret && isSecret) continue;
    const brand = show.brandId != null ? s.brands?.[show.brandId] : null;
    const uniId = show.universeId ?? brand?.universe ?? null;
    const { universeTitle, sagaTitle, phaseTitle } = findSagaAndPhase(s, uniId, show.phaseId ?? null, show.sagaId ?? null);
    const seasons = Array.isArray(show.seasons) ? show.seasons : [];
    for (const season of seasons) {
      if (season.stage === "Cancelled") continue;
      const sched = season.schedule || { devWeeks: 4, writersWeeks: 4, prodWeeks: 8, postWeeks: 4 };
      const releaseWeek =
        season.premiereWeek ??
        (season.startWeek != null
          ? season.startWeek + (sched.devWeeks || 0) + (sched.writersWeeks || 0) + (sched.prodWeeks || 0) + (sched.postWeeks || 0)
          : null);
      const isSpecial = show.format === "Special" || /special/i.test(show.format || "") || (season.episodes != null && season.episodes <= 2);
      const formatLabel = isSpecial
        ? "Special"
        : season.seasonNumber > 1
          ? "Season " + season.seasonNumber
          : show.format === "Streaming Original"
            ? "Streaming Series"
            : "TV Series";
      const title =
        season.seasonNumber > 1 && !isSpecial
          ? show.title + " · Season " + season.seasonNumber
          : show.title;
      candidates.push({
        key: "tv:" + show.id + ":s" + season.seasonNumber,
        entityType: "tv",
        planId: null,
        filmId: null,
        seriesId: show.id,
        seasonNumber: season.seasonNumber,
        title,
        format: formatLabel,
        genre: show.genre || "Drama",
        secondaryGenre: show.format || "",
        dueWeek: releaseWeek,
        releaseWindow: formatReleaseWindow(s, releaseWeek),
        brandId: show.brandId ?? null,
        brandTitle: brand?.title || "",
        universeId: uniId ?? null,
        universeTitle,
        sagaId: show.sagaId ?? null,
        sagaTitle,
        phaseId: show.phaseId ?? null,
        phaseTitle,
        kind: isSpecial ? "Special" : "Series",
        arc: "",
        isCrossover: false,
        isFinale: false,
        isSecret,
        isPublic: !isSecret,
        isUntitled: /^untitled\b/i.test(title),
      });
    }
  }

  return candidates.sort((a, b) => {
    const aw = a.dueWeek ?? 999999;
    const bw = b.dueWeek ?? 999999;
    if (aw !== bw) return aw - bw;
    return a.title.localeCompare(b.title);
  });
}

// Create a clean untitled/TBD teaser entry (never leaks cast/plot)
export function createTeaserItem({ title = "", genre = "Sci-Fi", format = "Film", releaseWindow = "TBD", brandTitle = "", universeTitle = "", isCrossover = false, isFinale = false } = {}) {
  const cleanGenre = String(genre || "Sci-Fi").trim() || "Sci-Fi";
  const cleanFormat = String(format || "Film").trim() || "Film";
  const cleanTitle = String(title || "").trim() || ("Untitled " + cleanGenre + " " + (cleanFormat === "Film" ? "Project" : cleanFormat));
  const id = "teaser:" + hashSeed(cleanTitle + "|" + cleanGenre + "|" + releaseWindow + "|" + cleanFormat);
  return {
    key: id,
    entityType: "teaser",
    planId: null,
    filmId: null,
    seriesId: null,
    title: cleanTitle,
    format: cleanFormat,
    genre: cleanGenre,
    secondaryGenre: "",
    dueWeek: null,
    releaseWindow: String(releaseWindow || "TBD").trim() || "TBD",
    brandId: null,
    brandTitle: String(brandTitle || "").trim(),
    universeId: null,
    universeTitle: String(universeTitle || "").trim(),
    sagaId: null,
    sagaTitle: "",
    phaseId: null,
    phaseTitle: "",
    kind: isCrossover ? "Crossover" : "Teaser",
    arc: "",
    isCrossover: !!isCrossover,
    isFinale: !!isFinale,
    isSecret: false,
    isPublic: true,
    isUntitled: true,
  };
}

// Deterministic procedural title treatment derived from genre, secondary genre, franchise/universe, and theme
export function deriveTitleTreatment(item, theme) {
  const genre = String(item.genre || "Drama");
  const secondary = String(item.secondaryGenre || "");
  const seed = hashSeed(
    [item.title, genre, secondary, item.brandTitle, item.universeTitle, item.kind, item.format].join("|"),
  );

  // Genre-driven palette & typography matrix (pure system font stacks, zero external fonts)
  const genreProfiles = {
    "Sci-Fi": {
      fontFamily: "'Trebuchet MS', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif",
      letterSpacing: 2.2,
      uppercase: true,
      gradA: "#7dd3fc",
      gradB: "#38bdf8",
      gradC: "#818cf8",
      stroke: "#0c4a6e",
      glow: "#38bdf8",
      motif: "orbital",
      weight: 800,
    },
    Action: {
      fontFamily: "'Impact', 'Arial Narrow', 'Trebuchet MS', sans-serif",
      letterSpacing: 1.8,
      uppercase: true,
      gradA: "#fef08a",
      gradB: "#f97316",
      gradC: "#dc2626",
      stroke: "#450a0a",
      glow: "#f97316",
      motif: "rays",
      weight: 900,
    },
    Adventure: {
      fontFamily: "'Georgia', 'Times New Roman', serif",
      letterSpacing: 1.4,
      uppercase: true,
      gradA: "#fde68a",
      gradB: "#d97706",
      gradC: "#92400e",
      stroke: "#451a03",
      glow: "#f59e0b",
      motif: "compass",
      weight: 700,
    },
    Fantasy: {
      fontFamily: "'Palatino Linotype', 'Book Antiqua', Georgia, serif",
      letterSpacing: 1.6,
      uppercase: true,
      gradA: "#f5d0fe",
      gradB: "#c084fc",
      gradC: "#6366f1",
      stroke: "#2e1065",
      glow: "#c084fc",
      motif: "crest",
      weight: 700,
    },
    Horror: {
      fontFamily: "'Georgia', 'Times New Roman', serif",
      letterSpacing: 2.6,
      uppercase: true,
      gradA: "#fecaca",
      gradB: "#ef4444",
      gradC: "#7f1d1d",
      stroke: "#1f0404",
      glow: "#dc2626",
      motif: "shards",
      weight: 800,
    },
    Thriller: {
      fontFamily: "'Consolas', 'Courier New', monospace",
      letterSpacing: 2.0,
      uppercase: true,
      gradA: "#e2e8f0",
      gradB: "#94a3b8",
      gradC: "#38bdf8",
      stroke: "#0f172a",
      glow: "#64748b",
      motif: "grid",
      weight: 800,
    },
    Comedy: {
      fontFamily: "'Trebuchet MS', 'Verdana', sans-serif",
      letterSpacing: 0.8,
      uppercase: false,
      gradA: "#fef08a",
      gradB: "#facc15",
      gradC: "#fb923c",
      stroke: "#713f12",
      glow: "#facc15",
      motif: "marquee",
      weight: 800,
    },
    Animation: {
      fontFamily: "'Verdana', 'Trebuchet MS', sans-serif",
      letterSpacing: 0.9,
      uppercase: false,
      gradA: "#a7f3d0",
      gradB: "#34d399",
      gradC: "#38bdf8",
      stroke: "#064e3b",
      glow: "#34d399",
      motif: "halftone",
      weight: 800,
    },
    Family: {
      fontFamily: "'Verdana', 'Trebuchet MS', sans-serif",
      letterSpacing: 0.8,
      uppercase: false,
      gradA: "#fde68a",
      gradB: "#34d399",
      gradC: "#60a5fa",
      stroke: "#1e3a8a",
      glow: "#60a5fa",
      motif: "halftone",
      weight: 800,
    },
    Drama: {
      fontFamily: "'Georgia', 'Palatino Linotype', serif",
      letterSpacing: 1.1,
      uppercase: false,
      gradA: "#ffffff",
      gradB: "#e2e8f0",
      gradC: "#cbd5e1",
      stroke: "#0f172a",
      glow: theme.primary,
      motif: "spotlight",
      weight: 700,
    },
    Crime: {
      fontFamily: "'Arial Narrow', 'Helvetica Neue', Arial, sans-serif",
      letterSpacing: 1.9,
      uppercase: true,
      gradA: "#f8fafc",
      gradB: "#cbd5e1",
      gradC: "#f59e0b",
      stroke: "#111827",
      glow: "#f59e0b",
      motif: "shards",
      weight: 900,
    },
    Romance: {
      fontFamily: "'Palatino Linotype', Georgia, serif",
      letterSpacing: 1.0,
      uppercase: false,
      gradA: "#ffe4e6",
      gradB: "#fb7185",
      gradC: "#f43f5e",
      stroke: "#4c0519",
      glow: "#fb7185",
      motif: "spotlight",
      weight: 700,
    },
  };

  const base = genreProfiles[genre] || genreProfiles.Drama;
  // Subtle deterministic variation by franchise/title hash so two films in the same genre still feel distinct
  const angle = [0, 35, 90, 135][seed % 4];
  const isEvent = !!(item.isCrossover || item.isFinale);
  const gradA = isEvent ? "#fffbeb" : base.gradA;
  const gradB = isEvent ? theme.primary : base.gradB;
  const gradC = isEvent ? theme.accent : base.gradC;

  return {
    id: "tr-" + seed.toString(36),
    fontFamily: base.fontFamily,
    letterSpacing: base.letterSpacing,
    uppercase: base.uppercase || isEvent,
    weight: isEvent ? 900 : base.weight,
    gradA,
    gradB,
    gradC,
    angle,
    stroke: base.stroke,
    glow: isEvent ? theme.primary : base.glow,
    motif: isEvent ? "rays" : base.motif,
    isEvent,
  };
}

// Clean deterministic line wrapping for titles of any length
export function wrapTitle(text, maxCharsPerLine = 20, maxLines = 3) {
  const clean = String(text || "Untitled Project").replace(/\s+/g, " ").trim();
  if (clean.length <= maxCharsPerLine) return [clean];
  const words = clean.split(" ");
  const lines = [];
  let cur = "";
  for (const rawWord of words) {
    // Hard-break extraordinarily long single tokens
    const word = rawWord.length > maxCharsPerLine + 2
      ? rawWord.slice(0, maxCharsPerLine - 1) + "…"
      : rawWord;
    if (!cur) {
      cur = word;
    } else if (cur.length + 1 + word.length <= maxCharsPerLine) {
      cur += " " + word;
    } else {
      lines.push(cur);
      cur = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) {
    // If there are remaining words beyond maxLines, join & ellipsize
    const consumedWords = lines.join(" ").split(" ").filter(Boolean).length;
    const rest = words.slice(consumedWords).join(" ");
    if (rest.length > maxCharsPerLine) {
      lines.push(rest.slice(0, Math.max(4, maxCharsPerLine - 1)).trimEnd() + "…");
    } else {
      lines.push(rest || cur);
    }
  }
  return lines.slice(0, maxLines);
}

// Render deterministic geometric studio emblem (generic, driven purely by studio name)
function renderStudioEmblem(studioName, cx, cy, r, primary, accent) {
  const seed = hashSeed(studioName || "Studio");
  const variant = seed % 4;
  const initials = String(studioName || "ST")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "ST";
  let shape = "";
  if (variant === 0) {
    shape = `<polygon points="${cx},${cy - r} ${cx + r * 0.92},${cy - r * 0.3} ${cx + r * 0.58},${cy + r * 0.85} ${cx - r * 0.58},${cy + r * 0.85} ${cx - r * 0.92},${cy - r * 0.3}" fill="none" stroke="${primary}" stroke-width="2"/>`;
  } else if (variant === 1) {
    shape = `<polygon points="${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}" fill="none" stroke="${primary}" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="${r * 0.62}" fill="none" stroke="${accent}" stroke-width="1.2" opacity="0.7"/>`;
  } else if (variant === 2) {
    shape = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${primary}" stroke-width="2"/><rect x="${cx - r * 0.62}" y="${cy - r * 0.62}" width="${r * 1.24}" height="${r * 1.24}" fill="none" stroke="${accent}" stroke-width="1.2" opacity="0.65"/>`;
  } else {
    shape = `<polygon points="${cx - r * 0.85},${cy - r * 0.5} ${cx},${cy - r} ${cx + r * 0.85},${cy - r * 0.5} ${cx + r * 0.85},${cy + r * 0.5} ${cx},${cy + r} ${cx - r * 0.85},${cy + r * 0.5}" fill="none" stroke="${primary}" stroke-width="2"/>`;
  }
  return `<g class="studio-emblem">${shape}<text x="${cx}" y="${cy + 4.5}" text-anchor="middle" fill="${primary}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="${Math.round(r * 0.72)}" font-weight="800" letter-spacing="1">${escapeXml(initials)}</text></g>`;
}

// Render subtle procedural genre motif clipped inside a card
function renderMotif(motif, x, y, w, h, color) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  switch (motif) {
    case "orbital":
      return `<g opacity="0.16" stroke="${color}" fill="none"><ellipse cx="${cx}" cy="${cy}" rx="${w * 0.42}" ry="${h * 0.24}" transform="rotate(-14 ${cx} ${cy})" stroke-width="1.2"/><ellipse cx="${cx}" cy="${cy}" rx="${w * 0.34}" ry="${h * 0.16}" transform="rotate(18 ${cx} ${cy})" stroke-width="1"/><circle cx="${cx + w * 0.28}" cy="${cy - h * 0.12}" r="3" fill="${color}"/></g>`;
    case "rays":
      return `<g opacity="0.15" stroke="${color}" stroke-width="1.4"><line x1="${cx}" y1="${cy}" x2="${x + 12}" y2="${y + 10}"/><line x1="${cx}" y1="${cy}" x2="${x + w - 12}" y2="${y + 10}"/><line x1="${cx}" y1="${cy}" x2="${x + 12}" y2="${y + h - 10}"/><line x1="${cx}" y1="${cy}" x2="${x + w - 12}" y2="${y + h - 10}"/><line x1="${cx}" y1="${cy}" x2="${cx}" y2="${y + 6}"/><line x1="${cx}" y1="${cy}" x2="${cx}" y2="${y + h - 6}"/></g>`;
    case "crest":
      return `<g opacity="0.16" stroke="${color}" fill="none" stroke-width="1.2"><polygon points="${cx},${y + 14} ${cx + w * 0.22},${cy} ${cx},${y + h - 14} ${cx - w * 0.22},${cy}"/><polygon points="${cx},${y + 24} ${cx + w * 0.14},${cy} ${cx},${y + h - 24} ${cx - w * 0.14},${cy}"/></g>`;
    case "shards":
      return `<g opacity="0.14" fill="${color}"><polygon points="${x + 10},${y + h - 8} ${x + w * 0.28},${y + 12} ${x + w * 0.34},${y + h - 8}"/><polygon points="${x + w - 10},${y + 8} ${x + w * 0.72},${y + h - 12} ${x + w * 0.66},${y + 8}"/></g>`;
    case "grid":
      return `<g opacity="0.12" stroke="${color}" stroke-width="1"><line x1="${x + 14}" y1="${cy}" x2="${x + w - 14}" y2="${cy}"/><line x1="${cx}" y1="${y + 14}" x2="${cx}" y2="${y + h - 14}"/><rect x="${x + 18}" y="${y + 18}" width="${w - 36}" height="${h - 36}" fill="none"/></g>`;
    case "halftone":
      return `<g opacity="0.15" fill="${color}"><circle cx="${x + 22}" cy="${y + 22}" r="4"/><circle cx="${x + 36}" cy="${y + 22}" r="3"/><circle cx="${x + 22}" cy="${y + 36}" r="3"/><circle cx="${x + w - 22}" cy="${y + h - 22}" r="4"/><circle cx="${x + w - 36}" cy="${y + h - 22}" r="3"/></g>`;
    case "compass":
      return `<g opacity="0.16" stroke="${color}" fill="none" stroke-width="1.2"><circle cx="${cx}" cy="${cy}" r="${Math.min(w, h) * 0.32}"/><line x1="${cx - 26}" y1="${cy}" x2="${cx + 26}" y2="${cy}"/><line x1="${cx}" y1="${cy - 26}" x2="${cx}" y2="${cy + 26}"/></g>`;
    default:
      return `<g opacity="0.12" fill="${color}"><ellipse cx="${cx}" cy="${y + 10}" rx="${w * 0.35}" ry="${h * 0.16}"/></g>`;
  }
}

export function resolveTheme(themeId, customPrimary, customAccent) {
  const base = SLATE_THEMES[themeId] || SLATE_THEMES["hall-h-midnight"];
  const primary = validHex(customPrimary) || base.primary;
  const accent = validHex(customAccent) || base.accent;
  return {
    ...base,
    primary,
    accent,
    barColor: primary,
  };
}

// Build a normalized, self-contained, immutable-ready slate spec
export function buildSlateSpec(s, input = {}) {
  const layout = SLATE_LAYOUTS.some((l) => l.id === input.layout)
    ? input.layout
    : "phase-reveal";
  const themeId = SLATE_THEMES[input.themeId] ? input.themeId : "hall-h-midnight";
  const studioName = String(input.studioName || s?.studio || "Independent Studio").trim();
  const simYear = s ? simDate(s).year : new Date().getFullYear();
  const conventionName = String(input.conventionName || "San Diego Comic-Con").trim();
  const conventionYear = parseConventionYear(input.conventionYear, simYear);
  const title = String(input.title || (studioName + " Slate Presentation")).trim();
  const subtitle = String(input.subtitle || "").trim();
  const banner = String(input.banner || "").trim();
  const customPrimary = validHex(input.customPrimary) || "";
  const customAccent = validHex(input.customAccent) || "";

  const rawItems = Array.isArray(input.items) ? input.items : [];
  // Strip any accidental sensitive/unannounced fields — keep only public-safe slate fields
  const items = rawItems.map((it, idx) => ({
    key: String(it.key || ("item-" + idx)),
    entityType: String(it.entityType || "plan"),
    planId: it.planId ?? null,
    filmId: it.filmId ?? null,
    seriesId: it.seriesId ?? null,
    seasonNumber: it.seasonNumber ?? null,
    title: String(it.title || "Untitled Project").trim(),
    format: String(it.format || "Film").trim(),
    genre: String(it.genre || "Drama").trim(),
    secondaryGenre: String(it.secondaryGenre || "").trim(),
    dueWeek: it.dueWeek != null && Number.isFinite(+it.dueWeek) ? +it.dueWeek : null,
    releaseWindow: String(it.releaseWindow || "TBD").trim() || "TBD",
    brandId: it.brandId ?? null,
    brandTitle: String(it.brandTitle || "").trim(),
    universeId: it.universeId ?? null,
    universeTitle: String(it.universeTitle || "").trim(),
    sagaTitle: String(it.sagaTitle || "").trim(),
    phaseTitle: String(it.phaseTitle || "").trim(),
    kind: String(it.kind || "Standalone").trim(),
    isCrossover: !!it.isCrossover,
    isFinale: !!it.isFinale,
    isSecret: !!it.isSecret,
    isUntitled: !!it.isUntitled,
  }));

  return {
    layout,
    themeId,
    customPrimary,
    customAccent,
    studioName,
    conventionName,
    conventionYear,
    title,
    subtitle,
    banner,
    items,
  };
}

// Render a single project card inside the SVG
function renderProjectCard(item, box, theme, defs, idx, revealed, hero = false) {
  const { x, y, w, h } = box;
  const clipId = "clip-" + idx;
  defs.push(`<clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${hero ? 18 : 12}"/></clipPath>`);

  if (!revealed) {
    return `<g class="slate-card is-hidden" data-slate-idx="${idx}">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${hero ? 18 : 12}" fill="${theme.panelBg}" fill-opacity="0.55" stroke="${theme.panelBorder}" stroke-width="1.5" stroke-dasharray="6 5"/>
      <text x="${x + w / 2}" y="${y + h / 2 - 4}" text-anchor="middle" fill="${theme.muted}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="${hero ? 22 : 13}" font-weight="700" letter-spacing="3">UNREVEALED TITLE</text>
      <text x="${x + w / 2}" y="${y + h / 2 + (hero ? 24 : 15)}" text-anchor="middle" fill="${theme.primary}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="${hero ? 14 : 10}" opacity="0.8" letter-spacing="2">SLOT #${idx + 1}</text>
    </g>`;
  }

  const tr = deriveTitleTreatment(item, theme);
  const gradId = "grad-" + idx + "-" + tr.id;
  const rad = (tr.angle * Math.PI) / 180;
  const x2 = Math.round(50 + Math.cos(rad) * 50);
  const y2 = Math.round(50 + Math.sin(rad) * 50);
  defs.push(
    `<linearGradient id="${gradId}" x1="0%" y1="0%" x2="${x2}%" y2="${y2}%"><stop offset="0%" stop-color="${tr.gradA}"/><stop offset="52%" stop-color="${tr.gradB}"/><stop offset="100%" stop-color="${tr.gradC}"/></linearGradient>`,
  );

  const displayRaw = tr.uppercase ? item.title.toUpperCase() : item.title;
  const maxChars = hero
    ? Math.max(18, Math.floor((w - 80) / 22))
    : Math.max(12, Math.floor((w - 28) / 9.8));
  const lines = wrapTitle(displayRaw, maxChars, hero ? 3 : 3);
  const longestLine = Math.max(...lines.map((l) => l.length), 1);

  // Dynamically scale font size so long titles never clip horizontally or vertically
  let fontSize = hero ? 52 : tr.isEvent ? 21 : 18;
  const availW = w - (hero ? 72 : 28);
  const estCharW = fontSize * (tr.uppercase ? 0.68 : 0.58) + tr.letterSpacing;
  if (longestLine * estCharW > availW) {
    fontSize = Math.max(hero ? 24 : 12, Math.floor((availW / longestLine - tr.letterSpacing) / (tr.uppercase ? 0.68 : 0.58)));
  }
  const lineHeight = Math.round(fontSize * 1.18);
  const totalTextH = lines.length * lineHeight;
  const titleCenterY = y + h * (hero ? 0.5 : 0.5) - totalTextH / 2 + fontSize * 0.85;

  const borderStroke = tr.isEvent ? theme.primary : theme.panelBorder;
  const borderWidth = tr.isEvent ? (hero ? 3 : 2.2) : 1.3;
  const filterAttr = tr.isEvent || hero ? ' filter="url(#slate-glow)"' : ' filter="url(#slate-shadow)"';

  // Top badges: Format pill + Event/Crossover/Finale pill
  const formatText = item.format.toUpperCase();
  const formatPillW = Math.min(w * 0.48, Math.max(54, formatText.length * 6.8 + 16));
  const eventTag = item.isFinale
    ? "PHASE FINALE"
    : item.isCrossover
      ? "CROSSOVER EVENT"
      : item.isUntitled
        ? "TEASER"
        : "";
  const eventPillW = eventTag ? Math.min(w * 0.48, Math.max(66, eventTag.length * 6.2 + 16)) : 0;

  // Subtitle line: franchise/universe + genre
  const metaParts = [];
  if (item.brandTitle) metaParts.push(item.brandTitle);
  else if (item.universeTitle) metaParts.push(item.universeTitle);
  if (item.genre) metaParts.push(item.genre);
  const metaStr = metaParts.join(" · ");
  const metaMax = Math.max(16, Math.floor((w - 24) / 6.2));
  const metaDisplay = metaStr.length > metaMax ? metaStr.slice(0, metaMax - 1) + "…" : metaStr;

  const titleLinesSvg = lines
    .map(
      (line, li) =>
        `<text x="${x + w / 2}" y="${Math.round(titleCenterY + li * lineHeight)}" text-anchor="middle" font-family="${escapeXml(tr.fontFamily)}" font-size="${fontSize}" font-weight="${tr.weight}" letter-spacing="${tr.letterSpacing}" fill="url(#${gradId})" stroke="${tr.stroke}" stroke-width="${hero ? 1.4 : 0.8}" paint-order="stroke"${filterAttr}>${escapeXml(line)}</text>`,
    )
    .join("");

  const releasePillW = Math.min(w - 24, Math.max(88, item.releaseWindow.length * 7.6 + 24));
  const releaseY = y + h - (hero ? 44 : 26);

  return `<g class="slate-card is-revealed${tr.isEvent ? " is-event" : ""}" data-slate-idx="${idx}">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${hero ? 18 : 12}" fill="${theme.panelBg}" stroke="${borderStroke}" stroke-width="${borderWidth}"/>
    ${tr.isEvent ? `<rect x="${x + 3}" y="${y + 3}" width="${w - 6}" height="${h - 6}" rx="${hero ? 15 : 9}" fill="none" stroke="${theme.accent}" stroke-width="0.9" opacity="0.55"/>` : ""}
    <g clip-path="url(#${clipId})">${renderMotif(tr.motif, x, y, w, h, tr.glow)}</g>
    <rect x="${x + 12}" y="${y + 10}" width="${formatPillW}" height="${hero ? 24 : 18}" rx="4" fill="${theme.accent}" fill-opacity="0.18" stroke="${theme.accent}" stroke-width="0.8"/>
    <text x="${x + 12 + formatPillW / 2}" y="${y + (hero ? 26 : 22)}" text-anchor="middle" fill="${theme.accent}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="${hero ? 11 : 9}" font-weight="800" letter-spacing="1.1">${escapeXml(formatText)}</text>
    ${eventTag ? `<rect x="${x + w - 12 - eventPillW}" y="${y + 10}" width="${eventPillW}" height="${hero ? 24 : 18}" rx="4" fill="${theme.primary}" fill-opacity="0.22" stroke="${theme.primary}" stroke-width="0.9"/><text x="${x + w - 12 - eventPillW / 2}" y="${y + (hero ? 26 : 22)}" text-anchor="middle" fill="${theme.primary}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="${hero ? 10 : 8.5}" font-weight="800" letter-spacing="0.9">${escapeXml(eventTag)}</text>` : ""}
    ${titleLinesSvg}
    ${metaDisplay ? `<text x="${x + w / 2}" y="${releaseY - (hero ? 14 : 8)}" text-anchor="middle" fill="${theme.muted}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="${hero ? 14 : 10}" font-weight="600" letter-spacing="0.8">${escapeXml(metaDisplay)}</text>` : ""}
    <rect x="${x + (w - releasePillW) / 2}" y="${releaseY}" width="${releasePillW}" height="${hero ? 28 : 20}" rx="10" fill="${theme.primary}" fill-opacity="${tr.isEvent ? 0.28 : 0.16}" stroke="${theme.primary}" stroke-width="0.9"/>
    <text x="${x + w / 2}" y="${releaseY + (hero ? 19 : 13.5)}" text-anchor="middle" fill="${theme.text}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="${hero ? 13 : 10.5}" font-weight="800" letter-spacing="1.1">${escapeXml(item.releaseWindow.toUpperCase())}</text>
  </g>`;
}

// Compute non-overlapping layout coordinates and render standalone deterministic SVG
export function renderSlateSvg(rawSpec, opts = {}) {
  const spec = rawSpec.items ? rawSpec : buildSlateSpec(null, rawSpec);
  const theme = resolveTheme(spec.themeId, spec.customPrimary, spec.customAccent);
  const items = spec.items || [];
  const total = items.length;
  const revealCount =
    opts.revealCount == null ? total : Math.max(0, Math.min(total, Math.floor(opts.revealCount)));

  const headerH = spec.banner || spec.subtitle ? 136 : 112;
  const footerH = 44;
  const padX = 48;
  const boxes = [];
  const connectors = [];
  const laneHeaders = [];

  let width = 1440;
  let height = 820;

  if (total === 0) {
    width = 1280;
    height = 520;
  } else if (spec.layout === "project-announcement") {
    width = 1280;
    const heroW = 920;
    const heroH = 390;
    const heroX = (width - heroW) / 2;
    const heroY = headerH + 24;
    boxes.push({ x: heroX, y: heroY, w: heroW, h: heroH, hero: true, itemIndex: 0 });
    if (total > 1) {
      const rest = total - 1;
      const cols = Math.min(4, rest);
      const rows = Math.ceil(rest / cols);
      const gap = 20;
      const cardW = Math.floor((width - padX * 2 - gap * (cols - 1)) / cols);
      const cardH = 152;
      const startY = heroY + heroH + 34;
      for (let i = 1; i < total; i++) {
        const idx = i - 1;
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        boxes.push({
          x: padX + c * (cardW + gap),
          y: startY + r * (cardH + gap),
          w: cardW,
          h: cardH,
          hero: false,
          itemIndex: i,
        });
      }
      height = startY + rows * (cardH + gap) + footerH + 16;
    } else {
      height = heroY + heroH + footerH + 40;
    }
  } else if (spec.layout === "phase-reveal") {
    // Classic cinematic universe phase reveal: alternating above/below central branded bar(s)
    // Automatically wraps into clean multi-tier bars for 10+ / 15+ items so nothing ever overlaps!
    const perTier = total <= 8 ? total : Math.min(8, Math.ceil(total / Math.ceil(total / 8)));
    const tiers = Math.ceil(total / perTier);
    const cardW = perTier <= 4 ? 290 : perTier <= 6 ? 250 : 226;
    const cardH = 158;
    const hGap = 24;
    // Alternating top & bottom slots share horizontal progression cleanly with zero x-overlap per side
    const maxPerSide = Math.ceil(perTier / 2);
    const neededW = padX * 2 + maxPerSide * cardW + Math.max(0, maxPerSide - 1) * hGap + (perTier > 1 ? Math.round(cardW * 0.48) : 0);
    width = Math.max(1280, Math.min(1840, neededW));
    const tierH = cardH * 2 + 124;

    for (let t = 0; t < tiers; t++) {
      const startIdx = t * perTier;
      const endIdx = Math.min(total, startIdx + perTier);
      const count = endIdx - startIdx;
      const barY = headerH + 26 + t * (tierH + 34) + cardH + 56;
      const barX1 = padX;
      const barX2 = width - padX;
      connectors.push(
        `<line x1="${barX1}" y1="${barY}" x2="${barX2}" y2="${barY}" stroke="${theme.barColor}" stroke-width="4" stroke-linecap="round" opacity="0.88"/>`,
      );
      if (tiers > 1) {
        laneHeaders.push(
          `<text x="${barX1}" y="${barY - 10}" fill="${theme.primary}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="11" font-weight="800" letter-spacing="2">SLATE WAVE ${t + 1}</text>`,
        );
      }

      const topCount = Math.ceil(count / 2);
      const botCount = Math.floor(count / 2);
      const usableW = width - padX * 2;
      const topStep = topCount > 1 ? (usableW - cardW) / (topCount - 1) : 0;
      const botOffset = topCount > 1 ? Math.min(Math.round(cardW * 0.42), Math.round(topStep * 0.45)) : 0;
      const botUsable = Math.max(cardW, usableW - botOffset);
      const botStep = botCount > 1 ? (botUsable - cardW) / (botCount - 1) : 0;

      for (let local = 0; local < count; local++) {
        const globalIdx = startIdx + local;
        const isTop = local % 2 === 0;
        const sideIdx = Math.floor(local / 2);
        const x = isTop
          ? Math.round(padX + (topCount === 1 ? (usableW - cardW) / 2 : sideIdx * topStep))
          : Math.round(padX + botOffset + (botCount === 1 ? (botUsable - cardW) / 2 : sideIdx * botStep));
        const y = isTop ? barY - 40 - cardH : barY + 40;
        const cx = x + cardW / 2;
        const stemY1 = isTop ? y + cardH : barY;
        const stemY2 = isTop ? barY : y;
        connectors.push(
          `<line x1="${cx}" y1="${stemY1}" x2="${cx}" y2="${stemY2}" stroke="${theme.primary}" stroke-width="2" opacity="0.75"/><circle cx="${cx}" cy="${barY}" r="6" fill="${theme.bgStart}" stroke="${theme.primary}" stroke-width="2.5"/>`,
        );
        boxes.push({ x, y, w: cardW, h: cardH, hero: false, itemIndex: globalIdx });
      }
    }
    height = headerH + 26 + tiers * tierH + Math.max(0, tiers - 1) * 34 + footerH + 24;
  } else if (spec.layout === "studio-slate") {
    // Multi-year studio slate lanes grouped by release year
    const groups = new Map();
    for (let i = 0; i < total; i++) {
      const yr = extractReleaseYear(items[i].releaseWindow, items[i].dueWeek);
      if (!groups.has(yr)) groups.set(yr, []);
      groups.get(yr).push(i);
    }
    const years = [...groups.keys()].sort((a, b) => {
      if (a === "TBD") return 1;
      if (b === "TBD") return -1;
      return Number(a) - Number(b);
    });
    width = 1480;
    const cols = 4;
    const gap = 20;
    const cardW = Math.floor((width - padX * 2 - gap * (cols - 1)) / cols);
    const cardH = 154;
    let curY = headerH + 22;

    for (const yr of years) {
      const idxs = groups.get(yr);
      laneHeaders.push(
        `<g><rect x="${padX}" y="${curY}" width="92" height="28" rx="6" fill="${theme.primary}" fill-opacity="0.2" stroke="${theme.primary}" stroke-width="1"/><text x="${padX + 46}" y="${curY + 19}" text-anchor="middle" fill="${theme.primary}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="14" font-weight="800" letter-spacing="1.6">${escapeXml(yr)}</text><line x1="${padX + 106}" y1="${curY + 14}" x2="${width - padX}" y2="${curY + 14}" stroke="${theme.panelBorder}" stroke-width="1.2"/></g>`,
      );
      curY += 40;
      const rows = Math.ceil(idxs.length / cols);
      for (let k = 0; k < idxs.length; k++) {
        const r = Math.floor(k / cols);
        const c = k % cols;
        boxes.push({
          x: padX + c * (cardW + gap),
          y: curY + r * (cardH + gap),
          w: cardW,
          h: cardH,
          hero: false,
          itemIndex: idxs[k],
        });
      }
      curY += rows * (cardH + gap) + 14;
    }
    height = curY + footerH + 12;
  } else if (spec.layout === "franchise-roadmap") {
    // Horizontal tracks grouped by franchise / universe
    const tracks = new Map();
    for (let i = 0; i < total; i++) {
      const key = items[i].brandTitle || items[i].universeTitle || "Original & Standalone";
      if (!tracks.has(key)) tracks.set(key, []);
      tracks.get(key).push(i);
    }
    width = 1480;
    const cols = 4;
    const gap = 24;
    const cardW = Math.floor((width - padX * 2 - gap * (cols - 1)) / cols);
    const cardH = 154;
    let curY = headerH + 22;

    for (const [trackName, idxs] of tracks.entries()) {
      laneHeaders.push(
        `<g><text x="${padX}" y="${curY + 18}" fill="${theme.accent}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="14" font-weight="800" letter-spacing="1.6">${escapeXml(trackName.toUpperCase())}</text><line x1="${padX}" y1="${curY + 26}" x2="${width - padX}" y2="${curY + 26}" stroke="${theme.panelBorder}" stroke-width="1.2"/></g>`,
      );
      curY += 38;
      const rows = Math.ceil(idxs.length / cols);
      for (let k = 0; k < idxs.length; k++) {
        const r = Math.floor(k / cols);
        const c = k % cols;
        const bx = padX + c * (cardW + gap);
        const by = curY + r * (cardH + gap);
        boxes.push({ x: bx, y: by, w: cardW, h: cardH, hero: false, itemIndex: idxs[k] });
        if (k + 1 < idxs.length && c + 1 < cols) {
          const ax1 = bx + cardW + 3;
          const ax2 = bx + cardW + gap - 4;
          const ay = by + cardH / 2;
          connectors.push(
            `<line x1="${ax1}" y1="${ay}" x2="${ax2}" y2="${ay}" stroke="${theme.primary}" stroke-width="2"/><polygon points="${ax2},${ay - 4} ${ax2 + 5},${ay} ${ax2},${ay + 4}" fill="${theme.primary}"/>`,
          );
        }
      }
      curY += rows * (cardH + gap) + 16;
    }
    height = curY + footerH + 12;
  } else {
    // "timeline" — Chronological horizontal multi-row timeline
    const cols = total <= 4 ? Math.max(1, total) : Math.min(5, Math.ceil(total / Math.ceil(total / 5)));
    const rows = Math.ceil(total / cols);
    width = Math.max(1280, Math.min(1680, padX * 2 + cols * 280 + (cols - 1) * 26));
    const gapX = 26;
    const gapY = 58;
    const cardW = Math.floor((width - padX * 2 - gapX * (cols - 1)) / cols);
    const cardH = 160;
    const startY = headerH + 46;

    for (let r = 0; r < rows; r++) {
      const railY = startY + r * (cardH + gapY) - 18;
      connectors.push(
        `<line x1="${padX}" y1="${railY}" x2="${width - padX}" y2="${railY}" stroke="${theme.barColor}" stroke-width="3" opacity="0.8"/>`,
      );
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        if (idx >= total) break;
        const bx = padX + c * (cardW + gapX);
        const by = startY + r * (cardH + gapY);
        const cx = bx + cardW / 2;
        connectors.push(
          `<circle cx="${cx}" cy="${railY}" r="5.5" fill="${theme.bgStart}" stroke="${theme.primary}" stroke-width="2.2"/><line x1="${cx}" y1="${railY + 5.5}" x2="${cx}" y2="${by}" stroke="${theme.primary}" stroke-width="1.6" opacity="0.7"/>`,
        );
        boxes.push({ x: bx, y: by, w: cardW, h: cardH, hero: false, itemIndex: idx });
      }
    }
    height = startY + rows * (cardH + gapY) - gapY + footerH + 34;
  }

  const defs = [
    `<linearGradient id="slate-bg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${theme.bgStart}"/><stop offset="100%" stop-color="${theme.bgEnd}"/></linearGradient>`,
    `<filter id="slate-shadow" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000000" flood-opacity="0.65"/></filter>`,
    `<filter id="slate-glow" x="-15%" y="-15%" width="130%" height="130%"><feDropShadow dx="0" dy="0" stdDeviation="3.5" flood-color="${theme.primary}" flood-opacity="0.55"/></filter>`,
  ];

  // Render cards in item order
  const cardsSvg = boxes
    .map((box) =>
      renderProjectCard(
        items[box.itemIndex],
        box,
        theme,
        defs,
        box.itemIndex,
        box.itemIndex < revealCount,
        !!box.hero,
      ),
    )
    .join("");

  const emptyStateSvg =
    total === 0
      ? `<text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="${theme.muted}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="20" font-weight="600">Select films, TV series, phases, or teasers to build your presentation slate.</text>`
      : "";

  const convBadge = (spec.conventionName + " · " + spec.conventionYear).toUpperCase();
  const convBadgeW = Math.max(180, convBadge.length * 7.8 + 30);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escapeXml(spec.title)}">
  <defs>${defs.join("")}</defs>
  <rect x="0" y="0" width="${width}" height="${height}" fill="url(#slate-bg)"/>
  <rect x="14" y="14" width="${width - 28}" height="${height - 28}" rx="16" fill="none" stroke="${theme.panelBorder}" stroke-width="1.2" opacity="0.65"/>
  <g class="slate-header">
    ${renderStudioEmblem(spec.studioName, padX + 24, 56, 22, theme.primary, theme.accent)}
    <text x="${padX + 58}" y="${48}" fill="${theme.primary}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="13" font-weight="800" letter-spacing="2.4">${escapeXml(spec.studioName.toUpperCase())}</text>
    <text x="${padX + 58}" y="${76}" fill="${theme.text}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="28" font-weight="900" letter-spacing="1.2">${escapeXml(spec.title)}</text>
    ${spec.subtitle ? `<text x="${padX + 58}" y="${98}" fill="${theme.muted}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="13" font-weight="600" letter-spacing="0.8">${escapeXml(spec.subtitle)}</text>` : ""}
    ${spec.banner ? `<rect x="${padX + 58}" y="${spec.subtitle ? 106 : 88}" width="${Math.min(width - padX * 2 - 260, Math.max(160, spec.banner.length * 8.2 + 28))}" height="22" rx="4" fill="${theme.accent}" fill-opacity="0.16" stroke="${theme.accent}" stroke-width="0.9"/><text x="${padX + 72}" y="${spec.subtitle ? 121 : 103}" fill="${theme.accent}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="11" font-weight="800" letter-spacing="1.6">${escapeXml(spec.banner.toUpperCase())}</text>` : ""}
    <rect x="${width - padX - convBadgeW}" y="38" width="${convBadgeW}" height="32" rx="16" fill="${theme.primary}" fill-opacity="0.18" stroke="${theme.primary}" stroke-width="1.2"/>
    <text x="${width - padX - convBadgeW / 2}" y="58.5" text-anchor="middle" fill="${theme.primary}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="11.5" font-weight="800" letter-spacing="1.5">${escapeXml(convBadge)}</text>
  </g>
  <g class="slate-lanes">${laneHeaders.join("")}</g>
  <g class="slate-connectors">${connectors.join("")}</g>
  <g class="slate-cards">${cardsSvg}</g>
  ${emptyStateSvg}
  <g class="slate-footer">
    <line x1="${padX}" y1="${height - footerH}" x2="${width - padX}" y2="${height - footerH}" stroke="${theme.panelBorder}" stroke-width="1" opacity="0.6"/>
    <text x="${padX}" y="${height - 18}" fill="${theme.muted}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="11" font-weight="700" letter-spacing="1.4">${escapeXml(spec.studioName.toUpperCase())} · OFFICIAL SLATE PRESENTATION</text>
    <text x="${width - padX}" y="${height - 18}" text-anchor="end" fill="${theme.muted}" font-family="'Trebuchet MS', Arial, sans-serif" font-size="11" font-weight="700" letter-spacing="1.2">${total} ${total === 1 ? "TITLE" : "TITLES"} · ${escapeXml(spec.layout.toUpperCase())}</text>
  </g>
</svg>`;

  return {
    svg,
    width,
    height,
    boxes,
    layout: spec.layout,
    itemCount: total,
  };
}

// Save a builder draft for an upcoming convention (zero gameplay rewards)
export function saveSlateDraft(s, eventWeek, rawSpec) {
  initSlatePresentations(s);
  const spec = buildSlateSpec(s, rawSpec);
  s.slateDrafts[eventWeek] = deepClone(spec);
  return s.slateDrafts[eventWeek];
}

// Officially publish a visual slate presentation:
// - Applies convention hype/reception ONCE per convention week (reusing existing s.presentations guard — ZERO double-counting!)
// - Reveals selected secret/unannounced roadmap projects, films, and TV series
// - Publishes a The Backlot (Industry News) coverage item
// - Saves an immutable deep-cloned snapshot in s.slatePresentations
export function publishSlatePresentation(s, rawSpec, { eventWeek = null, pay = null } = {}) {
  initSlatePresentations(s);
  const spec = buildSlateSpec(s, rawSpec);
  check(spec.items.length > 0, "Select at least one project or teaser for your slate presentation.");

  const week = eventWeek != null && Number.isFinite(+eventWeek) ? +eventWeek : s.week;
  const alreadyRewarded =
    s.presentations.some((p) => p.week === week && p.label === spec.conventionName) ||
    s.slatePresentations.some(
      (p) => p.conventionWeek === week && p.conventionName === spec.conventionName && p.reception?.rewardApplied,
    );

  // Resolve live entities to update visibility and compute reception
  const planRows = [];
  const tvRows = [];
  for (const item of spec.items) {
    if (item.planId != null) {
      const r = (s.plans || []).find((x) => x.id === item.planId && !x.closed);
      if (r) planRows.push({ item, plan: r });
    } else if (item.seriesId != null) {
      const tv = initTelevision(s);
      const show = (tv.series || []).find((x) => x.id === item.seriesId);
      if (show) tvRows.push({ item, show });
    }
  }

  let reaction = 0;
  let media = 0;
  let cost = 0;
  const perItemReactions = [];
  let rewardApplied = false;

  if (!alreadyRewarded) {
    rewardApplied = true;
    const baseEntry = spec.conventionName === "San Diego Comic-Con" ? 160 : spec.conventionName === "New York Comic Con" ? 110 : 90;
    cost = s.rules?.freeAds ? 0 : baseEntry;
    if (pay && cost > 0) pay(s, null, spec.conventionName, -cost);

    const crowd =
      s.rules?.noStudios || s.rules?.noReleases
        ? 0
        : (s.competition || []).filter((x) => x.release > s.week && x.release - s.week < 7).length;

    const strength =
      sum(spec.items, (it) => {
        const b = it.brandId != null ? s.brands?.[it.brandId] : null;
        return b ? ((b.recognition || 0) - (b.fatigue || 0)) / 6 : 0;
      }) / spec.items.length;

    const linkedFilms = planRows
      .map(({ plan }) => (s.films || []).find((f) => f.id === plan.film))
      .filter(Boolean);
    const attention =
      sum(
        linkedFilms,
        (f) => (f.cast ? castPopularity(s, f) / 12 : 0) + (f.awareness || 0) / 8,
      ) / spec.items.length;

    const scopeBonus = Math.min(14, spec.items.length * 2 + (spec.items.some((x) => x.isCrossover || x.isFinale) ? 4 : 0));
    reaction = clamp(Math.round(roll(s, 77) + strength + attention + (s.rep || 50) / 6 + scopeBonus - crowd * 2));
    media = clamp(Math.round(reaction + roll(s, 31) - 15));

    for (const item of spec.items) {
      const plan = item.planId != null ? (s.plans || []).find((x) => x.id === item.planId) : null;
      const film = plan?.film != null ? (s.films || []).find((f) => f.id === plan.film) : (item.filmId != null ? (s.films || []).find((f) => f.id === item.filmId) : null);
      const b = item.brandId != null ? s.brands?.[item.brandId] : null;
      const u = item.universeId != null ? getUniverse(s, item.universeId) : null;
      const surprise = !!item.isSecret || !!(plan && plan.secret);
      const itemBonus =
        (b ? ((b.recognition || 0) - (b.fatigue || 0)) / 8 : 0) +
        (u ? ((u.recognition || 0) - (u.fatigue || 0)) / 12 : 0) +
        (film?.cast ? castPopularity(s, film) / 18 : 0) +
        (item.isCrossover || item.isFinale ? 8 : 0) +
        (surprise ? 12 : 0);
      const itemReaction = clamp(Math.round(reaction * 0.72 + 18 + itemBonus + (roll(s, 17) - 8)));
      const buzzGain = Math.round((itemReaction - 30) / 2);
      const sentiment =
        itemReaction >= 78 ? "Rave" : itemReaction >= 60 ? "Strong" : itemReaction >= 45 ? "Mixed" : "Cool";

      perItemReactions.push({
        key: item.key,
        planId: item.planId,
        filmId: film?.id ?? null,
        title: item.title,
        reaction: itemReaction,
        buzzGain,
        sentiment,
        surprise,
      });

      if (plan) {
        plan.public = true;
        plan.secret = false;
        plan.status = plan.film ? "Active" : "Announced";
        plan.buzz = clamp((plan.buzz || 0) + buzzGain);
      }
      if (film) {
        film.secret = false;
        if (plan?.due != null) film.announced = plan.due;
        else if (film.announced == null && film.release != null) film.announced = film.release;
        film.buzz = clamp((film.buzz || 0) + buzzGain);
        film.anticipation = clamp((film.anticipation || 0) + buzzGain);
        film.awareness = clamp((film.awareness || 0) + Math.round(media / 4));
      }
      if (b) b.recognition = clamp((b.recognition || 0) + Math.round(media / 12));
      if (u) u.recognition = clamp((u.recognition || 0) + Math.round(media / 24));
    }

    for (const { show } of tvRows) {
      show.secret = false;
      show.announced = true;
      show.buzz = clamp((show.buzz || 0) + Math.round((reaction - 30) / 2));
    }

    // Record in s.presentations so the classic convention form also knows this convention week was presented (zero double-counting!)
    s.presentations.push({
      week,
      label: spec.conventionName,
      titles: spec.items.map((x) => x.title),
      acts: ["Visual Slate Presentation", ...(spec.items.some((x) => x.isSecret) ? ["Surprise announcement"] : [])],
      reaction,
      media,
      cost,
      universeId: spec.items.find((x) => x.universeId != null)?.universeId ?? null,
      phaseId: null,
      perFilmReactions: perItemReactions,
      slatePresentationId: "slate-" + (s.slatePresentations.length + 1),
    });
  } else {
    // Still update visibility of newly selected secret projects without re-awarding convention hype/buzz
    for (const { plan } of planRows) {
      plan.public = true;
      plan.secret = false;
      plan.status = plan.film ? "Active" : "Announced";
    }
    for (const { show } of tvRows) {
      show.secret = false;
      show.announced = true;
    }
    const existing = s.presentations.find((p) => p.week === week && p.label === spec.conventionName);
    reaction = existing?.reaction ?? 0;
    media = existing?.media ?? 0;
  }

  // Render final SVG metadata for the immutable snapshot
  const rendered = renderSlateSvg(spec);
  const id = "slate-" + (s.slatePresentations.length + 1);
  const titlesList = spec.items.map((x) => x.title);
  const headTitles = titlesList.slice(0, 3).join(", ") + (titlesList.length > 3 ? " and " + (titlesList.length - 3) + " more" : "");

  // Publish The Backlot (Industry News) coverage
  const art = publishBacklotEvent(s, {
    source: "slate-presentation/" + id,
    section: "Industry Events",
    topic: "Box Office & Releases",
    angle: "slate-presentation",
    score: spec.items.length >= 4 ? 95 : 84,
    breaking: spec.items.length >= 3,
    refs: ["s-1"],
    headline:
      spec.studioName +
      " unveils " +
      spec.items.length +
      "-title visual slate at " +
      spec.conventionName +
      " (" +
      spec.conventionYear +
      ")",
    body: [
      spec.studioName +
        ' took the stage at ' +
        spec.conventionName +
        ' to unveil "' +
        spec.title +
        '", spotlighting ' +
        headTitles +
        ".",
      rewardApplied
        ? "Audience reception measured " + reaction + "/100 with press response at " + media + "/100."
        : "The studio released an official visual slate graphic recapping its " + spec.conventionName + " showcase.",
    ],
  });

  news(s, spec.conventionName + " visual slate published · " + spec.title + " (" + spec.items.length + " titles)");

  const snapshot = {
    id,
    week: s.week,
    conventionWeek: week,
    year: simDate(s).year,
    dateLabel: date(s, s.week),
    conventionName: spec.conventionName,
    conventionYear: spec.conventionYear,
    studioName: spec.studioName,
    layout: spec.layout,
    themeId: spec.themeId,
    title: spec.title,
    subtitle: spec.subtitle,
    banner: spec.banner,
    spec: deepClone(spec),
    svgMeta: {
      width: rendered.width,
      height: rendered.height,
      itemCount: rendered.itemCount,
      layout: rendered.layout,
      themeId: spec.themeId,
    },
    reception: {
      reaction,
      media,
      cost,
      rewardApplied,
      perItemReactions: deepClone(perItemReactions),
    },
    backlotArticleId: art?.id ?? null,
  };

  s.slatePresentations.push(snapshot);
  if (s.slateDrafts && s.slateDrafts[week]) delete s.slateDrafts[week];
  return snapshot;
}
