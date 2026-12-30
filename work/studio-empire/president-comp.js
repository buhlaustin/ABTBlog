import { check, news, sum } from "./world.js";
import { money } from "./currency.js";
import { initCareer, filmFounderRoles } from "./career.js";
import { initExecSuite } from "./executives-p4c.js";
import { studioValuation } from "./production.js";
import { initOwnership, capTable } from "./ownership.js";

// President compensation: executive salary (weekly OpEx) and creative pay
// (per-credit fees + backend participation) are configured separately, charged
// to the studio exactly once each, and roll up into one personal ledger.
export const CREATIVE_FEE_ROLES = ["Writer", "Director", "Actor", "Cameo", "Producer", "Executive Producer", "Showrunner"];

export const COMP_BUCKETS = [
  ["execSalary", "Executive salary"],
  ["execBonus", "Executive performance bonuses"],
  ["writing", "Writing compensation"],
  ["directing", "Directing compensation"],
  ["acting", "Acting compensation"],
  ["producing", "Producing compensation"],
  ["showrunning", "Showrunning compensation"],
  ["backend", "Creative backend participation"],
];

const ROLE_BUCKET = {
  Writer: "writing",
  Director: "directing",
  Actor: "acting",
  Cameo: "acting",
  Producer: "producing",
  "Executive Producer": "producing",
  Showrunner: "showrunning",
};

export const yearOf = (s, week = s.week || 0) => (s.year || 2026) + Math.floor(Math.max(0, week) / 52);

export function initPresidentComp(s) {
  const c = initCareer(s);
  if (!c.comp || typeof c.comp !== "object") c.comp = {};
  const k = c.comp;
  if (!k.creativeFees || typeof k.creativeFees !== "object") k.creativeFees = {};
  for (const r of CREATIVE_FEE_ROLES) if (typeof k.creativeFees[r] !== "number") k.creativeFees[r] = 0;
  if (typeof k.backendPct !== "number") k.backendPct = 0;
  if (typeof k.execBonusAnnual !== "number") k.execBonusAnnual = 0;
  if (!Array.isArray(k.ledger)) k.ledger = [];
  return k;
}

function numIn(v, lo, hi, label) {
  const n = Number(v);
  check(Number.isFinite(n) && n >= lo && n <= hi, label + " must be between " + money(lo) + " and " + money(hi));
  return Math.round(n * 100) / 100;
}

export function presidentSalary(s) {
  const pres = initExecSuite(s).seats.President;
  return { annual: pres?.baseSalary || 0, deferred: Boolean(pres?.deferredComp) };
}

// Configure executive salary (separate from creative pay).
export function setPresidentSalary(s, d = {}) {
  const ex = initExecSuite(s);
  const pres = ex.seats.President;
  const cap = s.mode === "Sandbox" ? 1000000 : 50000;
  if (d.baseSalary != null && d.baseSalary !== "") {
    pres.baseSalary = numIn(d.baseSalary, 0, cap, "Annual salary");
    if (pres.baseSalary > 0) pres.deferredComp = false;
  }
  if (d.deferredComp != null && d.deferredComp !== "") {
    pres.deferredComp = d.deferredComp === true || d.deferredComp === "1" || d.deferredComp === "true" || d.deferredComp === "on";
  }
  if (s.corporate?.execComp) s.corporate.execComp.ceoSalary = pres.baseSalary;
  const k = initPresidentComp(s);
  if (d.execBonusAnnual != null && d.execBonusAnnual !== "") {
    k.execBonusAnnual = numIn(d.execBonusAnnual, 0, cap, "Annual executive bonus");
  }
  news(s, (s.producer || "The President") + "'s executive compensation set to " + money(pres.baseSalary) + "/yr" + (pres.deferredComp ? " (deferred)" : ""));
  return pres;
}

// Configure creative compensation (separate from executive salary).
export function setPresidentCreativePay(s, d = {}) {
  const k = initPresidentComp(s);
  const cap = s.mode === "Sandbox" ? 1000000 : 100000;
  for (const r of CREATIVE_FEE_ROLES) {
    const key = "fee" + r.replace(/\s+/g, "");
    const v = d[key] ?? d[r];
    if (v != null && v !== "") k.creativeFees[r] = numIn(v, 0, cap, r + " fee");
  }
  if (d.backendPct != null && d.backendPct !== "") k.backendPct = numIn(d.backendPct, 0, 25, "Backend participation");
  news(s, (s.producer || "The President") + "'s creative compensation terms updated");
  return k;
}

