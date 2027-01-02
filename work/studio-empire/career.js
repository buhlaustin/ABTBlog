import { ownedPersonalAssetsValue } from "./personal-assets-catalog.js";
import { check, clamp, date, news, sum } from "./world.js";
import { PRODUCER_ROSTER, studioValuation } from "./production.js";
import { isSoldStudioFilm } from "./sold-film.js";
import { isFestivalAcquisition } from "./festival-acquisition.js";
import { HISTORICAL_LEGEND_NAMES, historicalCutoffYear, historicalSummaryAsOf } from "./talent-history.js";
import { computePersonCareer, indexPersonCareerFilms } from "./talent.js";
import { capTable, fundingRoundInvestor, fundingRoundLabel } from "./ownership.js";
import {
  formatFounderAge,
  formatFounderBirth,
  founderAge,
  readFounderBirth,
  setFounderBirth,
  syncFounderBirth,
} from "./founder-age.js";

export const CREATIVE_ROLES = [
  "Producer",
  "Executive Producer",
  "Writer",
  "Director",
  "Actor",
  "Cameo",
  "Showrunner",
];

// Industry legends are dynamically computed from dated historical records in talent-history.js
// so 2016 and other historical starts never leak future real-world releases, gross, or awards.

function uniqueCareerEntriesById(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!item) continue;
    const id = item.id;
    if (id != null && id !== "") {
      if (seen.has(id)) continue;
      seen.add(id);
    }
    out.push(item);
  }
  return out;
}

export function initCareer(s) {
  if (!s.career) {
    s.career = {
      title: "President",
      reputation: 52,
      personalWealth: 0,
      earningsLog: [],
      awards: [],
      milestones: [],
      timeline: [],
      showCredits: [],
      lifetimeAchievement: null,
      hallOfFame: null,
      creditedFilms: {},
    };
  }
  const c = s.career;
  c.title = "President";
  if (typeof c.reputation !== "number") c.reputation = 52;
  if (typeof c.personalWealth !== "number") c.personalWealth = 0;
  if (!Array.isArray(c.earningsLog)) c.earningsLog = [];
  migrateFounderShareSaleEarnings(c);
  if (!Array.isArray(c.awards)) c.awards = [];
  if (!Array.isArray(c.milestones)) c.milestones = [];
  if (!Array.isArray(c.timeline)) c.timeline = [];
  if (!Array.isArray(c.showCredits)) c.showCredits = [];
  if (c.lifetimeAchievement === undefined) c.lifetimeAchievement = null;
  if (c.hallOfFame === undefined) c.hallOfFame = null;
  if (!c.creditedFilms || typeof c.creditedFilms !== "object") c.creditedFilms = {};
  syncFounderBirth(s);
  // Existing saves may already contain duplicate milestone/timeline ids.
  const uniqueMilestones = uniqueCareerEntriesById(c.milestones);
  if (uniqueMilestones.length !== c.milestones.length) c.milestones = uniqueMilestones;
  const uniqueTimeline = uniqueCareerEntriesById(c.timeline);
  if (uniqueTimeline.length !== c.timeline.length) c.timeline = uniqueTimeline;
  reconcileFounderAwardWins(s);
  return c;
}

// Acting-category split for the President. No dedicated gender field exists on the
// founder profile; honor a stored category/gender if a save ever has one, otherwise
// compete in Actor categories (the same default as talent without an Actress tag).
export function presidentActingCategory(s, f) {
  const raw =
    s?.career?.actingCategory ||
    s?.career?.category ||
    s?.career?.gender ||
    f?.founderCastEntry?.category ||
    f?.founderCastEntry?.gender ||
    "";
  const v = String(raw).trim().toLowerCase();
  if (v === "actress" || v === "female" || v === "woman" || v === "f") return "Actress";
  return "Actor";
}

export function playerCreativeSkill(s) {
  const rep = s?.career?.reputation ?? s?.rep ?? 52;
  return clamp(Math.round(58 + rep * 0.38), 52, 96);
}

// The President's seven editable talent attributes (Sandbox Mode).
export const PRESIDENT_TALENTS = [
  ["writing", "Writing"],
  ["directing", "Directing"],
  ["acting", "Acting"],
  ["producing", "Producing"],
  ["showrunning", "Showrunning"],
  ["popularity", "Popularity"],
  ["reputation", "Reputation"],
];

// Defaults reproduce the classic President profile, so existing saves play the same
// until the talents are edited in Sandbox Mode.
export function presidentTalents(s) {
  const c = s?.career;
  const base = playerCreativeSkill(s);
  const rep = c?.reputation ?? s?.rep ?? 55;
  const defaults = {
    writing: base,
    directing: base,
    acting: base,
    producing: base,
    showrunning: clamp(Math.round(58 + (c?.reputation || 50) * 0.35), 50, 95),
    popularity: clamp(Math.round(rep * 0.85), 35, 96),
    reputation: clamp(Math.round(rep), 40, 100),
  };
  const t = c?.talents && typeof c.talents === "object" ? c.talents : {};
  const out = {};
  for (const [k] of PRESIDENT_TALENTS) {
    const v = Number(t[k]);
    out[k] = Number.isFinite(v) ? clamp(Math.round(v), 1, 99) : defaults[k];
  }
  out.genre = typeof t.genre === "string" && t.genre ? t.genre : null;
  out.secondary = typeof t.secondary === "string" && t.secondary ? t.secondary : null;
  out.customized = PRESIDENT_TALENTS.some(([k]) => Number.isFinite(Number(t[k])));
  return out;
}

export function setPresidentTalents(s, d = {}) {
  check(s?.mode === "Sandbox", "President talents can only be edited in Sandbox Mode");
  const c = initCareer(s);
  const cur = presidentTalents(s);
  const next = { ...(c.talents || {}) };
  for (const [k, label] of PRESIDENT_TALENTS) {
    if (d[k] === undefined || d[k] === "") {
      if (next[k] == null) next[k] = cur[k];
      continue;
    }
    const v = Number(d[k]);
    check(Number.isFinite(v) && v >= 1 && v <= 99, label + " must be a whole number from 1 to 99");
    next[k] = Math.round(v);
  }
  if (d.genre !== undefined) next.genre = d.genre ? String(d.genre) : null;
  if (d.secondary !== undefined) next.secondary = d.secondary ? String(d.secondary) : null;
  c.talents = next;
  news(s, (s.producer || "The President") + "'s creative talents were updated in Sandbox Mode");
  return presidentTalents(s);
}

// True once a screenplay draft has actually been delivered for this project.
export function hasCompletedDraft(f) {
  if (!f) return false;
  if (f.draftComplete) return true;
  if ((f.script || 0) > 0) return true;
  if ((f.revisions || 0) > 0) return true;
  return !["Development", "Writing"].includes(f.stage);
}

