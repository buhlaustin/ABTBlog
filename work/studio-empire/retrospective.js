// Life & Career Retrospective: a pure aggregator that builds one chronological
// biography from existing save data (Personal Life, Lifestyle & Spending,
// Corporate Life, films, TV, awards, annual reports). It never writes to the
// save, so it adds zero save bloat and works with new, legacy, and future saves
// (every optional record is read defensively).
import { money } from "./currency.js";
import { filmFounderRoles } from "./career.js";
import { formatFounderAge } from "./founder-age.js";
import { studioValuation } from "./production.js";
import { capTable, fundingRoundInvestor, fundingRoundLabel } from "./ownership.js";
import { LIFESTYLE_BY_ID, PERSONAL_ASSET_BY_ID, personalMoney } from "./personal-wealth.js";

export const RETRO_CATEGORIES = [
  ["personal", "Personal Life"],
  ["corporate", "Corporate"],
  ["film", "Filmography"],
  ["awards", "Awards"],
  ["finance", "Finances"],
];
export const RETRO_CATEGORY_LABEL = Object.fromEntries(RETRO_CATEGORIES);

export const RETRO_FILTERS = [
  ["all", "All"],
  ["personal", "Personal"],
  ["corporate", "Corporate"],
  ["film", "Films & TV"],
  ["awards", "Awards"],
  ["finance", "Finances"],
];

const CATEGORY_ORDER = { corporate: 0, personal: 1, film: 2, awards: 3, finance: 4 };

// Known Personal Life education credentials (Personal Life sub-tab). Unknown
// future activities still appear through their timeline entries.
const CREDENTIAL_BY_ACTIVITY = {
  "college-tuition": "College (Debt-Free)",
  "college-graduate": "Bachelor's Degree",
  "film-school-mfa": "MFA, Film",
  "executive-mba": "Executive MBA",
};

const arr = (x) => (Array.isArray(x) ? x : []);
const numOr = (x, d = 0) => (Number.isFinite(Number(x)) ? Number(x) : d);
const roundCents = (n) => Math.round(numOr(n) * 100000) / 100000;

export function retroYear(s, week) {
  const w = Math.max(0, numOr(week));
  return (numOr(s?.year, 2026) || 2026) + Math.floor(w / 52);
}

function monthLabel(s, week) {
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const w = Math.max(0, numOr(week));
  return months[Math.floor((((w % 52) + 52) % 52) * 12 / 52)] + " " + retroYear(s, w);
}

function ownedAssetsValue(c) {
  return roundCents(
    arr(c?.personalAssets).reduce((n, o) => {
      const spec = o && PERSONAL_ASSET_BY_ID[o.id];
      if (!spec) return n;
      return n + numOr(o.paid, spec.cost) * spec.resale;
    }, 0),
  );
}