function record(s, entry) {
  const k = initPresidentComp(s);
  const amount = Math.round(entry.amount || 0);
  if (amount <= 0) return null;
  const row = {
    week: s.week || 0,
    year: yearOf(s),
    bucket: entry.bucket,
    role: entry.role || null,
    source: entry.source || "",
    amount,
    projectId: entry.projectId ?? null,
    projectTitle: entry.projectTitle ?? null,
    projectKind: entry.projectKind ?? null,
  };
  k.ledger.push(row);
  if (k.ledger.length > 2000) k.ledger.splice(0, k.ledger.length - 2000);
  if (row.bucket !== "dividend") {
    const c = initCareer(s);
    c.personalWealth += amount;
  }
  return row;
}

function chargeStudio(s, f, type, amount) {
  if (amount <= 0) return;
  s.cash -= amount;
  s.ledger.push([s.week || 0, type, -amount, f?.id || 0]);
  if (f) f.cost = (f.cost || 0) + amount;
}

// Called once per advanced week from the OpEx tick, after executive salaries are charged.
export function recordPresidentSalaryWeek(s, execPartCharged) {
  const pres = s.execSuite?.seats?.President;
  if (!pres || pres.deferredComp || !((pres.baseSalary || 0) > 0)) return 0;
  if (!(execPartCharged > 0)) return 0;
  const weekly = Math.max(1, Math.round(pres.baseSalary / 52));
  record(s, { bucket: "execSalary", role: "President", source: "Weekly executive salary", amount: weekly });
  return weekly;
}

// Called once per year from the executive lifecycle tick.
export function payPresidentExecBonus(s) {
  const k = initPresidentComp(s);
  const bonus = Math.round(k.execBonusAnnual || 0);
  if (bonus <= 0) return 0;
  const yr = yearOf(s);
  if (k.lastExecBonusYear === yr) return 0;
  k.lastExecBonusYear = yr;
  chargeStudio(s, null, "Executive · President Performance Bonus", bonus);
  record(s, { bucket: "execBonus", role: "President", source: "Annual executive performance bonus", amount: bonus });
  news(s, (s.producer || "The President") + " received a " + money(bonus) + " executive performance bonus");
  return bonus;
}

function coProducerCount(f) {
  const staff = Array.isArray(f?.staffProducers) ? f.staffProducers.length : 0;
  return (f?.producer != null ? 1 : 0) + staff;
}

function payCreative(s, f, roles, { projectId, projectTitle, projectKind, profit }) {
  const k = initPresidentComp(s);
  let fees = 0;
  for (const role of roles) {
    let fee = Math.round(k.creativeFees[role] || 0);
    if (fee <= 0) continue;
    let source = projectTitle + " · " + role + " fee";
    if ((role === "Producer" || role === "Executive Producer") && f) {
      const others = coProducerCount(f);
      if (others > 0) {
        const split = 1 + others;
        fee = Math.max(1, Math.round(fee / split));
        source = projectTitle + " · " + role + " fee (1/" + split + " split)";
      }
    }
    chargeStudio(s, f, "President creative fee · " + role + " · " + projectTitle, fee);
    record(s, { bucket: ROLE_BUCKET[role] || "producing", role, source, amount: fee, projectId, projectTitle, projectKind });
    fees += fee;
  }
  let backend = 0;
  if ((k.backendPct || 0) > 0 && roles.length && profit > 0) {
    backend = Math.round((profit * k.backendPct) / 100);
    if (backend > 0) {
      chargeStudio(s, f, "President backend participation · " + projectTitle, backend);
      record(s, { bucket: "backend", role: roles.join(", "), source: projectTitle + " · " + k.backendPct + "% backend", amount: backend, projectId, projectTitle, projectKind });
    }
  }
  return { fees, backend };
}

// Film settles into the library: pay the President's credited roles once.
export function settlePresidentFilmComp(s, f) {
  if (!f || f.company != null || f.presidentCompSettled) return null;
  const roles = filmFounderRoles(f).filter((r) => CREATIVE_FEE_ROLES.includes(r));
  f.presidentCompSettled = true;
  if (!roles.length) return null;
  const profit = Math.max(0, (f.revenue || 0) - (f.cost || 0));
  return payCreative(s, f.series ? null : f, roles, { projectId: "film-" + f.id, projectTitle: f.title, projectKind: f.series ? "TV" : "Film", profit });
}