export function personOrPlayer(s, id) {
  if (id === "PLAYER") {
    const sk = playerCreativeSkill(s);
    const rep = s?.career?.reputation ?? s?.rep ?? 55;
    return {
      id: "PLAYER",
      isPlayer: true,
      name: s?.producer || "President",
      role: "President",
      skill: sk,
      rep: clamp(Math.round(rep), 40, 100),
      pop: clamp(Math.round(rep * 0.85), 35, 96),
      writing: sk,
      directing: sk,
      acting: sk,
      producing: sk,
      fee: 0,
      loyalty: 100,
      credits: [],
      awards: [],
    };
  }
  return id != null ? s?.people?.[id] ?? null : null;
}

export function presidentPerson(s) {
  const p = personOrPlayer(s, "PLAYER");
  const t = presidentTalents(s);
  return {
    ...p,
    skill: t.writing,
    writing: t.writing,
    directing: t.directing,
    acting: t.acting,
    producing: t.producing,
    showrunning: t.showrunning,
    pop: t.popularity,
    rep: t.reputation,
    genre: t.genre,
    secondary: t.secondary,
  };
}

// Genre suitability for the President: without a declared specialty the President is
// treated as a neutral generalist (0.5) rather than a mismatch (0).
export function presidentFit(s, f, genreFitFn) {
  const t = presidentTalents(s);
  if (!t.genre && !t.secondary) return 0.5;
  return genreFitFn({ genre: t.genre, secondary: t.secondary }, f);
}

export function filmFounderRoles(f) {
  if (!f) return [];
  if (Array.isArray(f.founderRoles)) {
    return f.founderRoles.filter((r) => CREATIVE_ROLES.includes(r));
  }
  // Legacy / player films without explicit founderRoles default to Producer when studio-produced
  return f.company == null && !f.distributionOnly ? ["Producer"] : [];
}

export function setFounderRoles(s, f, rolesInput) {
  initCareer(s);
  check(f && f.company == null, "Choose one of your studio's productions");
  check(
    !isSoldStudioFilm(f) && !["Library", "Cancelled"].includes(f.stage),
    "Cannot change creative credits after release",
  );
  let roles = Array.isArray(rolesInput)
    ? [...new Set(rolesInput.filter((r) => CREATIVE_ROLES.includes(r)))]
    : [];
  // Showrunner is a television-only credit.
  if (!f.series) roles = roles.filter((r) => r !== "Showrunner");
  f.founderRoles = roles;

  // Integrate self-assigned roles directly into the production workflow:
  if (roles.includes("Writer")) {
    if (f.writer == null) f.writer = "PLAYER";
  } else if (f.writer === "PLAYER" && f.stage !== "Writing") {
    f.writer = null;
  }

  f.directorIsPlayer = roles.includes("Director");
  if (Array.isArray(f.cast) && f.cast.length > 0) {
    if (roles.includes("Director") && f.cast[0] == null) f.cast[0] = "PLAYER";
  }
  if (!roles.includes("Director") && f.coDirector === "PLAYER") {
    delete f.coDirector;
  }

  if (roles.includes("Actor") || roles.includes("Cameo")) {
    f.founderCastEntry = {
      id: "PLAYER",
      isPlayer: true,
      name: s.producer || "President",
      role: roles.includes("Actor") ? "Lead" : "Cameo",
      character: roles.includes("Actor")
        ? (s.producer || "President")
        : (s.producer || "President") + " (Cameo)",
    };
  } else {
    delete f.founderCastEntry;
    // If the President was cast in an actor slot, drop that slot with the credit.
    if (Array.isArray(f.cast) && f.cast.length > 1 && f.cast.slice(1).includes("PLAYER")) {
      const keep = [];
      const meta = [];
      for (let i = 1; i < f.cast.length; i++) {
        if (f.cast[i] === "PLAYER") continue;
        keep.push(f.cast[i]);
        meta.push(f.castMeta?.[i - 1] ?? { role: "Supporting", character: "" });
      }
      f.cast = [f.cast[0], ...keep];
      if (Array.isArray(f.castMeta)) f.castMeta = meta;
    }
  }

  if (f.series) {
    if (roles.includes("Showrunner")) {
      f.showrunner = "PLAYER";
    } else if (f.showrunner === "PLAYER") {
      f.showrunner = f.writer ?? null;
    }
    const matchingTv = (s.tv?.series || []).find(
      (ser) => ser.filmId === f.id || ser.title === f.title,
    );
    if (matchingTv?.seasons?.length) {
      const latest = matchingTv.seasons[matchingTv.seasons.length - 1];
      if (roles.includes("Showrunner")) latest.showrunnerId = "PLAYER";
      else if (latest.showrunnerId === "PLAYER") latest.showrunnerId = null;
    }
  }

  return roles;
}

export function recordShowCredit(s, showData) {
  const c = initCareer(s);
  check(showData?.title, "Provide a title for the series credit");
  const roles = (showData.roles || ["Showrunner"]).filter((r) =>
    CREATIVE_ROLES.includes(r),
  );
  check(roles.length > 0, "Choose at least one valid creative role");
  const entry = {
    id: "show-" + (c.showCredits.length + 1),
    title: String(showData.title).trim(),
    year: showData.year ?? (s.year || 2026) + Math.floor((s.week || 0) / 52),
    week: showData.week ?? s.week,
    roles,
    gross: Math.max(0, Math.round(showData.gross || 0)),
    quality: clamp(showData.quality ?? 75),
    earnings: 0,
  };
  c.showCredits.push(entry);
  // Configured creative pay for TV seasons is paid (and charged to the studio)
  // by settlePresidentShowComp; a manually logged credit never mints personal cash.
  if (showData?.compProjectId) entry.compProjectId = String(showData.compProjectId);
  updatePersonalReputation(s, entry.quality, entry.gross, roles.length);
  checkCareerMilestones(s);
  return entry;
}

export const FOUNDER_SHARE_SALE_SOURCE = "Founder secondary share sale";
export const SHARE_SALE_BUCKET = "shareSale";

export function isFounderShareSaleEarning(entry) {
  if (!entry || typeof entry !== "object") return false;
  if (entry.bucket === SHARE_SALE_BUCKET) return true;
  return String(entry.source || "") === FOUNDER_SHARE_SALE_SOURCE;
}

function migrateFounderShareSaleEarnings(c) {
  if (!c || !Array.isArray(c.earningsLog)) return;
  for (const entry of c.earningsLog) {
    if (!entry || String(entry.source || "") !== FOUNDER_SHARE_SALE_SOURCE) continue;
    entry.bucket = SHARE_SALE_BUCKET;
    entry.role = "Shareholder";
  }
}