// Personal Net Worth = personal cash + owned personal assets (resale value) + studio equity.
export function retrospectiveNetWorth(s) {
  // Valuation helpers (capTable, studioValuation -> tvValuation) initialize a
  // missing or partial s.television. Snapshot first and restore afterwards so
  // building the retrospective never writes to the save.
  const hadTv = !!s && typeof s === "object" && Object.prototype.hasOwnProperty.call(s, "television");
  const tvRef = hadTv ? s.television : undefined;
  const tvBefore = tvRef && typeof tvRef === "object" ? { ...tvRef } : null;
  const seriesBefore = tvBefore && Array.isArray(tvRef.series) ? tvRef.series.map((x) => (x && typeof x === "object" ? { ...x } : x)) : null;
  const seasonsBefore = seriesBefore ? tvRef.series.map((x) => (x && Array.isArray(x.seasons) ? x.seasons.map((y) => (y && typeof y === "object" ? { ...y } : y)) : null)) : null;
  const c = s?.career || {};
  const cash = roundCents(c.personalWealth);
  const assets = ownedAssetsValue(c);
  let founderPct = 100;
  try {
    if (s?.ownership) founderPct = numOr(capTable(s).founderPct, 100);
  } catch {
    founderPct = 100;
  }
  let valuation = 0;
  try {
    valuation = numOr(studioValuation(s)?.total);
  } catch {
    valuation = 0;
  } finally {
    if (s && typeof s === "object") {
      if (!hadTv) delete s.television;
      else {
        if (s.television !== tvRef) s.television = tvRef;
        if (tvBefore && tvRef && typeof tvRef === "object") {
          for (const k of Object.keys(tvRef)) if (!(k in tvBefore)) delete tvRef[k];
          Object.assign(tvRef, tvBefore);
          if (seriesBefore && Array.isArray(tvRef.series)) {
            tvRef.series.forEach((x, i) => {
              const sb = seriesBefore[i];
              if (!x || typeof x !== "object" || !sb || typeof sb !== "object") return;
              for (const k of Object.keys(x)) if (!(k in sb)) delete x[k];
              Object.assign(x, sb);
              const ssb = seasonsBefore?.[i];
              if (ssb && Array.isArray(x.seasons)) {
                x.seasons.forEach((y, j) => {
                  const yb = ssb[j];
                  if (!y || typeof y !== "object" || !yb || typeof yb !== "object") return;
                  for (const k of Object.keys(y)) if (!(k in yb)) delete y[k];
                  Object.assign(y, yb);
                });
              }
            });
          }
        }
      }
    }
  }
  const equity = Math.round((valuation * founderPct) / 100);
  const pc = c.personalCredit && typeof c.personalCredit === "object" ? c.personalCredit : null;
  const debt = pc
    ? roundCents((Number(pc.line?.drawn) || 0) + (Number(pc.card?.balance) || 0) + (Array.isArray(pc.loans) ? pc.loans.reduce((n, loan) => n + (Number(loan?.balance) || 0), 0) : 0))
    : 0;
  const receivables = pc && Array.isArray(pc.ownerLoans)
    ? roundCents(pc.ownerLoans.reduce((n, loan) => n + (Number(loan?.balance) || 0), 0))
    : 0;
  return {
    cash,
    assets,
    equity,
    founderPct,
    debt,
    receivables,
    total: roundCents(cash + assets + equity + receivables - debt),
  };
}

function isStudioFilm(f) {
  // Player studio productions and festival acquisitions (including
  // distributionOnly pickups) both belong on the released slate.
  return f && typeof f === "object" && f.company == null;
}

function releasedStudioFilms(s) {
  const week = numOr(s?.week);
  return arr(s?.films).filter(
    (f) => isStudioFilm(f) && f.stage !== "Cancelled" && f.stage !== "Shelved" && f.release != null && f.release <= week && !f.series,
  );
}

function honorId(t) {
  return String(t?.id || "").toLowerCase();
}

function honorTitle(t) {
  return String(t?.title || t?.label || "");
}

function isLifetimeHonor(t) {
  const id = honorId(t);
  return (
    id === "lifetime" ||
    id === "lifetime_achievement" ||
    id === "ms_lifetime_achievement" ||
    id === "m_lifetime_achievement" ||
    /lifetime achievement/i.test(honorTitle(t))
  );
}

function isHallOfFameHonor(t) {
  const id = honorId(t);
  return (
    id === "hof" ||
    id === "hall_of_fame" ||
    id === "ms_hall_of_fame" ||
    id === "m_hall_of_fame" ||
    /hall of fame/i.test(honorTitle(t))
  );
}

function criticScore(f) {
  const v = f?.critics ?? f?.critical ?? f?.quality;
  return Number.isFinite(Number(v)) ? Math.round(Number(v)) : null;
}

