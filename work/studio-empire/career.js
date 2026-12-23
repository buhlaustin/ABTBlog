import { check, clamp, date, news, sum } from "./world.js";
import { PRODUCER_ROSTER } from "./production.js";

export const CREATIVE_ROLES = [
  "Producer",
  "Executive Producer",
  "Writer",
  "Director",
  "Actor",
  "Cameo",
  "Showrunner",
];

// Curated industry legends across roles so All-Time Career Leaderboards
// provide meaningful cross-role comparisons from Day 1.
const CAREER_LEGENDS = [
  { name: "Steven Spielberg", roles: ["Director", "Producer", "Executive Producer"], credits: 36, totalGross: 10700000, avgQuality: 83, wins: 3, nominations: 9, reputation: 98, hallOfFame: true, lifetimeAchievement: true },
  { name: "Christopher Nolan", roles: ["Director", "Writer", "Producer"], credits: 12, totalGross: 6150000, avgQuality: 86, wins: 2, nominations: 8, reputation: 97, hallOfFame: true, lifetimeAchievement: true },
  { name: "James Cameron", roles: ["Director", "Writer", "Producer"], credits: 9, totalGross: 8700000, avgQuality: 82, wins: 3, nominations: 6, reputation: 96, hallOfFame: true, lifetimeAchievement: true },
  { name: "Kevin Feige", roles: ["Producer", "Executive Producer"], credits: 34, totalGross: 30500000, avgQuality: 76, wins: 0, nominations: 2, reputation: 96, hallOfFame: true, lifetimeAchievement: true },
  { name: "Kathleen Kennedy", roles: ["Producer", "Executive Producer"], credits: 42, totalGross: 14200000, avgQuality: 78, wins: 0, nominations: 8, reputation: 92, hallOfFame: true, lifetimeAchievement: true },
  { name: "Quentin Tarantino", roles: ["Director", "Writer", "Cameo"], credits: 10, totalGross: 1920000, avgQuality: 85, wins: 2, nominations: 8, reputation: 94, hallOfFame: true, lifetimeAchievement: true },
  { name: "Stan Lee", roles: ["Executive Producer", "Cameo"], credits: 38, totalGross: 26800000, avgQuality: 75, wins: 0, nominations: 0, reputation: 95, hallOfFame: true, lifetimeAchievement: true },
  { name: "Alfred Hitchcock", roles: ["Director", "Producer", "Cameo"], credits: 53, totalGross: 1450000, avgQuality: 84, wins: 1, nominations: 5, reputation: 97, hallOfFame: true, lifetimeAchievement: true },
  { name: "Tom Cruise", roles: ["Actor", "Producer"], credits: 44, totalGross: 12500000, avgQuality: 77, wins: 0, nominations: 4, reputation: 95, hallOfFame: true, lifetimeAchievement: true },
  { name: "Scarlett Johansson", roles: ["Actor", "Executive Producer"], credits: 38, totalGross: 14800000, avgQuality: 75, wins: 0, nominations: 2, reputation: 93, hallOfFame: true, lifetimeAchievement: false },
  { name: "Meryl Streep", roles: ["Actor"], credits: 50, totalGross: 4200000, avgQuality: 81, wins: 3, nominations: 21, reputation: 98, hallOfFame: true, lifetimeAchievement: true },
  { name: "Aaron Sorkin", roles: ["Writer", "Showrunner", "Director"], credits: 14, totalGross: 1350000, avgQuality: 83, wins: 1, nominations: 4, reputation: 91, hallOfFame: false, lifetimeAchievement: false },
  { name: "Vince Gilligan", roles: ["Showrunner", "Writer", "Executive Producer"], credits: 8, totalGross: 820000, avgQuality: 90, wins: 4, nominations: 12, reputation: 94, hallOfFame: true, lifetimeAchievement: false },
  { name: "Shonda Rhimes", roles: ["Showrunner", "Writer", "Executive Producer"], credits: 12, totalGross: 1100000, avgQuality: 80, wins: 2, nominations: 8, reputation: 92, hallOfFame: true, lifetimeAchievement: false },
  { name: "Greta Gerwig", roles: ["Director", "Writer", "Actor"], credits: 11, totalGross: 1950000, avgQuality: 82, wins: 0, nominations: 4, reputation: 91, hallOfFame: false, lifetimeAchievement: false },
  { name: "Jordan Peele", roles: ["Director", "Writer", "Producer", "Actor"], credits: 8, totalGross: 1120000, avgQuality: 81, wins: 1, nominations: 4, reputation: 90, hallOfFame: false, lifetimeAchievement: false },
];