export function recordPersonalEarning(s, { amount, role = "Producer", source = "Compensation", filmId = null, bucket = null, projectTitle = null } = {}) {
  const c = initCareer(s);
  const amt = Math.round(amount || 0);
  if (amt <= 0) return c.personalWealth;
  c.personalWealth += amt;
  const entry = {
    week: s.week || 0,
    role: CREATIVE_ROLES.includes(role) ? role : "Producer",
    amount: amt,
    source,
    filmId,
  };
  if (bucket) entry.bucket = bucket;
  if (projectTitle) entry.projectTitle = projectTitle;
  c.earningsLog.push(entry);
  if (c.earningsLog.length > 400) c.earningsLog.splice(0, c.earningsLog.length - 400);
  return c.personalWealth;
}

// Realized equity from selling founder shares. Cash increases, but this is not
// pay for producing, directing, or any other creative work.
export function recordPersonalShareSale(s, amount) {
  const c = initCareer(s);
  const amt = Math.round(amount || 0);
  if (amt <= 0) return c.personalWealth;
  c.personalWealth += amt;
  c.earningsLog.push({
    week: s.week || 0,
    role: "Shareholder",
    amount: amt,
    source: FOUNDER_SHARE_SALE_SOURCE,
    filmId: null,
    bucket: SHARE_SALE_BUCKET,
  });
  if (c.earningsLog.length > 400) c.earningsLog.splice(0, c.earningsLog.length - 400);
  return c.personalWealth;
}

function updatePersonalReputation(s, quality, wwGross, roleCount = 1) {
  const c = initCareer(s);
  const qDelta = (quality - 62) * 0.16;
  const boDelta = wwGross >= 500000 ? 4.5 : wwGross >= 150000 ? 2.5 : wwGross >= 50000 ? 1 : -0.5;
  const multiBoost = roleCount >= 2 && quality >= 72 ? 1.2 : 0;
  c.reputation = clamp(Math.round((c.reputation + qDelta + boDelta + multiBoost) * 10) / 10, 5, 100);
}

// Called when a player film completes its theatrical/streaming run (or manually in tests)
export function settleFounderFilmCareer(s, f) {
  const c = initCareer(s);
  if (!f || f.company != null) return;
  const roles = filmFounderRoles(f);
  if (!roles.length) return;
  if (c.creditedFilms[f.id]) return;
  c.creditedFilms[f.id] = s.week;

  const wwGross = (f.dom || 0) + (f.int || 0);
  // Career credit only. Creative pay comes solely from the President's configured
  // Compensation & Talents terms via settlePresidentFilmComp (charged to the studio).
  // The legacy hardcoded per-role payout that used to live here minted uncharged
  // personal cash on top of those terms and has been removed.
  updatePersonalReputation(s, f.quality ?? 65, wwGross, roles.length);
  checkCareerMilestones(s);
}

function founderAwardRole(film, category, person) {
  const roles = film ? filmFounderRoles(film) : [];
  if (!roles.length) return null;

  const individual =
    /Director|Screenplay|Writing|Script|Actor|Actress|Performance|Supporting/i.test(category) &&
    !/Best Picture|Producer of the Year/i.test(category);
  // When the ceremony names a credited person, individual awards belong to the
  // founder only if that person is the President. Callers that omit `person`
  // (legacy tests, TV) keep role-based matching.
  if (individual && person !== undefined && person !== "PLAYER") return null;

  if (/Best Picture|Producer of the Year/i.test(category)) {
    return roles.includes("Producer")
      ? "Producer"
      : roles.includes("Executive Producer")
        ? "Executive Producer"
        : null;
  }
  if (/Director/i.test(category)) {
    return roles.includes("Director") ? "Director" : null;
  }
  if (/Showrunner/i.test(category)) {
    return roles.includes("Showrunner")
      ? "Showrunner"
      : roles.includes("Writer")
        ? "Writer"
        : roles.includes("Executive Producer")
          ? "Executive Producer"
          : null;
  }
  if (/Screenplay|Writing|Script/i.test(category)) {
    return roles.includes("Writer") ? "Writer" : null;
  }
  if (/Actor|Actress|Performance|Supporting/i.test(category)) {
    // Cameo credits are not eligible for Lead/Supporting acting awards.
    return roles.includes("Actor") ? "Actor" : null;
  }
  if (/Series|Television|Animated Program|Limited|Anthology|Special/i.test(category)) {
    return roles.includes("Showrunner")
      ? "Showrunner"
      : roles.includes("Executive Producer")
        ? "Executive Producer"
        : null;
  }
  if (/Audience Choice/i.test(category)) {
    return roles[0];
  }
  return null;
}

function findFounderAward(c, filmId, show, category, week) {
  return c.awards.find(
    (a) =>
      a.filmId === filmId &&
      a.show === show &&
      a.category === category &&
      a.week === week,
  );
}

function applyFounderAwardReputation(c, won, upgraded) {
  const delta = upgraded ? 2.5 : won ? 3.5 : 1;
  c.reputation = clamp(Math.round((c.reputation + delta) * 10) / 10, 5, 100);
}

export function recordFounderAward(s, { film, show, category, won, week, person }) {
  const c = initCareer(s);
  const matchedRole = founderAwardRole(film, category, person);
  if (!matchedRole) return false;

  const weekKey = week ?? s.week;
  const existing = findFounderAward(c, film.id, show, category, weekKey);
  if (existing) {
    if (won && !existing.won) {
      existing.won = true;
      applyFounderAwardReputation(c, true, true);
      checkCareerMilestones(s);
      return true;
    }
    return false;
  }

  c.awards.push({
    week: weekKey,
    year: (s.year || 2026) + Math.floor(weekKey / 52),
    filmId: film.id,
    filmTitle: film.title,
    show: show || "Academy Awards",
    category,
    role: matchedRole,
    won: Boolean(won),
  });
  applyFounderAwardReputation(c, Boolean(won), false);
  checkCareerMilestones(s);
  return true;
}

const ACTING_AWARD_CATEGORY =
  /^(Best|Worst) (Supporting )?(Actor|Actress)$/i;

function isActingAwardCategory(category) {
  return ACTING_AWARD_CATEGORY.test(String(category || "")) ||
    (/Actor|Actress/i.test(category || "") && !/Picture|Director|Screenplay|Producer/i.test(category || ""));
}