export function buildRetrospective(s) {
  s = s && typeof s === "object" ? s : {};
  const c = s.career && typeof s.career === "object" ? s.career : {};
  const events = [];
  const seen = new Set();
  const add = (key, week, category, title, detail = "", extra = {}) => {
    if (seen.has(key)) return;
    seen.add(key);
    const w = Math.max(0, numOr(week));
    events.push({
      key,
      week: w,
      year: retroYear(s, w),
      date: monthLabel(s, w),
      category,
      categoryLabel: RETRO_CATEGORY_LABEL[category] || category,
      title: String(title || ""),
      detail: String(detail || ""),
      ...extra,
    });
  };

  const founder = s.producer || "Studio Founder";
  const studio = s.studio || "Studio";
  const startYear = numOr(s.year, 2026) || 2026;
  const currentYear = retroYear(s, s.week);

  // ---- Studio & Corporate ----
  add("founded", 0, "corporate", "Founded " + studio, founder + " launched " + studio + " as President.");

  for (const r of arr(s.ownership?.rounds)) {
    if (!r) continue;
    const roundLabel = fundingRoundLabel(r);
    add("round_" + (r.id ?? r.week), r.week, "corporate", /round$/i.test(roundLabel) ? "Closed " + roundLabel : "Closed " + roundLabel + " Round", "Raised funding with " + fundingRoundInvestor(r) + ".");
  }
  const ipoWeek = s.ownership?.ipo?.week ?? (s.ownership?.publicCompany?.isPublic ? s.ownership.publicCompany.ipoWeek : null);
  if (ipoWeek != null) {
    const ticker = s.ownership?.ipo?.ticker || s.ownership?.publicCompany?.ticker || "";
    add("ipo", ipoWeek, "corporate", "Initial Public Offering" + (ticker ? " (" + ticker + ")" : ""), "Took " + studio + " public.");
  }
  for (const sub of arr(s.corporate?.subsidiaries)) {
    if (!sub || !sub.name) continue;
    const w = sub.acquiredWeek ?? sub.foundedWeek ?? sub.week;
    if (w == null) continue;
    const acquired = ["Rival Studio", "IP Publisher"].includes(sub.kind) || sub.companyIndex != null;
    add(
      "sub_" + (sub.id ?? sub.name),
      w,
      "corporate",
      (acquired && sub.kind !== "Subsidiary Label" ? "Added subsidiary " : "Launched subsidiary ") + sub.name,
      (sub.kind ? sub.kind + " · " : "") + (sub.purchasePrice != null ? "Purchase price " + money(sub.purchasePrice) : "Part of the " + studio + " group"),
    );
  }
  for (const h of arr(s.corporateLife?.history)) {
    if (!h) continue;
    add("cl_" + (h.id ?? h.week + "_" + h.title), h.week, "corporate", h.title || "Corporate Life update", h.detail || "", { corporateKind: h.kind || "event" });
  }
  // Career timeline corporate / financing / legacy milestones (founding, IPO, Hall of Fame...)
  // Lifetime Achievement and Hall of Fame are added once below from the career
  // flags (or a leftover timeline entry on older saves), so skip them here.
  for (const t of arr(c.timeline)) {
    if (!t) continue;
    if (t.id === "founded" || String(t.id || "").startsWith("round_") || t.id === "ipo") continue;
    if (isLifetimeHonor(t) || isHallOfFameHonor(t)) continue;
    if (["Corporate", "Financing", "Legacy"].includes(t.category)) {
      add("ct_" + t.id, t.week, t.category === "Legacy" ? "awards" : "corporate", t.title, t.detail);
    }
  }
  const timelineLifetime = arr(c.timeline).find(isLifetimeHonor);
  const timelineHof = arr(c.timeline).find(isHallOfFameHonor);
  const lifetime = c.lifetimeAchievement || (timelineLifetime ? { week: timelineLifetime.week, citation: timelineLifetime.detail } : null);
  const hof = c.hallOfFame || (timelineHof ? { week: timelineHof.week, citation: timelineHof.detail } : null);
  if (lifetime) add("lifetime", lifetime.week, "awards", "Academy Lifetime Achievement Award", lifetime.citation || "");
  if (hof) add("hof", hof.week, "awards", "Cinema Hall of Fame Induction", hof.citation || "");

  // ---- Personal Life & Lifestyle ----
  const pl = c.personalLife && typeof c.personalLife === "object" && !Array.isArray(c.personalLife) ? c.personalLife : null;
  for (const [i, e] of arr(pl?.timeline).entries()) {
    if (!e) continue;
    const cost = numOr(e.amount) < 0 ? " · Paid " + personalMoney(-numOr(e.amount)) + " from personal cash" : "";
    add("pl_" + i + "_" + (e.id || "") + "_" + e.week, e.week, "personal", e.label || "Personal milestone", (e.category ? e.category + " · " : "") + (e.detail || "Milestone") + cost);
  }
  const loggedAssets = new Set();
  for (const [i, l] of arr(c.personalSpendLog).entries()) {
    if (!l) continue;
    if (l.kind === "upkeep-missed") continue;
    if (l.kind === "purchase" || l.kind === "gift") loggedAssets.add(String(l.label || "").replace(/^(Bought|Funded) /, ""));
    add("ps_" + i + "_" + l.week + "_" + (l.label || ""), l.week, "personal", l.label || "Personal spending", "Lifestyle & Spending" + (numOr(l.amount) ? " · " + personalMoney(l.amount) + " personal cash" : ""));
  }
  for (const o of arr(c.personalAssets)) {
    const spec = o && PERSONAL_ASSET_BY_ID[o.id];
    if (!spec || loggedAssets.has(spec.label)) continue;
    add("pa_" + o.id, o.week, "personal", (spec.resale > 0 ? "Bought " : "Funded ") + spec.label, "Lifestyle & Spending · " + personalMoney(o.paid ?? spec.cost) + " personal cash");
  }

  // ---- Filmography & TV ----
  const films = releasedStudioFilms(s).sort((a, b) => (a.actualRelease ?? a.release) - (b.actualRelease ?? b.release));
  let careerGross = 0;
  let creditedCount = 0;
  for (const f of films) {
    const roles = filmFounderRoles(f);
    const ww = numOr(f.dom) + numOr(f.int);
    careerGross += ww;
    if (roles.length) creditedCount++;
    const crit = criticScore(f);
    const w = f.actualRelease ?? f.release;
    add(
      "film_" + f.id,
      w,
      "film",
      "Released " + (f.title || "Untitled"),
      (roles.length ? "Your credit: " + roles.join(", ") : "Studio release") + " · Worldwide " + money(ww) + (crit != null ? " · Critics " + crit : ""),
      { kind: "Film", credited: roles.length > 0, gross: ww },
    );
  }
  let tvCount = 0;
  const tvTitles = new Set();
  for (const show of arr(s.television?.series)) {
    if (!show) continue;
    for (const season of arr(show.seasons)) {
      if (!season || season.premiereWeek == null || season.premiereWeek > numOr(s.week)) continue;
      tvCount++;
      tvTitles.add(String(show.title || "").toLowerCase());
      const roles = arr(season.founderRoles).filter(Boolean);
      const youShowrunner = season.showrunnerId === "PLAYER";
      const credit = roles.length ? "Your credit: " + roles.join(", ") : youShowrunner ? "Your credit: Showrunner" : "Studio series";
      const n = season.seasonNumber || 1;
      add(
        "tv_" + show.id + "_" + n,
        season.premiereWeek,
        "film",
        (n === 1 ? "Premiered " : "Premiered Season " + n + " of ") + (show.title || "Untitled series"),
        credit + (season.partner ? " · " + season.partner : "") + (season.quality != null ? " · Quality " + Math.round(season.quality) : "") + (season.revenue ? " · Revenue " + money(season.revenue) : ""),
        { kind: "Series", credited: roles.length > 0 || youShowrunner },
      );
    }
  }
  for (const sh of arr(c.showCredits)) {
    if (!sh) continue;
    const base = String(sh.title || "").replace(/\s*\((S|Season )\d+\)\s*$/i, "").toLowerCase();
    if (tvTitles.has(base)) continue;
    add("sc_" + sh.id, sh.week, "film", "Series credit: " + sh.title, "Your credit: " + arr(sh.roles).join(", ") + (sh.gross ? " · Revenue " + money(sh.gross) : ""), { kind: "Series", credited: true });
  }

  // ---- Awards ----
  const playerAwardKeys = new Set();
  let awardWins = 0;
  let awardNoms = 0;
  for (const [i, a] of arr(c.awards).entries()) {
    if (!a) continue;
    awardNoms++;
    if (a.won) awardWins++;
    playerAwardKeys.add((a.filmTitle || "") + "|" + (a.category || "") + "|" + numOr(a.week));
    add(
      "caw_" + i,
      a.week,
      "awards",
      (a.won ? "Won " : "Nominated for ") + (a.category || "Award") + " · " + (a.show || "Awards"),
      (a.filmTitle ? a.filmTitle : "") + (a.role ? " · as " + a.role : ""),
      { won: !!a.won },
    );
  }
  const filmsById = new Map(arr(s.films).map((f) => [f?.id, f]));
  for (const cer of arr(s.ceremonies)) {
    if (!cer || numOr(cer.week) > numOr(s.week)) continue;
    for (const cat of arr(cer.categories)) {
      if (!cat) continue;
      arr(cat.nominees).forEach((fid, idx) => {
        if (!(typeof fid === "number" && fid > 0)) return;
        const f = filmsById.get(fid);
        if (!f || f.company != null) return;
        const won = cat.winner === fid && cer.week <= numOr(s.week);
        const k = (f.title || "") + "|" + (cat.cat || "") + "|" + numOr(cer.week);
        if (playerAwardKeys.has(k)) return;
        // Personal award weeks can differ by the ceremony offset; match on title + category + show too.
        if (arr(c.awards).some((a) => a && a.filmTitle === f.title && a.category === cat.cat && a.show === cer.label)) return;
        add("cer_" + cer.week + "_" + cer.index + "_" + cat.cat + "_" + idx, cer.week, "awards", (won ? "Won " : "Nominated for ") + (cat.cat || "Award") + " · " + (cer.label || "Awards"), (f.title || "") + " · Studio film", { won });
      });
    }
  }
  for (const cer of arr(s.television?.awards)) {
    if (!cer) continue;
    for (const cat of arr(cer.categories)) {
      if (!cat) continue;
      for (const n of arr(cat.nominees)) {
        if (!n?.isPlayer) continue;
        const won = cat.winner && cat.winner.title === n.title && cat.winner.isPlayer;
        if (arr(c.awards).some((a) => a && a.filmTitle === n.title && a.category === cat.category)) continue;
        add("tvaw_" + cer.year + "_" + cat.category + "_" + n.title, cer.week, "awards", (won ? "Won " : "Nominated for ") + (cat.category || "Award") + " · " + (cer.label || "Television Academy Awards"), (n.title || "") + " · Studio series", { won: !!won });
      }
    }
  }

  // ---- Annual financial highlights ----
  const reports = arr(s.empire?.reports).filter((r) => r && r.values);
  if (reports.length) {
    const best = reports.slice().sort((a, b) => numOr(b.values.Revenue) - numOr(a.values.Revenue))[0];
    const anyRevenue = reports.some((r) => numOr(r.values.Revenue) > 0);
    const yearWeek = (y) => Math.max(0, Math.round((numOr(y, startYear) - startYear) * 52) + 51);
    if (anyRevenue) add("best_revenue", yearWeek(best.year), "finance", "Best revenue year: FY " + Math.floor(best.year), "Annual revenue " + money(best.values.Revenue) + " · Profit " + money(best.values.Profit));
    const firstProfit = reports.find((r) => numOr(r.values.Profit) > 0);
    if (firstProfit && firstProfit !== best) {
      add("first_profit", yearWeek(firstProfit.year), "finance", "First profitable year: FY " + Math.floor(firstProfit.year), "Annual profit " + money(firstProfit.values.Profit) + " on " + money(firstProfit.values.Revenue) + " revenue");
    } else if (firstProfit) {
      events.find((e) => e.key === "best_revenue").detail += " · First profitable year";
    }
    const bestProfit = reports.slice().sort((a, b) => numOr(b.values.Profit) - numOr(a.values.Profit))[0];
    if (bestProfit && bestProfit !== best && bestProfit !== firstProfit && numOr(bestProfit.values.Profit) > 0) {
      add("best_profit", yearWeek(bestProfit.year), "finance", "Most profitable year: FY " + Math.floor(bestProfit.year), "Annual profit " + money(bestProfit.values.Profit));
    }
  }

  // ---- Personal wealth milestones (from dated personal cash records) ----
  const cashPoints = [];
  for (const l of arr(c.personalSpendLog)) if (l && Number.isFinite(Number(l.balanceAfter))) cashPoints.push({ week: numOr(l.week), bal: Number(l.balanceAfter) });
  for (const e of arr(c.earningsLog)) if (e) cashPoints.push({ week: numOr(e.week), earned: numOr(e.amount) });
  for (const e of arr(pl?.timeline)) if (e && Number.isFinite(Number(e.balanceAfter))) cashPoints.push({ week: numOr(e.week), bal: Number(e.balanceAfter) });
  cashPoints.sort((a, b) => a.week - b.week);
  const thresholds = [
    [1000, "$1M"],
    [10000, "$10M"],
    [100000, "$100M"],
    [1000000, "$1B"],
  ];
  let running = 0;
  const crossed = new Map();
  for (const p of cashPoints) {
    if (p.bal != null) running = p.bal;
    else running += p.earned;
    for (const [t, label] of thresholds) if (running >= t && !crossed.has(t)) crossed.set(t, p.week);
  }
  const nw = retrospectiveNetWorth(s);
  for (const [t, label] of thresholds) {
    if (crossed.has(t)) add("wealth_" + t, crossed.get(t), "finance", "Personal cash passed " + label, "First recorded personal cash balance of " + label + " or more.");
    else if (numOr(c.personalWealth) >= t) add("wealth_" + t, s.week, "finance", "Personal cash above " + label, "Personal cash stands at " + personalMoney(c.personalWealth) + ".");

  }

  events.sort((a, b) => a.week - b.week || (CATEGORY_ORDER[a.category] ?? 9) - (CATEGORY_ORDER[b.category] ?? 9) || a.title.localeCompare(b.title));

  // ---- Header / Career in Numbers ----
  const lifestyle = LIFESTYLE_BY_ID[c.lifestyle] || LIFESTYLE_BY_ID.home;
  const credentials = [];
  const earned = arr(pl?.degrees).filter((d) => d && d.graduationYear != null);
  if (earned.length) {
    for (const d of earned) {
      const label = String(d.degree || "Degree");
      if (!credentials.some((x) => x.toLowerCase() === label.toLowerCase())) credentials.push(label);
    }
  } else if (pl?.done && typeof pl.done === "object") {
    for (const [id, rec] of Object.entries(pl.done)) {
      if (!rec || !CREDENTIAL_BY_ACTIVITY[id]) continue;
      // Enrollment alone is not a completed college credential.
      if (id === "college-tuition" && !pl.done["college-graduate"]) continue;
      credentials.push(CREDENTIAL_BY_ACTIVITY[id]);
    }
  }
  for (const e of arr(pl?.timeline)) {
    const m = /Earned credential: (.+)$/.exec(e?.detail || "");
    const norm = (x) => String(x).replace(/[\u2018\u2019]/g, "'").trim().toLowerCase();
    if (m && !credentials.some((x) => norm(x) === norm(m[1]))) credentials.push(m[1].replace(/[\u2018\u2019]/g, "'"));
  }
  const header = {
    founder,
    studio,
    startYear,
    currentYear,
    ageLabel: formatFounderAge(s),
    yearsActive: Math.max(1, currentYear - startYear + 1),
    lifestyle: lifestyle?.label || "Home / Dorm",
    credentials,
    filmsReleased: films.length,
    creditedFilms: creditedCount,
    tvSeasonsPremiered: tvCount,
    careerBoxOffice: careerGross,
    awardWins,
    awardNominations: awardNoms,
    netWorth: nw,
    personalLifeMoments: arr(pl?.timeline).length,
  };
  header.narrative = buildNarrative(header, events);

  return { header, events, years: groupByYear(events, "oldest") };
}