// A theatrical re-release closes: pay only incremental backend on that
// re-release's own net profit. Fixed creative fees are never re-paid and no
// career credits are added. Recorded on the re-release so it never double-pays.
export function settlePresidentReReleaseBackend(s, f, rr) {
  if (!f || !rr || f.company != null) return 0;
  if (typeof rr.presidentBackend === "number") return rr.presidentBackend;
  rr.presidentBackend = 0;
  const k = initPresidentComp(s);
  const roles = filmFounderRoles(f).filter((r) => CREATIVE_FEE_ROLES.includes(r));
  const pct = k.backendPct || 0;
  if (!roles.length || !(pct > 0)) return 0;
  const rrNet = (rr.rental || 0) - (rr.masteringCost || 0) - (rr.marketing || 0);
  if (!(rrNet > 0)) return 0;
  const backend = Math.round((rrNet * pct) / 100);
  if (backend <= 0) return 0;
  const projectTitle = f.title;
  chargeStudio(s, f, "President backend (re-release) · " + projectTitle, backend);
  record(s, {
    bucket: "backend",
    role: roles.join(", "),
    source: projectTitle + " · " + (rr.editionLabel || "Re-release") + " re-release · " + pct + "% backend",
    amount: backend,
    projectId: "film-" + f.id,
    projectTitle,
    projectKind: f.series ? "TV" : "Film",
  });
  rr.presidentBackend = backend;
  return backend;
}

// TV season completes: pay the President's credited roles on that season once.
export function settlePresidentShowComp(s, show, season) {
  if (!season || season.presidentCompSettled) return null;
  season.presidentCompSettled = true;
  const roles = (season.founderRoles || []).filter((r) => CREATIVE_FEE_ROLES.includes(r));
  if (!roles.length) return null;
  const title = show.title + " (Season " + season.seasonNumber + ")";
  const profit = Math.max(0, (season.revenue || 0) - (season.cost || 0));
  return payCreative(s, null, roles, { projectId: "show-" + show.id + "-s" + season.seasonNumber, projectTitle: title, projectKind: "TV", profit });
}

export function recordFounderDividend(s, amount, founderPct) {
  return record(s, { bucket: "dividend", role: "Shareholder", source: "Shareholder dividend (" + founderPct + "% ownership)", amount });
}

export const SHARE_SALE_BUCKET = "shareSale";
const COMP_BUCKET_IDS = new Set([...COMP_BUCKETS.map(([b]) => b), "dividend", SHARE_SALE_BUCKET]);

function isShareSaleSource(src) {
  return String(src || "") === "Founder secondary share sale";
}

function filmIdFromProject(projectId, filmId) {
  if (filmId != null && filmId !== "") return filmId;
  const id = String(projectId || "");
  if (id.startsWith("film-")) return id.slice(5);
  return null;
}

function filmTitleFor(s, filmId, projectId) {
  const id = filmIdFromProject(projectId, filmId);
  if (id == null || id === "") return null;
  const film = (s.films || []).find((f) => f && (f.id === id || String(f.id) === String(id)));
  return film?.title || null;
}

function indieAuctionKind(src) {
  const text = String(src || "");
  if (/Indie Auction royalty/i.test(text)) return "royalty";
  if (/Indie Auction sale/i.test(text)) return "sale";
  return null;
}

function indieAuctionStudio(src) {
  const text = String(src || "");
  const labeled = text.match(/Indie Auction (?:sale|royalty)\s*\(([^)]+)\)/i);
  if (labeled) return labeled[1].trim();
  const dotted = text.match(/Indie Auction (?:sale|royalty)\s*·\s*(.+)$/i);
  if (dotted) return dotted[1].trim();
  return null;
}

function indieAuctionTitleFromSource(src) {
  const text = String(src || "");
  const titled = text.match(/^(.+?)\s*·\s*Indie Auction (?:sale|royalty)/i);
  if (!titled) return null;
  const title = titled[1].trim();
  if (!title || /^Indie Auction /i.test(title)) return null;
  return title;
}

function indieAuctionCompLabel(kind, studio) {
  return "Indie Auction " + kind + (studio ? " (" + studio + ")" : "");
}

function presentCompRow(s, row) {
  const src = String(row.source || "");
  if (isShareSaleSource(src) || row.bucket === SHARE_SALE_BUCKET) {
    return { ...row, bucket: SHARE_SALE_BUCKET, role: row.role || "Shareholder", projectTitle: null, projectId: null };
  }
  const kind = indieAuctionKind(src);
  const resolvedTitle =
    row.projectTitle ||
    filmTitleFor(s, row.filmId, row.projectId) ||
    indieAuctionTitleFromSource(src) ||
    null;
  if (!kind) {
    if (resolvedTitle && !row.projectTitle) return { ...row, projectTitle: resolvedTitle };
    return row;
  }
  const studio = indieAuctionStudio(src);
  return {
    ...row,
    bucket: kind === "royalty" ? "backend" : row.bucket,
    projectTitle: resolvedTitle,
    source: indieAuctionCompLabel(kind, studio),
  };
}