function stripBogusCameoActingAwards(c) {
  if (!Array.isArray(c.awards)) return false;
  const kept = [];
  let removed = 0;
  for (const award of c.awards) {
    if (award?.role === "Cameo" && isActingAwardCategory(award.category)) {
      const delta = award.won ? 3.5 : 1;
      c.reputation = clamp(Math.round((c.reputation - delta) * 10) / 10, 5, 100);
      removed++;
      continue;
    }
    kept.push(award);
  }
  if (!removed) return false;
  c.awards = kept;
  return true;
}

// Existing saves recorded the nomination (won: false) and then dropped the win
// because nomination and ceremony share the same week key. Restore those wins
// from completed ceremony results, and drop Cameo acting nominations that were
// credited whenever another actor on the same film was nominated.
export function reconcileFounderAwardWins(s) {
  if (!s || s._careerAwardSync) return;
  const c = s.career;
  if (!c || !Array.isArray(c.awards)) return;
  s._careerAwardSync = true;
  try {
    let changed = stripBogusCameoActingAwards(c);
    if (!Array.isArray(s.ceremonies)) {
      if (changed) checkCareerMilestones(s);
      return;
    }
    const playerFilmsById = new Map();
    for (const f of s.films || []) {
      if (f && f.company == null) playerFilmsById.set(f.id, f);
    }
    const awardIndex = new Map();
    const awardKey = (filmId, show, cat, week) =>
      String(filmId) + "|" + (show || "") + "|" + (cat || "") + "|" + (week ?? "");
    for (const a of c.awards) {
      if (!a) continue;
      const k = awardKey(a.filmId, a.show, a.category, a.week);
      if (!awardIndex.has(k)) awardIndex.set(k, a);
    }
    const curWeek = s.week || 0;
    for (const ceremony of s.ceremonies) {
      if (!ceremony || ceremony.week > curWeek) continue;
      const cats = ceremony.categories;
      if (!cats || !cats.length) continue;
      for (let ci = 0; ci < cats.length; ci++) {
        const x = cats[ci];
        const producerCat = x.cat === "Best Picture" || x.cat === "Producer of the Year";
        // Individual wins are restored only when the ceremony named the President.
        // Best Picture / Producer of the Year recover from producer credits on the film.
        if (!producerCat && x.winnerPerson !== "PLAYER") continue;
        const film = playerFilmsById.get(x.winner);
        if (!film) continue;
        const matchedRole = founderAwardRole(
          film,
          x.cat,
          producerCat ? undefined : "PLAYER",
        );
        if (!matchedRole) continue;
        const k = awardKey(film.id, ceremony.label, x.cat, ceremony.week);
        const existing = awardIndex.get(k) || findFounderAward(c, film.id, ceremony.label, x.cat, ceremony.week);
        if (existing) {
          if (!existing.won) {
            existing.won = true;
            applyFounderAwardReputation(c, true, true);
            changed = true;
          }
        } else {
          const added = {
            week: ceremony.week,
            year: (s.year || 2026) + Math.floor(ceremony.week / 52),
            filmId: film.id,
            filmTitle: film.title,
            show: ceremony.label || "Academy Awards",
            category: x.cat,
            role: matchedRole,
            won: true,
          };
          c.awards.push(added);
          awardIndex.set(k, added);
          applyFounderAwardReputation(c, true, false);
          changed = true;
        }
      }
    }
    if (changed) checkCareerMilestones(s);
  } finally {
    delete s._careerAwardSync;
  }
}

export function founderFilmography(s, filterOrOpts = "All") {
  const c = initCareer(s);
  const opts =
    typeof filterOrOpts === "string"
      ? { role: filterOrOpts, includeUnreleased: false }
      : { role: "All", includeUnreleased: false, ...(filterOrOpts || {}) };
  const roleFilter = opts.role || "All";

  const statusOf = (f) => {
    if (f.release != null && f.release <= s.week) return "Released";
    if (f.indieSale || f.stage === "Sold") return "Upcoming";
    if (["Scheduled", "Filming", "Post", "Marketing"].includes(f.stage)) return "Upcoming";
    return "In Development";
  };

  const films = (s.films || [])
    .filter((f) => {
      if (f.company != null || f.stage === "Cancelled") return false;
      if (!opts.includeUnreleased) {
        return f.release != null && f.release <= s.week;
      }
      return true;
    })
    .map((f) => {
      const roles = filmFounderRoles(f);
      const acquired = isFestivalAcquisition(f);
      const ww = (f.dom || 0) + (f.int || 0);
      const awards = c.awards.filter((a) => a.filmId === f.id);
      const legacyEarn = sum(
        c.earningsLog.filter((e) => e.filmId === f.id && !isFounderShareSaleEarning(e)),
        (e) => e.amount,
      );
      const ledgerEarn = sum(
        (c.comp?.ledger || []).filter((e) => e.projectId === "film-" + f.id),
        (e) => e.amount,
      );
      const relWeek = f.actualRelease ?? f.release ?? f.targetWeek ?? s.week;
      return {
        id: f.id,
        title: f.title,
        kind: f.series ? "Series" : "Film",
        genre: f.genre || "Drama",
        status: statusOf(f),
        stage: f.stage || "Development",
        year: (s.year || 2026) + Math.floor(Math.max(0, relWeek) / 52),
        week: relWeek,
        roles,
        totalGross: ww,
        cost: f.cost || 0,
        revenue: f.revenue || 0,
        profitable: (f.revenue || 0) > (f.cost || 0),
        quality: f.quality ?? 0,
        critics: f.critics ?? f.quality ?? null,
        audience: f.audienceScore ?? f.quality ?? null,
        wins: awards.filter((a) => a.won).length,
        nominations: awards.length,
        earnings: legacyEarn + ledgerEarn,
        filmmaker: acquired
          ? null
          : f.filmmaker || (f.indieEntry || f.attributedTo === "player" || f.premiere ? s.producer : null),
        indieEntry: acquired ? false : Boolean(f.indieEntry || f.indieFilmmaker),
        playerCredit: acquired
          ? false
          : Boolean(f.attributedTo === "player" || f.filmmaker || f.indieEntry || f.indieFilmmaker || f.premiere),
        festival: f.premiere || null,
        festivalReview: f.festivalReview ?? null,
        festivalHonors: Array.isArray(f.festivalHonors) ? f.festivalHonors : [],
        honors: f.honors || 0,
        soldTo: f.indieSale?.buyer || null,
        saleDeal: f.indieSale?.deal || null,
      };
    })
    .filter((x) => x.roles.length > 0);

  const shows = c.showCredits.map((sh) => ({
    id: sh.id,
    title: sh.title,
    kind: "Series",
    genre: sh.genre || "Drama",
    status: "Released",
    stage: "Library",
    year: sh.year,
    week: sh.week,
    roles: sh.roles,
    totalGross: sh.gross,
    cost: 0,
    revenue: sh.gross,
    profitable: sh.gross > 0,
    quality: sh.quality,
    critics: sh.quality,
    audience: sh.quality,
    wins: c.awards.filter((a) => a.filmId === sh.id && a.won).length,
    nominations: c.awards.filter((a) => a.filmId === sh.id).length,
    earnings: (sh.earnings || 0) + showLedgerEarnings(c, sh),
  }));

  let all = [...films, ...shows];
  if (roleFilter && roleFilter !== "All") {
    all = all.filter((x) => x.roles.includes(roleFilter));
  }
  if (opts.status && opts.status !== "All") {
    all = all.filter((x) => x.status === opts.status);
  }
  if (opts.kind && opts.kind !== "All") {
    all = all.filter((x) => x.kind === opts.kind);
  }
  if (opts.genre && opts.genre !== "All") {
    all = all.filter((x) => x.genre === opts.genre);
  }
  if (opts.year && opts.year !== "All") {
    all = all.filter((x) => String(x.year) === String(opts.year));
  }
  if (opts.query && String(opts.query).trim()) {
    const q = String(opts.query).trim().toLowerCase();
    all = all.filter((x) => x.title.toLowerCase().includes(q));
  }

  const sortBy = opts.sortBy || "newest";
  if (sortBy === "gross") all.sort((a, b) => b.totalGross - a.totalGross || b.week - a.week);
  else if (sortBy === "quality") all.sort((a, b) => (b.quality || 0) - (a.quality || 0) || b.week - a.week);
  else if (sortBy === "awards") all.sort((a, b) => b.wins - a.wins || b.nominations - a.nominations || b.week - a.week);
  else if (sortBy === "earnings") all.sort((a, b) => b.earnings - a.earnings || b.week - a.week);
  else all.sort((a, b) => b.week - a.week);

  return all;
}