export function initCareer(s) {
  if (!s.career) {
    s.career = {
      title: "President",
      reputation: 52,
      personalWealth: 0,
      earningsLog: [],
      awards: [],
      milestones: [],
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
  if (!Array.isArray(c.awards)) c.awards = [];
  if (!Array.isArray(c.milestones)) c.milestones = [];
  if (!Array.isArray(c.showCredits)) c.showCredits = [];
  if (c.lifetimeAchievement === undefined) c.lifetimeAchievement = null;
  if (c.hallOfFame === undefined) c.hallOfFame = null;
  if (!c.creditedFilms || typeof c.creditedFilms !== "object") c.creditedFilms = {};
  return c;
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
    !["Library", "Cancelled"].includes(f.stage),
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
    earnings: Math.max(0, Math.round(showData.earnings || 0)),
  };
  c.showCredits.push(entry);
  if (entry.earnings > 0) {
    recordPersonalEarning(s, {
      amount: entry.earnings,
      role: roles[0],
      source: entry.title + " (" + roles.join(", ") + ")",
      filmId: entry.id,
    });
  }
  updatePersonalReputation(s, entry.quality, entry.gross, roles.length);
  checkCareerMilestones(s);
  return entry;
}

export function recordPersonalEarning(s, { amount, role = "Producer", source = "Compensation", filmId = null }) {
  const c = initCareer(s);
  const amt = Math.round(amount || 0);
  if (amt <= 0) return c.personalWealth;
  c.personalWealth += amt;
  c.earningsLog.push({
    week: s.week || 0,
    role: CREATIVE_ROLES.includes(role) ? role : "Producer",
    amount: amt,
    source,
    filmId,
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
  const netProfit = Math.max(0, (f.revenue || 0) - (f.cost || 0));
  const roleRates = {
    Producer: { base: 250, profitPct: 0.025 },
    "Executive Producer": { base: 180, profitPct: 0.015 },
    Director: { base: 300, profitPct: 0.02 },
    Writer: { base: 160, profitPct: 0.01 },
    Actor: { base: 220, profitPct: 0.015 },
    Cameo: { base: 35, profitPct: 0.002 },
    Showrunner: { base: 240, profitPct: 0.02 },
  };
  for (const role of roles) {
    const rate = roleRates[role] || roleRates.Producer;
    const earned = Math.round(rate.base + netProfit * rate.profitPct);
    recordPersonalEarning(s, {
      amount: earned,
      role,
      source: f.title + " · " + role,
      filmId: f.id,
    });
  }
  updatePersonalReputation(s, f.quality ?? 65, wwGross, roles.length);
  checkCareerMilestones(s);
}

export function recordFounderAward(s, { film, show, category, won, week }) {
  const c = initCareer(s);
  const roles = film ? filmFounderRoles(film) : [];
  if (!roles.length) return false;

  // Map award category to matching founder creative role(s)
  let matchedRole = null;
  if (/Best Picture|Producer of the Year/i.test(category)) {
    matchedRole = roles.includes("Producer")
      ? "Producer"
      : roles.includes("Executive Producer")
        ? "Executive Producer"
        : null;
  } else if (/Director/i.test(category)) {
    matchedRole = roles.includes("Director") ? "Director" : null;
  } else if (/Showrunner/i.test(category)) {
    matchedRole = roles.includes("Showrunner")
      ? "Showrunner"
      : roles.includes("Writer")
        ? "Writer"
        : roles.includes("Executive Producer")
          ? "Executive Producer"
          : null;
  } else if (/Screenplay|Writing|Script/i.test(category)) {
    matchedRole = roles.includes("Writer") ? "Writer" : null;
  } else if (/Actor|Actress|Performance|Supporting/i.test(category)) {
    matchedRole = roles.includes("Actor")
      ? "Actor"
      : roles.includes("Cameo")
        ? "Cameo"
        : null;
  } else if (/Series|Television|Animated Program|Limited|Anthology|Special/i.test(category)) {
    matchedRole = roles.includes("Showrunner")
      ? "Showrunner"
      : roles.includes("Executive Producer")
        ? "Executive Producer"
        : null;
  } else if (/Audience Choice/i.test(category)) {
    matchedRole = roles[0];
  }
  if (!matchedRole) return false;

  // Avoid duplicate identical records for the same film/show/category/week
  const dup = c.awards.some(
    (a) =>
      a.filmId === film.id &&
      a.show === show &&
      a.category === category &&
      a.week === (week ?? s.week),
  );
  if (dup) return false;

  c.awards.push({
    week: week ?? s.week,
    year: (s.year || 2026) + Math.floor((week ?? s.week) / 52),
    filmId: film.id,
    filmTitle: film.title,
    show: show || "Academy Awards",
    category,
    role: matchedRole,
    won: Boolean(won),
  });
  if (won) {
    c.reputation = clamp(Math.round((c.reputation + 3.5) * 10) / 10, 5, 100);
  } else {
    c.reputation = clamp(Math.round((c.reputation + 1) * 10) / 10, 5, 100);
  }
  checkCareerMilestones(s);
  return true;
}

export function founderFilmography(s, roleFilter = "All") {
  const c = initCareer(s);
  const released = (s.films || [])
    .filter((f) => f.company == null && f.release != null && f.release <= s.week && f.stage !== "Cancelled")
    .map((f) => {
      const roles = filmFounderRoles(f);
      const ww = (f.dom || 0) + (f.int || 0);
      const awards = c.awards.filter((a) => a.filmId === f.id);
      const earnings = sum(
        c.earningsLog.filter((e) => e.filmId === f.id),
        (e) => e.amount,
      );
      return {
        id: f.id,
        title: f.title,
        kind: "Film",
        year: (s.year || 2026) + Math.floor((f.actualRelease ?? f.release) / 52),
        week: f.actualRelease ?? f.release,
        roles,
        totalGross: ww,
        quality: f.quality ?? 0,
        wins: awards.filter((a) => a.won).length,
        nominations: awards.length,
        earnings,
      };
    })
    .filter((x) => x.roles.length > 0);

  const shows = c.showCredits.map((sh) => ({
    id: sh.id,
    title: sh.title,
    kind: "Series",
    year: sh.year,
    week: sh.week,
    roles: sh.roles,
    totalGross: sh.gross,
    quality: sh.quality,
    wins: c.awards.filter((a) => a.filmId === sh.id && a.won).length,
    nominations: c.awards.filter((a) => a.filmId === sh.id).length,
    earnings: sh.earnings,
  }));

  const all = [...released, ...shows].sort((a, b) => b.week - a.week);
  if (!roleFilter || roleFilter === "All") return all;
  return all.filter((x) => x.roles.includes(roleFilter));
}

export function computeCareerStats(s) {
  const c = initCareer(s);
  const allEntries = founderFilmography(s, "All");
  const byRole = {};

  for (const role of CREATIVE_ROLES) {
    const items = allEntries.filter((x) => x.roles.includes(role));
    const credits = items.length;
    const totalGross = sum(items, (x) => x.totalGross);
    const avgGross = credits ? Math.round(totalGross / credits) : 0;
    const avgQuality = credits
      ? Math.round(sum(items, (x) => x.quality) / credits)
      : 0;
    const earnings = sum(
      c.earningsLog.filter((e) => e.role === role),
      (e) => e.amount,
    );
    const roleAwards = c.awards.filter((a) => a.role === role);
    byRole[role] = {
      role,
      credits,
      totalGross,
      avgGross,
      avgQuality,
      earnings,
      nominations: roleAwards.length,
      wins: roleAwards.filter((a) => a.won).length,
    };
  }

  const totalCredits = allEntries.length;
  const totalGross = sum(allEntries, (x) => x.totalGross);
  const avgQuality = totalCredits
    ? Math.round(sum(allEntries, (x) => x.quality) / totalCredits)
    : 0;
  const totalWins = c.awards.filter((a) => a.won).length;
  const totalNominations = c.awards.length;
  const distinctRoles = CREATIVE_ROLES.filter((r) => byRole[r].credits > 0);

  return {
    name: s.producer || "Studio Founder",
    title: "President",
    reputation: c.reputation,
    personalWealth: c.personalWealth,
    totalCredits,
    totalGross,
    avgGross: totalCredits ? Math.round(totalGross / totalCredits) : 0,
    avgQuality,
    totalWins,
    totalNominations,
    distinctRoles,
    byRole,
    milestones: c.milestones,
    lifetimeAchievement: c.lifetimeAchievement,
    hallOfFame: c.hallOfFame,
  };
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
    stats.totalCredits >= 8 &&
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
    stats.totalCredits >= 10 &&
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

  return c;
}

export function careerLeaderboard(s, role = "All", sortBy = "totalGross") {
  const stats = computeCareerStats(s);
  const roleStats = role !== "All" && stats.byRole[role] ? stats.byRole[role] : null;

  const playerRow = {
    name: (s.producer || "Studio Founder") + " (You · President)",
    isPlayer: true,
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

  const legends = CAREER_LEGENDS.filter(
    (l) => role === "All" || l.roles.includes(role),
  ).map((l) => ({ ...l, isPlayer: false }));

  // Include notable producers from PRODUCER_ROSTER when viewing Producer or All
  const seen = new Set(legends.map((l) => l.name));
  if (role === "All" || role === "Producer") {
    for (const p of PRODUCER_ROSTER) {
      if (seen.has(p.name)) continue;
      if ((p.historicalGross || 0) < 1200000) continue;
      legends.push({
        name: p.name,
        isPlayer: false,
        roles: ["Producer"],
        credits: p.historicalFilms || 10,
        totalGross: p.historicalGross || 0,
        avgQuality: Math.round((p.skill || 78) * 0.92),
        wins: p.historicalWins || 0,
        nominations: p.historicalNods || 0,
        reputation: p.rep || 80,
        hallOfFame: (p.historicalGross || 0) >= 5000000 || (p.historicalWins || 0) >= 2,
        lifetimeAchievement: (p.historicalGross || 0) >= 4000000,
      });
    }
  }

  const rows = [playerRow, ...legends];
  const key = ["totalGross", "wins", "credits", "avgQuality", "reputation"].includes(sortBy)
    ? sortBy
    : "totalGross";
  rows.sort((a, b) => (b[key] || 0) - (a[key] || 0) || b.totalGross - a.totalGross);
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}

export function careerAction(s, f, a, d) {
  switch (a) {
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