export function buildNarrative(h, events) {
  const sentences = [];
  sentences.push(
    h.founder + " founded " + h.studio + " in " + h.startYear + " and has led it for " + h.yearsActive + " year" + (h.yearsActive === 1 ? "" : "s") + ".",
  );
  if (h.filmsReleased || h.tvSeasonsPremiered) {
    let s2 = "The studio has released " + h.filmsReleased + " film" + (h.filmsReleased === 1 ? "" : "s");
    if (h.creditedFilms) s2 += " (" + h.creditedFilms + " with " + h.founder + " credited)";
    if (h.tvSeasonsPremiered) s2 += " and premiered " + h.tvSeasonsPremiered + " TV season" + (h.tvSeasonsPremiered === 1 ? "" : "s");
    s2 += ", earning " + money(h.careerBoxOffice) + " at the worldwide box office";
    if (h.awardNominations) s2 += " and " + h.awardWins + " award win" + (h.awardWins === 1 ? "" : "s") + " from " + h.awardNominations + " nomination" + (h.awardNominations === 1 ? "" : "s");
    sentences.push(s2 + ".");
  } else {
    sentences.push("The debut slate is still ahead, and the story is just getting started.");
  }
  const personal = events.filter((e) => e.category === "personal");
  let s3 = "Off the lot, " + h.founder + " lives the " + h.lifestyle + " lifestyle";
  if (h.credentials.length) s3 += " and holds " + h.credentials.join(", ");
  if (personal.length) {
    const notable = personal.filter((e) => !/^Lifestyle & Spending/.test(e.detail)).slice(-2).map((e) => e.title.replace(/ \(.*\)$/, ""));
    if (notable.length) s3 += ", with personal milestones including " + notable.join(" and ");
  }
  s3 += ", with an estimated personal net worth of " + money(h.netWorth.total) + ".";
  sentences.push(s3);
  return sentences.join(" ");
}