export function computeCareerStage(stats) {
  if (stats.hallOfFame || stats.lifetimeAchievement) {
    return { label: "Cinema Legend", detail: "Honored among the all-time greats of the motion picture industry." };
  }
  if (stats.totalCredits >= 10 || stats.totalGross >= 3000000 || stats.totalWins >= 3) {
    return { label: "Industry Mogul", detail: "Proven commercial and critical force shaping the modern studio landscape." };
  }
  if (stats.totalCredits >= 6 || stats.totalGross >= 1000000 || stats.totalWins >= 1) {
    return { label: "Established Studio Leader", detail: "Recognized creative executive with major theatrical and awards impact." };
  }
  if (stats.totalCredits >= 3 || stats.totalGross >= 250000) {
    return { label: "Rising Auteur", detail: "Building momentum across multiple released productions." };
  }
  if (stats.totalCredits >= 1) {
    return { label: "Independent Filmmaker", detail: "Debut release completed; expanding slate and industry standing." };
  }
  return { label: "Emerging Founder", detail: "Newly founded studio preparing its debut production slate." };
}

// Persistent, chronological career timeline generated strictly from actual
// simulation events (zero invented/premature milestones, zero duplicates).
export function syncCareerTimeline(s) {
  const c = initCareer(s);
  const has = (id) => c.timeline.some((e) => e.id === id);
  const add = (id, week, category, title, detail) => {
    if (has(id)) return;
    const w = Math.max(0, Number(week) || 0);
    c.timeline.push({
      id,
      week: w,
      year: (s.year || 2026) + Math.floor(w / 52),
      category,
      title,
      detail,
    });
  };

  // 1. Company founding
  add("founded", 0, "Corporate", "Founded " + (s.studio || "Studio"), "Launched studio operations as President.");

  // 2. Financing & IPO milestones from actual corporate history
  for (const r of s.ownership?.rounds || []) {
    const label = fundingRoundLabel(r);
    const investor = fundingRoundInvestor(r);
    const title = /round$/i.test(label) ? "Closed " + label : "Closed " + label + " Round";
    const detail = "Raised funding with " + investor + ".";
    const existing = c.timeline.find((e) => e.id === "round_" + r.id);
    if (existing) {
      if (!existing.title || /undefined/i.test(existing.title)) existing.title = title;
      if (!existing.detail || /undefined/i.test(existing.detail)) existing.detail = detail;
    } else {
      add("round_" + r.id, r.week || s.week, "Financing", title, detail);
    }
  }
  if (s.ownership?.ipo) {
    add("ipo", s.ownership.ipo.week || s.week, "Corporate", "Initial Public Offering (" + s.ownership.ipo.ticker + ")", "Took " + (s.studio || "the studio") + " public.");
  }
  for (const ev of s.startupFinance?.history || []) {
    if (/Accelerator|Grant|Crowdfunding/i.test(ev.type || ev.label || "")) {
      add("sf_" + (ev.week || 0) + "_" + (ev.label || ev.type), ev.week || s.week, "Financing", ev.label || ev.type, "Secured early-stage studio capital.");
    }
  }

  // Festival premieres and jury prizes for player-attributed indie entries
  for (const f of s.films || []) {
    if (!f || f.company != null) continue;
    for (const honor of f.festivalHonors || []) {
      const fest = honor.festival || f.premiere || "Festival";
      add(
        "fest_" + f.id + "_" + fest,
        honor.week || s.week,
        "Festival",
        (honor.award ? "Jury prize · " : "Festival premiere · ") + f.title,
        (isFestivalAcquisition(f)
          ? s.studio || "The studio"
          : f.filmmaker || s.producer || "The filmmaker") +
          " premiered " +
          f.title +
          " at " +
          fest +
          (honor.review != null ? " · " + honor.review + "/100" : "") +
          (honor.award ? " and won a jury prize." : "."),
      );
    }
    if (f.indieSale) {
      add(
        "indie_sale_" + f.id,
        f.indieSale.week || s.week,
        "Festival",
        "Indie Auction sale · " + f.title,
        "Sold full film rights to " +
          f.indieSale.buyer +
          (f.indieSale.royaltyPct ? " with a " + f.indieSale.royaltyPct + "% royalty." : " for cash."),
      );
    }
  }

  // 3. Released filmography milestones
  const released = founderFilmography(s, "All").slice().sort((a, b) => a.week - b.week);
  if (released.length) {
    const first = released[0];
    add("first_release", first.week, "Release", "First Released Production: " + first.title, "Released as " + first.roles.join(", ") + ".");
    const firstProfit = released.find((x) => x.profitable);
    if (firstProfit) {
      add("first_profitable", firstProfit.week, "Box Office", "First Profitable Release: " + firstProfit.title, "Turned a net profit at the box office.");
    }
    const seenRoles = new Set();
    for (const x of released) {
      for (const role of x.roles) {
        if (!seenRoles.has(role)) {
          seenRoles.add(role);
          add("first_role_" + role.toLowerCase().replace(/s+/g, "_"), x.week, "Creative", "First " + role + " Credit", "Credited as " + role + " on " + x.title + ".");
        }
      }
    }
  }

  // 4. Awards milestones
  const sortedAwards = [...c.awards].sort((a, b) => (a.week || 0) - (b.week || 0));
  if (sortedAwards.length) {
    const nom = sortedAwards[0];
    add("first_nomination", nom.week, "Awards", "First Award Nomination", nom.category + " (" + nom.show + ") for " + nom.filmTitle + ".");
  }
  const firstWin = sortedAwards.find((a) => a.won);
  if (firstWin) {
    add("first_award_win", firstWin.week, "Awards", "First Major Award Win", "Won " + firstWin.category + " (" + firstWin.show + ") for " + firstWin.filmTitle + ".");
  }

  // 5. Existing career milestones (box office thresholds, Lifetime Achievement, Hall of Fame)
  for (const m of c.milestones || []) {
    if (["gross_1b", "gross_5b", "gross_10b", "dir_100m", "dir_1b", "lifetime_achievement", "hall_of_fame", "triple_threat", "polymath", "multi_role_winner"].includes(m.id)) {
      add("ms_" + m.id, m.week, m.id.includes("gross") || m.id.includes("dir_") ? "Box Office" : "Legacy", m.label, m.detail);
    }
  }

  c.timeline.sort((a, b) => a.week - b.week);
  return c.timeline;
}