// Legacy personal earnings (before this ledger existed) mapped into buckets.
function legacyRows(s) {
  const c = initCareer(s);
  const rows = [];
  for (const e of c.earningsLog || []) {
    const src = String(e.source || "");
    const kind = indieAuctionKind(src);
    let bucket;
    if (e.bucket && COMP_BUCKET_IDS.has(e.bucket)) bucket = e.bucket;
    else if (kind === "royalty") bucket = "backend";
    else if (/^Studio Dividend/i.test(src)) bucket = "dividend";
    else if (isShareSaleSource(src)) bucket = SHARE_SALE_BUCKET;
    else if (/President Annual Salary/i.test(src)) bucket = "execSalary";
    else bucket = ROLE_BUCKET[e.role] || "producing";
    if (kind === "royalty") bucket = "backend";
    if (isShareSaleSource(src)) bucket = SHARE_SALE_BUCKET;
    const projectId = e.filmId != null ? (String(e.filmId).startsWith("show-") ? String(e.filmId) : "film-" + e.filmId) : null;
    const fallbackTitle = bucket === "dividend" || bucket === "execSalary" || bucket === SHARE_SALE_BUCKET ? null : src.split(" · ")[0].replace(/ \(.+\)$/, "");
    rows.push({
      week: e.week || 0,
      year: yearOf(s, e.week || 0),
      bucket,
      role: e.role || null,
      source: src,
      amount: Math.round(e.amount || 0),
      filmId: e.filmId ?? null,
      projectId,
      projectTitle:
        e.projectTitle ||
        filmTitleFor(s, e.filmId, projectId) ||
        (kind ? indieAuctionTitleFromSource(src) : null) ||
        (kind || bucket === "dividend" || bucket === "execSalary" || bucket === SHARE_SALE_BUCKET ? null : fallbackTitle),
      projectKind: String(e.filmId || "").startsWith("show-") ? "TV" : "Film",
      legacy: true,
    });
  }
  return rows;
}

function emptyBuckets() {
  const o = {};
  for (const [b] of COMP_BUCKETS) o[b] = 0;
  o.dividend = 0;
  o.shareSale = 0;
  return o;
}

function totalsOf(rows) {
  const t = emptyBuckets();
  for (const r of rows) t[r.bucket] = (t[r.bucket] || 0) + r.amount;
  t.totalCompensation = COMP_BUCKETS.reduce((n, [b]) => n + t[b], 0);
  t.totalCashReceived = t.totalCompensation + t.dividend + t.shareSale;
  return t;
}

export function compensationSummary(s) {
  const k = initPresidentComp(s);
  const rows = [...legacyRows(s), ...k.ledger].map((r) => presentCompRow(s, r)).sort((a, b) => a.week - b.week);
  const currentYear = yearOf(s);
  const years = [...new Set(rows.map((r) => r.year))].sort((a, b) => b - a);
  if (!years.includes(currentYear)) years.unshift(currentYear);
  const byYear = years.map((y) => ({ year: y, ...totalsOf(rows.filter((r) => r.year === y)) }));
  const lifetime = totalsOf(rows);
  const annual = byYear.find((y) => y.year === currentYear);

  // Expandable credited projects
  const projects = new Map();
  for (const r of rows) {
    if (!r.projectId || r.bucket === "dividend" || r.bucket === "execSalary" || r.bucket === "execBonus" || r.bucket === SHARE_SALE_BUCKET) continue;
    if (!projects.has(r.projectId)) projects.set(r.projectId, { id: r.projectId, title: r.projectTitle || r.source, kind: r.projectKind || "Film", year: r.year, roles: [], upfront: 0, backend: 0, items: [] });
    const p = projects.get(r.projectId);
    if (r.role) for (const role of String(r.role).split(", ")) if (role && !projects.get(r.projectId).roles.includes(role)) p.roles.push(role);
    if (r.bucket === "backend") p.backend += r.amount;
    else p.upfront += r.amount;
    p.items.push(r);
    p.year = Math.max(p.year, r.year);
  }
  const credits = [...projects.values()].map((p) => ({ ...p, total: p.upfront + p.backend })).sort((a, b) => b.year - a.year);

  const own = initOwnership(s);
  const founderPct = capTable(s).founderPct;
  const valuation = studioValuation(s).total;
  const equityValue = Math.round((valuation * founderPct) / 100);
  const dividendsFromCapTable = sum(own.shareholders.filter((h) => h.category === "Founder"), (h) => h.dividendsPaid || 0);
  return { rows: rows.slice().reverse(), currentYear, byYear, annual, lifetime, credits, founderPct, valuation, equityValue, dividendsFromCapTable, config: k, salary: presidentSalary(s) };
}