export function filterRetrospectiveEvents(events, filter = "all") {
  if (!filter || filter === "all") return arr(events);
  return arr(events).filter((e) => e.category === filter);
}

export function groupByYear(events, order = "oldest") {
  const map = new Map();
  for (const e of arr(events)) {
    if (!map.has(e.year)) map.set(e.year, []);
    map.get(e.year).push(e);
  }
  const years = [...map.keys()].sort((a, b) => (order === "newest" ? b - a : a - b));
  return years.map((year) => ({
    year,
    events: map.get(year).slice().sort((a, b) => (order === "newest" ? b.week - a.week : a.week - b.week)),
  }));
}

export function retrospectiveText(s, { order = "oldest", filter = "all" } = {}) {
  const r = buildRetrospective(s);
  const h = r.header;
  const lines = [];
  lines.push("LIFE & CAREER RETROSPECTIVE");
  lines.push(h.founder + " · " + h.studio);
  lines.push("");
  lines.push("CAREER IN NUMBERS");
  for (const [k, v] of careerNumbers(h)) lines.push("- " + k + ": " + v);
  lines.push("");
  lines.push("BIOGRAPHY");
  lines.push(h.narrative);
  lines.push("");
  lines.push("TIMELINE (" + (order === "newest" ? "newest first" : "oldest first") + ")");
  const groups = groupByYear(filterRetrospectiveEvents(r.events, filter), order);
  if (!groups.length) lines.push("No entries yet.");
  for (const g of groups) {
    lines.push("");
    lines.push(String(g.year));
    for (const e of g.events) lines.push("  - [" + e.categoryLabel + "] " + e.title + (e.detail ? " — " + e.detail : ""));
  }
  return lines.join("\n") + "\n";
}

export function careerNumbers(h) {
  return [
    ["Founder", h.founder],
    ...(h.ageLabel ? [["Age", h.ageLabel]] : []),
    ["Studio", h.studio],
    ["Years Active", h.startYear + "–" + h.currentYear + " (" + h.yearsActive + ")"],
    ["Lifestyle", h.lifestyle],
    ["Education", h.credentials.length ? h.credentials.join(", ") : "None recorded"],
    ["Films Released", String(h.filmsReleased)],
    ["TV Seasons Premiered", String(h.tvSeasonsPremiered)],
    ["Career Box Office", money(h.careerBoxOffice)],
    ["Award Wins / Nominations", h.awardWins + " / " + h.awardNominations],
    ["Personal Net Worth", money(h.netWorth.total)],
  ];
}

export function biographyFilename(s, ext = "pdf") {
  const base = String(s?.studio || s?.producer || "studio")
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .toLowerCase() || "studio";
  return base + "-biography." + ext;
}