// Backend participation is logged once with every credited role joined
// ("Producer, Writer, Director"). Split it evenly across those roles, giving the
// rounding remainder to the earliest roles so the parts sum to the exact total.
function attributedRoleAmount(e, role) {
  const roles = String(e?.role || "")
    .split(",")
    .map((r) => r.trim())
    .filter(Boolean);
  const idx = roles.indexOf(role);
  if (idx < 0) return 0;
  const amount = Math.round(e.amount || 0);
  if (roles.length === 1) return amount;
  const base = Math.floor(amount / roles.length);
  const rem = amount - base * roles.length;
  return base + (idx < rem ? 1 : 0);
}

// Configured TV-season creative pay lives in the compensation ledger under
// "show-<seriesId>-s<season>". Match by stored id, falling back to the season title
// ("Title (Season N)" vs the credit's "Title (SN)") for credits logged earlier.
function showLedgerEarnings(c, sh) {
  const norm = (t) => String(t || "").replace(/\(Season (\d+)\)/, "(S$1)").trim().toLowerCase();
  return sum(
    (c.comp?.ledger || []).filter((e) => {
      if (!String(e.projectId || "").startsWith("show-")) return false;
      if (sh.compProjectId) return e.projectId === sh.compProjectId;
      return norm(e.projectTitle) === norm(sh.title);
    }),
    (e) => e.amount,
  );
}

export function computeCareerStats(s) {
  const c = initCareer(s);
  const allEntries = founderFilmography(s, "All");
  const allIncludingActive = founderFilmography(s, { role: "All", includeUnreleased: true });
  const activeCommitments = allIncludingActive.filter((x) => x.status !== "Released");
  const byRole = {};

  for (const role of CREATIVE_ROLES) {
    const items = allEntries.filter((x) => x.roles.includes(role));
    const credits = items.length;
    const totalGross = sum(items, (x) => x.totalGross);
    const avgGross = credits ? Math.round(totalGross / credits) : 0;
    const avgQuality = credits
      ? Math.round(sum(items, (x) => x.quality) / credits)
      : 0;
    const legacyRoleEarn = sum(
      c.earningsLog.filter((e) => e.role === role && !isFounderShareSaleEarning(e)),
      (e) => e.amount,
    );
    const ledgerRoleEarn = sum(
      c.comp?.ledger || [],
      (e) => attributedRoleAmount(e, role),
    );
    const roleAwards = c.awards.filter((a) => a.role === role);
    byRole[role] = {
      role,
      credits,
      totalGross,
      avgGross,
      avgQuality,
      earnings: legacyRoleEarn + ledgerRoleEarn,
      nominations: roleAwards.length,
      wins: roleAwards.filter((a) => a.won).length,
    };
  }

  // Deduplicated aggregate totals: a multi-role film is ONE entry in allEntries,
  // so its WW gross is counted ONCE in totalGross (never multiplied by role count!).
  const totalCredits = allEntries.length;
  const totalGross = sum(allEntries, (x) => x.totalGross);
  const avgQuality = totalCredits
    ? Math.round(sum(allEntries, (x) => x.quality) / totalCredits)
    : 0;
  const totalWins = c.awards.filter((a) => a.won).length;
  const totalNominations = c.awards.length;
  const distinctRoles = CREATIVE_ROLES.filter((r) => byRole[r].credits > 0);

  // Strict personal vs corporate accounting separation
  // Keep cent precision so small personal lifestyle costs ($187.50/wk) stay visible.
  const personalCash = Math.round((c.personalWealth || 0) * 100000) / 100000;
  const founderPct = s.ownership ? capTable(s).founderPct : 100;
  const valuation =
    s.ownership?.publicCompany?.isPublic && s.ownership.publicCompany.marketCap > 0
      ? s.ownership.publicCompany.marketCap
      : studioValuation(s).total;
  const unrealizedEquityValue = Math.round((valuation * founderPct) / 100);
  // Estimated net worth = personal cash + owned personal assets (resale value) + studio equity
  // + owner-loan receivables − personal debt.
  const ownedPersonalAssets = ownedPersonalAssetsValue(c);
  const pc = c.personalCredit && typeof c.personalCredit === "object" ? c.personalCredit : null;
  const personalDebt = pc
    ? Math.round(((Number(pc.line?.drawn) || 0) + (Number(pc.card?.balance) || 0) + (Array.isArray(pc.loans) ? pc.loans.reduce((n, loan) => n + (Number(loan?.balance) || 0), 0) : 0)) * 100000) / 100000
    : 0;
  const ownerLoanReceivable = pc && Array.isArray(pc.ownerLoans)
    ? Math.round(pc.ownerLoans.reduce((n, loan) => n + (Number(loan?.balance) || 0), 0) * 100000) / 100000
    : 0;
  const estimatedNetWorth = Math.round((personalCash + ownedPersonalAssets + unrealizedEquityValue + ownerLoanReceivable - personalDebt) * 100000) / 100000;
  const talents = presidentTalents(s);
  const timeline = syncCareerTimeline(s);

  const birth = readFounderBirth(s);
  const out = {
    name: s.producer || "Studio Founder",
    title: "President",
    studio: s.studio || "Studio",
    startYear: s.year || 2026,
    birthMonth: birth?.birthMonth ?? null,
    birthYear: birth?.birthYear ?? null,
    age: founderAge(s),
    ageLabel: formatFounderAge(s),
    reputation: c.reputation,
    popularity: talents.popularity,
    personalWealth: personalCash,
    personalCash,
    unrealizedEquityValue,
    ownedPersonalAssetsValue: ownedPersonalAssets,
    personalDebt,
    ownerLoanReceivable,
    estimatedNetWorth,
    founderPct,
    studioValuation: valuation,
    companyCash: Math.round(s.cash || 0),
    totalCredits,
    totalGross,
    avgGross: totalCredits ? Math.round(totalGross / totalCredits) : 0,
    avgQuality,
    totalWins,
    totalNominations,
    distinctRoles,
    activeCommitments,
    byRole,
    milestones: c.milestones,
    timeline,
    lifetimeAchievement: c.lifetimeAchievement,
    hallOfFame: c.hallOfFame,
  };
  out.careerStage = computeCareerStage(out);
  return out;
}

export function checkCareerMilestones(s) {
  const c = initCareer(s);
  const stats = computeCareerStats(s);
  const has = (id) => c.milestones.some((m) => m.id === id);
  const unlock = (id, label, detail) => {
    if (has(id)) return;
    c.milestones.push({ id, label, detail, week: s.week || 0 });
    news(s, (s.producer || "President") + " milestone: " + label);
  };

  if (stats.totalCredits >= 1) unlock("first_credit", "First Released Credit", "Completed your debut release.");
  if (stats.totalCredits >= 5) unlock("five_credits", "Prolific Creator (5 Credits)", "5 released productions credited.");
  if (stats.totalCredits >= 10) unlock("ten_credits", "Veteran Auteur (10 Credits)", "10 released productions credited.");
  if (stats.totalCredits >= 25) unlock("twentyfive_credits", "Industry Titan (25 Credits)", "25 released productions credited.");
  if (stats.distinctRoles.length >= 3) {
    unlock("triple_threat", "Multi-Role Triple Threat", "Credited across 3 or more distinct creative roles.");
  }
  if (stats.distinctRoles.length >= 5) {
    unlock("polymath", "Hollywood Polymath", "Credited across 5 or more distinct creative roles.");
  }

  const dirItems = founderFilmography(s, "Director");
  if (dirItems.some((x) => x.totalGross >= 100000)) {
    unlock("dir_100m", "First $100M Film Directed", "Directed a $100M+ worldwide release.");
  }
  if (dirItems.some((x) => x.totalGross >= 1000000)) {
    unlock("dir_1b", "Billion-Dollar Director", "Directed a $1B+ worldwide blockbuster.");
  }
  if (stats.totalGross >= 1000000) {
    unlock("gross_1b", "$1B Career Box Office", "Passed $1B in cumulative personal career box office.");
  }
  if (stats.totalGross >= 5000000) {
    unlock("gross_5b", "$5B Career Box Office", "Passed $5B in cumulative personal career box office.");
  }
  if (stats.totalGross >= 10000000) {
    unlock("gross_10b", "Box Office Legend ($10B+)", "Passed $10B in cumulative personal career box office.");
  }
  if (stats.totalWins >= 1) {
    unlock("first_award", "Award Winner", "Won your first major industry award.");
  }
  if (stats.totalWins >= 5) {
    unlock("five_awards", "Decorated Laureate (5+ Wins)", "Won 5 or more major industry awards.");
  }
  const winRoles = new Set(c.awards.filter((a) => a.won).map((a) => a.role));
  if (winRoles.size >= 2) {
    unlock("multi_role_winner", "Multi-Category Winner", "Won major awards across multiple creative disciplines.");
  }

  // Lifetime Achievement Award
  if (
    !c.lifetimeAchievement &&
    stats.totalCredits >= 16 &&
    (stats.totalWins >= 3 || stats.totalGross >= 2500000 || c.reputation >= 85)
  ) {
    c.lifetimeAchievement = {
      week: s.week || 0,
      year: (s.year || 2026) + Math.floor((s.week || 0) / 52),
      citation: "Honored for enduring creative excellence and box office impact.",
    };
    unlock(
      "lifetime_achievement",
      "Lifetime Achievement Award",
      "Conferred the Academy Lifetime Achievement Award.",
    );
  }

  // Hall of Fame Induction
  if (
    !c.hallOfFame &&
    stats.totalCredits >= 20 &&
    (stats.totalGross >= 4000000 || stats.totalWins >= 5 || (c.lifetimeAchievement && c.reputation >= 88))
  ) {
    c.hallOfFame = {
      week: s.week || 0,
      year: (s.year || 2026) + Math.floor((s.week || 0) / 52),
      citation: "Inducted into the Cinema Hall of Fame.",
    };
    unlock(
      "hall_of_fame",
      "Hall of Fame Inductee",
      "Inducted into the Cinema Hall of Fame.",
    );
  }

  syncCareerTimeline(s);
  return c;
}

export function careerLeaderboard(s, role = "All", sortBy = "totalGross") {
  const stats = computeCareerStats(s);
  const roleStats = role !== "All" && stats.byRole[role] ? stats.byRole[role] : null;
  const cutoff = historicalCutoffYear(s);

  const playerRow = {
    name: (s.producer || "Studio Founder") + " (You · President)",
    isPlayer: true,
    personId: null,
    roles: role !== "All" ? [role] : stats.distinctRoles.length ? stats.distinctRoles : ["Producer"],
    credits: roleStats ? roleStats.credits : stats.totalCredits,
    totalGross: roleStats ? roleStats.totalGross : stats.totalGross,
    avgQuality: roleStats ? roleStats.avgQuality : stats.avgQuality,
    wins: roleStats ? roleStats.wins : stats.totalWins,
    nominations: roleStats ? roleStats.nominations : stats.totalNominations,
    reputation: stats.reputation,
    hallOfFame: Boolean(stats.hallOfFame),
    lifetimeAchievement: Boolean(stats.lifetimeAchievement),
  };

  const peopleByName = new Map((s.people || []).map((p) => [p.name, p]));
  const legends = [];
  const seen = new Set();
  const historical = Number.isFinite(cutoff);
  // Talent that has not debuted yet in this save is not part of the industry yet.
  const notYetDebuted = (p) => Boolean(p && p.debutWeek != null && p.debutWeek > (s.week || 0));

  const filmIndex = indexPersonCareerFilms(s);
  const personRow = (p, name = p.name) => {
    const pc = computePersonCareer(s, p, filmIndex, { includeAwardsList: false });
    if (role !== "All" && !pc.roles.includes(role)) return null;
    const rStat = role !== "All" ? pc.byRole[role] : null;
    return {
      name,
      isPlayer: false,
      personId: p.id,
      roles: pc.roles,
      credits: rStat ? rStat.credits : pc.totalCredits,
      totalGross: rStat ? rStat.totalGross : pc.totalGross,
      avgQuality: rStat ? rStat.avgQuality : pc.avgQuality,
      wins: rStat ? rStat.wins : pc.wins,
      nominations: rStat ? rStat.nominations : pc.nominations,
      reputation: p.rep ?? 70,
      hallOfFame: pc.hallOfFame,
      lifetimeAchievement: pc.lifetimeAchievement,
      estimated: pc.estimated,
    };
  };

  if (historical) {
    // Historical legends: dated records are cut off strictly before the start year,
    // so real-world releases after s.year never leak in. Legends are listed even with
    // zero credits so far, as long as they hold the filtered role.
    for (const legendName of HISTORICAL_LEGEND_NAMES) {
      const p = peopleByName.get(legendName) || null;
      if (notYetDebuted(p)) continue;
      if (p) {
        const row = personRow(p, legendName);
        if (!row) continue;
        row.reputation = p.rep ?? 88;
        seen.add(legendName);
        legends.push(row);
      } else {
        const hsAny = historicalSummaryAsOf(legendName, cutoff, "All");
        const hs = role === "All" ? hsAny : historicalSummaryAsOf(legendName, cutoff, role);
        if (role !== "All" && !hsAny.roles.includes(role) && hs.credits <= 0) continue;
        seen.add(legendName);
        legends.push({
          name: legendName,
          isPlayer: false,
          personId: null,
          roles: hsAny.roles.length ? hsAny.roles : hs.roles,
          credits: hs.credits,
          totalGross: hs.totalGross,
          avgQuality: hs.avgQuality,
          wins: hs.wins,
          nominations: hs.nominations,
          reputation: hs.reputation,
          hallOfFame: hs.hallOfFame,
          lifetimeAchievement: hs.lifetimeAchievement,
          estimated: hs.estimated,
        });
      }
    }

    // Active producers from PRODUCER_ROSTER (start-year scaled so pre-2026 starts don't leak future gross)
    if (role === "All" || role === "Producer") {
      const eraScale = cutoff >= 2025 ? 1 : Math.max(0.25, Math.min(1, (cutoff - 1995) / 30));
      for (const pr of PRODUCER_ROSTER) {
        if (seen.has(pr.name)) continue;
        if (pr.debutYear && pr.debutYear > cutoff) continue;
        const p = peopleByName.get(pr.name) || null;
        if (p) {
          if (notYetDebuted(p)) continue;
          const row = personRow(p, pr.name);
          if (row) {
            seen.add(pr.name);
            legends.push(row);
            continue;
          }
          // Roster producers can also exist as directors/writers; keep them on the Producer board.
          if (role === "Producer") {
            const pc = computePersonCareer(s, p, filmIndex, { includeAwardsList: false });
            seen.add(pr.name);
            legends.push({
              name: pr.name,
              isPlayer: false,
              personId: p.id,
              roles: [...new Set([...(pc.roles || []), "Producer"])],
              credits: pc.totalCredits,
              totalGross: pc.totalGross,
              avgQuality: pc.avgQuality,
              wins: pc.wins,
              nominations: pc.nominations,
              reputation: p.rep ?? pr.rep ?? 80,
              hallOfFame: pc.hallOfFame,
              lifetimeAchievement: pc.lifetimeAchievement,
              estimated: pc.estimated,
            });
          }
          continue;
        }
        const scaledGross = Math.round((pr.historicalGross || 0) * eraScale);
        seen.add(pr.name);
        legends.push({
          name: pr.name,
          isPlayer: false,
          personId: null,
          roles: ["Producer"],
          credits: scaledGross > 0 ? Math.max(1, Math.round((pr.historicalFilms || 10) * eraScale)) : 0,
          totalGross: scaledGross,
          avgQuality: scaledGross > 0 ? Math.round((pr.skill || 78) * 0.92) : 0,
          wins: Math.round((pr.historicalWins || 0) * eraScale),
          nominations: Math.round((pr.historicalNods || 0) * eraScale),
          reputation: pr.rep || 80,
          hallOfFame: scaledGross >= 5000000 || (pr.historicalWins || 0) >= 2,
          lifetimeAchievement: scaledGross >= 4000000,
          estimated: cutoff < 2025,
        });
      }
    }
  }

  // Full talent database: every person in s.people matching the role filter,
  // including those with zero credits or gross so far.
  for (const p of s.people || []) {
    if (!p || seen.has(p.name) || notYetDebuted(p)) continue;
    const row = personRow(p);
    seen.add(p.name);
    if (!row) continue;
    legends.push(row);
  }

  const rows = [playerRow, ...legends];
  const key = ["totalGross", "wins", "credits", "avgQuality", "reputation"].includes(sortBy)
    ? sortBy
    : "totalGross";
  rows.sort(
    (a, b) =>
      (b[key] || 0) - (a[key] || 0) ||
      (b.totalGross || 0) - (a.totalGross || 0) ||
      (b.credits || 0) - (a.credits || 0) ||
      (b.reputation || 0) - (a.reputation || 0) ||
      String(a.name).localeCompare(String(b.name)),
  );
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}

export function careerAction(s, f, a, d) {
  switch (a) {
    case "setFounderBirth": {
      initCareer(s);
      setFounderBirth(s, d);
      news(
        s,
        (s.producer || "President") +
          " recorded a birth date of " +
          formatFounderBirth(s),
      );
      return true;
    }
    case "setFounderRoles": {
      const rawId = d.filmId ?? d.id;
      const target =
        f ||
        (rawId !== "" && rawId != null
          ? s.films.find((x) => x.id === +rawId)
          : null);
      check(target, "Select a production");
      const roles = CREATIVE_ROLES.filter((_, i) => d["role_" + i] || d[CREATIVE_ROLES[i]]);
      setFounderRoles(s, target, roles);
      news(
        s,
        (s.producer || "President") +
          " updated creative credits on " +
          target.title +
          ": " +
          (roles.length ? roles.join(", ") : "None"),
      );
      return true;
    }
    case "logShowCredit": {
      const roles = CREATIVE_ROLES.filter((_, i) => d["role_" + i]);
      recordShowCredit(s, {
        title: d.title || "Untitled Series",
        roles: roles.length ? roles : ["Showrunner"],
        gross: Number(d.gross) || 0,
        quality: Number(d.quality) || 78,
        earnings: Number(d.earnings) || 350,
      });
      return true;
    }
    default:
      return false;
  }
}
