import { syncStreamingPlatforms } from "./streamers.js";
import { syncRealAdaptationRights, seedPackageCharacters, isPublicDomainRight } from "./ip-market.js";
import { unifiedChief, claimSeatForDepartmentHead, releaseSeatForDepartmentHead, directEditManagedSeat, syncManagedSeatFromDepartmentHead } from "./executives-p4c.js";
import {
  check,
  num,
  name,
  genres,
  generatedGenres,
  roll,
  title,
  clamp,
  sum,
  date,
  news,
} from "./world.js";
import { publish } from "./editor.js";
import { money } from "./currency.js";
import { networkWeek, networkAction, summary } from "./network.js";
import {
  computeAuthoritativeFinancials,
  snapshotYearEndBalanceSheet,
  closedYearLedgerStamp,
  CLOSED_YEAR_CACHE_VERSION,
  streamingServiceInPeriod,
  STREAMING_SIGNUPS_KEY,
} from "./corporate.js";
import { workforceSummary } from "./staffing.js";
import { isSoldStudioFilm } from "./sold-film.js";
import { applyChosenRuntime } from "./runtime.js";
import {
  franchiseListedFilms,
  franchiseStats,
  franchiseTvSeries,
} from "./universes.js";

export const roles = {
  Finance: "Lower overhead and tighter forecasts",
  Production: "Fewer incidents and lower shooting costs",
  Marketing: "Greater campaign reach",
  Casting: "Lower upfront cast fees",
  Creative: "Stronger scripts and franchise loyalty",
  Distribution: "Better licensing offers and forecasts",
  Acquisitions: "Lower rights fees",
  Streaming: "More signups and lower churn",
};
export const types = [
  "Novel",
  "Book series",
  "Comic book",
  "Video game",
  "Graphic novel",
  "Dormant franchise",
  "Character",
  "Comic universe",
  "Original property",
  "Stage play",
  "Biography",
];
export const rightsScopes = [
  "Standalone",
  "Sequel",
  "Character",
  "Crossover",
  "SharedUniverse",
];
export const scopeMultipliers = {
  Character: 0.55,
  Standalone: 0.85,
  Sequel: 1.0,
  Crossover: 1.35,
  SharedUniverse: 1.85,
};
export const terms = {
  Purchase: 1,
  Exclusive: 0.45,
  Option: 0.25,
  Royalty: 0.12,
  Sharing: 0.15,
};
export const chief = (s, role) => {
  if (s.execSuite || s.empire) {
    const unified = unifiedChief(s, role);
    if (unified !== undefined) return unified;
  }
  return s.empire.staff.find((x) => x.role === role && x.hired);
};
export const skill = (s, role) => (chief(s, role)?.skill || 0) / 100;
export function announce(
  s,
  angle,
  key,
  headline,
  detail,
  company = -1,
  manual = false,
  score = 78,
) {
  const owner = company == null || company < 0 ? s.studio : s.companies[company]?.label || s.studio;
  publish(s, {
    source: ["empire", angle, key, s.week].join("/"),
    section:
      angle === "rights"
        ? "Franchises"
        : angle === "creative"
          ? "Productions"
          : "Business",
    angle,
    score,
    refs: ["s" + company],
    manual,
    heads: [
      headline,
      headline
        .replace(" wins the race for ", " secures adaptation rights to ")
        .replace(" sets a $", " announces a $")
        .replace(" reaches ", " hits ")
        .replace(" bags ", " takes exclusive rights to ")
        .replace(" breaks out on ", " becomes a hit for ")
        .replace(" lands ", " acquires ")
        .replace(" secures crossover rights to ", " picks up crossover rights to ")
        .replace(" expands ", " upgrades ")
        .replace(" buys ", " acquires ")
        .replace(" licenses ", " picks up "),
    ],
    body: [detail, owner + " · " + date(s)],
  });
}
function recruit(s, role) {
  const e = s.empire,
    skill = 65 + roll(e, 35),
    age = 32 + roll(e, 32);
  return {
    id: e.staff.length,
    role,
    name:
      s.people[roll(e, s.people.length)]?.name.split(" ")[0] +
      " " +
      s.people[roll(e, s.people.length)]?.name.split(" ").at(-1),
    age,
    experience: age - 25 - roll(e, 7),
    skill,
    rep: clamp(skill + roll(e, 17) - 6),
    salary: 52 * Math.ceil(skill ** 2 / 650),
    history: [s.companies[roll(e, s.companies.length)]?.label || "Independent"],
    hired: false,
  };
}
function property(s, i) {
  const e = s.empire,
    pop = 20 + roll(e, 80),
    genre = generatedGenres[roll(e, generatedGenres.length)],
    hero = title(e);
  return {
    id: i,
    title: title(e),
    type: types[i % 9], // original nine types keep procedural generation stable
    hero,
    description:
      hero +
      " faces " +
      [
        "a family betrayal",
        "a missing expedition",
        "an impossible bargain",
        "a city in revolt",
      ][roll(e, 4)],
    genre,
    pop,
    fans: pop * (10 + roll(e, 140)),
    potential: 30 + roll(e, 71),
    expect: clamp(pop + roll(e, 30) - 10),
    franchise: roll(e, 101),
    holder: s.companies[roll(e, s.companies.length)]?.label || "Independent",
    price: Math.ceil(pop ** 2 * 0.65),
    rate: 6,
    weeks: 156,
  };
}
export function initEmpire(s) {
  if (s.empire) {
    expandStaff(s);
    syncRealAdaptationRights(s);
    return;
  }
  // A separate seed keeps the film simulation reproducible after migration.
  const e = (s.empire = {
    seed: s.seed ^ 123456,
    staff: [],
    ips: [],
    networks: [],
    reports: [],
    start: s.week,
    cursor: s.ledger.length,
    goals: {},
    peak: 0,
  });
  for (const role of Object.keys(roles))
    for (let i = 0; i < 2; i++) e.staff.push(recruit(s, role));
  for (let i = 0; i < 16; i++) e.ips.push(property(s, i));
  syncRealAdaptationRights(s);
  syncNetworks(s);
  expandStaff(s);
}
function expandStaff(s) {
  const e = s.empire;
  if (e.permanentStaff) return;
  for (const p of e.staff) {
    if ("end" in p) {
      p.hired = p.end > s.week;
      if (p.hired) p.started = s.week;
      delete p.end;
    }
    if (!p.manual && !p.hired && !p.retired) {
      p.skill = Math.max(65, p.skill);
      p.rep = Math.max(59, p.rep);
      p.salary = 52 * Math.ceil(p.skill ** 2 / 650);
    }
  }
  const seed = e.seed;
  e.seed ^= 0x4f7392;
  for (const role of Object.keys(roles)) {
    const pool = e.staff.filter(
      (p) => p.role === role && !p.retired && !p.away && !p.hired,
    );
    while (pool.length < 10) {
      const candidate = recruit(s, role);
      if (pool.length === 9 && !pool.some((p) => p.skill >= 90)) {
        candidate.skill = 92;
        candidate.rep = 90;
        candidate.salary = 52 * Math.ceil(candidate.skill ** 2 / 650);
      }
      pool.push(candidate);
      e.staff.push(candidate);
    }
  }
  e.seed = seed;
  e.permanentStaff = true;
}
export function syncNetworks(s) {
  return syncStreamingPlatforms(s);
}
export const defaultScopeFor = (x, t) =>
  t === "Sharing"
    ? "Character"
    : x?.type === "Comic universe" && ["Purchase", "Exclusive"].includes(t)
      ? "SharedUniverse"
      : t === "Purchase"
        ? "Crossover"
        : ["Exclusive", "Royalty"].includes(t)
          ? "Sequel"
          : "Standalone";
// Real-world marketplace rights: multi-year licenses run ~10% of the buyout
// and 1-year options ~2%, so studios can license crown jewels long before a
// multi-billion-dollar buyout is affordable. Public-domain works are free.
export const REAL_WORLD_TERMS = {
  Purchase: 1,
  Exclusive: 0.1,
  Option: 0.02,
  Royalty: 0.06,
  Sharing: 0.03,
};
// Acquisitions skill is stable while a screen renders, but resolving it
// reconciles the executive roster. Batch renders (IP Marketplace quotes every
// catalog entry) compute it once via withCachedQuoteSkill.
let quoteSkillCache = null;
export function withCachedQuoteSkill(s, fn) {
  const prev = quoteSkillCache;
  quoteSkillCache = { s, value: skill(s, "Acquisitions") };
  try {
    return fn();
  } finally {
    quoteSkillCache = prev;
  }
}
const quoteSkill = (s) =>
  quoteSkillCache && quoteSkillCache.s === s ? quoteSkillCache.value : skill(s, "Acquisitions");
export const quoteIP = (s, x, t, scope) => {
  if (isPublicDomainRight(x)) return 0;
  const table = x?.realWorld && Object.hasOwn(REAL_WORLD_TERMS, t) ? REAL_WORLD_TERMS : terms;
  const sc = scope && Object.hasOwn(scopeMultipliers, scope) ? scope : null;
  const mult = sc ? scopeMultipliers[sc] : 1;
  return Math.ceil(
    x.price *
      (x.discount ?? 1) *
      table[t] *
      mult *
      (1 - 0.1 * quoteSkill(s)),
  );
};

const SALE_PROCEEDS_RATE = 0.95;
const RECENT_SALE_WEEKS = 156;
const CATALOG_SHARE = 0.1;

const heldFranchiseRights = (s, brandId) =>
  (s.empire?.ips || []).find((x) => x && x.brand === brandId) || null;

// Current sellBrand prices collapse to $0 when the held listing is free.
const isZeroPriceFranchise = (held) =>
  !!held && (held.price === 0 || isPublicDomainRight(held));

const titleAgeDecay = (week, stamp) => {
  if (stamp == null) return 1;
  const ageYears = Math.max(0, ((week || 0) - stamp) / 52);
  return 1 / (1 + ageYears / 8);
};

const bumpLedgerBucket = (map, key, amount, recent) => {
  let slot = map.get(key);
  if (!slot) {
    slot = { lifetime: 0, recent: 0 };
    map.set(key, slot);
  }
  slot.lifetime += amount;
  if (recent) slot.recent += amount;
};

// Ledger labels store the title after " · " and end at a season marker,
// a parenthetical, or the end of the line, so "Legacy" never matches "Legacy Rising".
const titleTokenFromLedgerLabel = (label, prefix) => {
  if (!label.startsWith(prefix)) return null;
  const sep = label.indexOf(" · ");
  if (sep < 0) return null;
  let rest = label.slice(sep + 3);
  const season = rest.search(/ S\d/);
  if (season >= 0) rest = rest.slice(0, season);
  else {
    const paren = rest.lastIndexOf(" (");
    if (paren >= 0 && rest.endsWith(")")) rest = rest.slice(0, paren);
  }
  return rest || null;
};

const tvTitleFromLedgerLabel = (label) =>
  label.startsWith("TV ") ? titleTokenFromLedgerLabel(label, "TV ") : null;

const ipTitleFromLedgerLabel = (label) => {
  if (label.startsWith("IP License Upfront · ") || label.startsWith("IP Royalties · ")) {
    return titleTokenFromLedgerLabel(label, label.startsWith("IP Royalties · ") ? "IP Royalties · " : "IP License Upfront · ");
  }
  return null;
};

// One pass over the ledger for every franchise sale quote in a render or sale.
export function indexFranchiseSaleLedger(s) {
  const week = s.week || 0;
  const fromWeek = Math.max(0, week - RECENT_SALE_WEEKS);
  const films = new Map();
  const tv = new Map();
  const ip = new Map();
  for (const row of s.ledger || []) {
    if (!row || !(row[2] > 0)) continue;
    const recent = (row[0] || 0) >= fromWeek;
    const amount = row[2];
    if (row[3]) bumpLedgerBucket(films, row[3], amount, recent);
    const label = String(row[1] || "");
    const tvTitle = tvTitleFromLedgerLabel(label);
    if (tvTitle) bumpLedgerBucket(tv, tvTitle, amount, recent);
    const ipTitle = ipTitleFromLedgerLabel(label);
    if (ipTitle) bumpLedgerBucket(ip, ipTitle, amount, recent);
  }
  return { films, tv, ip, fromWeek, week };
}

const franchiseLicensingIncome = (s, brandId) => {
  let total = 0;
  for (const ip of s.ipPortfolio?.entries || []) {
    if (ip && ip.brandId === brandId) total += ip.totalLicensingIncome || 0;
  }
  return total;
};

const franchiseSaleMultiple = (brand) => {
  const recognition = clamp(brand?.recognition || 0, 0, 100) / 100;
  const momentum = clamp(brand?.momentum ?? 50, 0, 100) / 100;
  const fatigue = clamp(brand?.fatigue || 0, 0, 100) / 100;
  return clamp(4 + recognition * 3.5 + momentum * 2.5 - fatigue * 3, 4, 10);
};

const recentFranchiseReceipts = (s, brandId, stats, ledgerIndex) => {
  const week = s.week || 0;
  const fromWeek = Math.max(0, week - RECENT_SALE_WEEKS);
  let recent = 0;

  for (const film of stats.films || franchiseListedFilms(s, brandId)) {
    const slot = ledgerIndex.films.get(film.id);
    if (slot?.lifetime > 0) {
      recent += slot.recent;
    } else if (film.release != null && film.release >= fromWeek) {
      recent += film.revenue || 0;
    }
  }

  for (const show of stats.tvSeries || franchiseTvSeries(s, brandId)) {
    const title = String(show.title || "");
    const slot = title ? ledgerIndex.tv.get(title) : null;
    if (slot?.lifetime > 0) {
      recent += slot.recent;
    } else {
      for (const season of show.seasons || []) {
        const stamp = season.completedWeek ?? season.startWeek ?? show.createdWeek;
        if (stamp != null && stamp >= fromWeek) recent += season.revenue || 0;
      }
    }
  }

  const brand = s.brands?.[brandId];
  const ipTitle = String(brand?.title || "");
  if (ipTitle) {
    const slot = ledgerIndex.ip.get(ipTitle);
    if (slot?.lifetime > 0) recent += slot.recent;
    else if (week <= RECENT_SALE_WEEKS) recent += franchiseLicensingIncome(s, brandId);
  }

  return recent;
};

const catalogFranchiseValue = (s, brandId, stats) => {
  const week = s.week || 0;
  let catalog = 0;
  for (const film of stats.films || []) {
    catalog += (film.revenue || 0) * CATALOG_SHARE * titleAgeDecay(week, film.release);
  }
  for (const show of stats.tvSeries || []) {
    const stamp =
      (show.seasons || [])
        .map((season) => season.completedWeek ?? season.startWeek)
        .filter((n) => n != null)
        .sort((a, b) => b - a)[0] ?? show.createdWeek;
    catalog += (show.totalRevenue || 0) * CATALOG_SHARE * titleAgeDecay(week, stamp);
  }
  catalog += franchiseLicensingIncome(s, brandId) * CATALOG_SHARE;
  return catalog;
};

// Shared sale quote for the sellBrand action and the IP Marketplace button.
export function franchiseSaleValue(s, brandId, ledgerIndex) {
  const id = +brandId;
  const brand = s.brands?.[id];
  const held = heldFranchiseRights(s, id);
  const empty = {
    value: 0,
    proceeds: 0,
    breakdown: {
      runRate: 0,
      multiple: 4,
      earnings: 0,
      catalog: 0,
      recognitionFloor: 0,
      rightsFloor: 0,
      lifetime: 0,
    },
  };
  if (!brand || brand.deleted) return empty;
  if (isZeroPriceFranchise(held)) return empty;

  const stats = franchiseStats(s, id);
  const index = ledgerIndex || indexFranchiseSaleLedger(s);
  const licensing = franchiseLicensingIncome(s, id);
  const lifetime = Math.max(0, (stats.revenue || 0) + (stats.tvRevenue || 0) + licensing);
  const recent = recentFranchiseReceipts(s, id, stats, index);
  const weeksCovered = Math.min(RECENT_SALE_WEEKS, Math.max(1, s.week || 1));
  const runRate = recent * (52 / weeksCovered);
  const multiple = franchiseSaleMultiple(brand);
  const earnings = runRate * multiple;
  const catalog = catalogFranchiseValue(s, id, stats);
  const recognitionFloor = 500 + (brand.recognition || 0) * 50;
  let rightsFloor = 0;
  if (held?.deal === "Purchase") {
    const quote = quoteIP(s, held, "Purchase");
    const paid = Math.max(0, held.paid || 0);
    rightsFloor = quote > 0 ? Math.max(quote, paid) : paid;
  }
  const value = Math.round(Math.max(earnings + catalog, recognitionFloor, rightsFloor, 0));
  return {
    value,
    proceeds: Math.floor(value * SALE_PROCEEDS_RATE),
    breakdown: {
      runRate: Math.round(runRate),
      multiple: Math.round(multiple * 10) / 10,
      earnings: Math.round(earnings),
      catalog: Math.round(catalog),
      recognitionFloor: Math.round(recognitionFloor),
      rightsFloor: Math.round(rightsFloor),
      lifetime: Math.round(lifetime),
    },
  };
}

export function franchiseSaleHint(sale, formatMoney = money) {
  const b = sale?.breakdown || {};
  const bits = [
    "Recent earnings " + formatMoney(b.runRate || 0) + "/yr × " + (b.multiple || 4),
    "Catalog " + formatMoney(b.catalog || 0),
  ];
  if (b.rightsFloor) bits.push("Rights floor " + formatMoney(b.rightsFloor));
  bits.push("You receive 95%");
  return bits.join(" · ");
}
export function rights(s, b, character, opts = {}) {
  const x = b == null ? null : s.empire.ips.find((x) => x.brand === b);
  if (x) {
    check(
      x.deal && (x.deal !== "Sharing" || character === x.hero),
      "Secure adaptation or matching character rights first",
    );
    const scope = x.rightsScope || defaultScopeFor(x, x.deal);
    if (opts.crossover && !["Crossover", "SharedUniverse", "Character"].includes(scope)) {
      check(
        false,
        x.title + " requires Crossover or SharedUniverse rights for cross-franchise appearances",
      );
    }
    if (opts.sequel && scope === "Standalone") {
      check(
        false,
        x.title + " only has Standalone adaptation rights — upgrade to Sequel rights first",
      );
    }
    if (character && scope === "Character" && character !== x.hero) {
      check(
        false,
        "Character rights for " + x.title + " cover only " + x.hero + ", not " + character,
      );
    }
  }
  return x;
}
export function authorize(s, f) {
  const plan = s.plans.find((r) => r.film === f.id);
  const isCrossover = f.kind === "Crossover" || (f.participatingBrands?.length > 0);
  const list = f.brands.map((b) => {
    const priorCount = s.films.filter(
      (x) => x !== f && x.stage !== "Cancelled" && x.brands.includes(b),
    ).length;
    const isSequel = f.kind === "Sequel" || priorCount > 0;
    return rights(s, b, null, { crossover: isCrossover && b !== (f.primaryBrand ?? f.brands[0]), sequel: isSequel });
  });
  if (plan)
    for (const c of s.characters)
      if (c.parts.some((p) => p.plan === plan.id && !p.cancelled))
        list.push(rights(s, c.brand, c.name, { crossover: isCrossover && c.brand !== (f.primaryBrand ?? f.brands[0]) }));
  for (const m of f.castMeta || []) {
    if (!m?.characterId) continue;
    const c = s.characters.find((x) => x.id === m.characterId);
    if (c) list.push(rights(s, c.brand, c.name, { crossover: isCrossover && c.brand !== (f.primaryBrand ?? f.brands[0]) }));
  }
  return [...new Set(list.filter(Boolean))];
}
export function consultantFee(s, f, budget) {
  return f?.fidelity > 60 && authorize(s, f).length
    ? Math.ceil(((f.fidelity - 60) * budget) / 1000)
    : 0;
}
export function clearShoot(s, f, pay) {
  const ips = authorize(s, f);
  if (ips.length && f.fidelity > 60)
    pay(s, f, "Adaptation consultants", -consultantFee(s, f, f.budget));
  f.royalty = sum(ips, (x) => (x.deal === "Royalty" ? x.rate : 0));
  for (const x of ips) {
    delete x.deadline;
    if (x.manual) f.manual = true;
  }
  f.adaptation = sum(
    ips,
    (x) =>
      (x.potential + f.script + (f.fidelity ?? 60) - x.expect - 100) / 10 +
      (x.genre === f.genre ? 2 : -4),
  );
}
function depart(s, x, reason) {
  x.history.push(s.studio + " through " + date(s));
  x.hired = false;
  delete x.started;
  releaseSeatForDepartmentHead(s, x);
  announce(
    s,
    "departure",
    x.id,
    x.name + " exits " + s.studio,
    s.studio + " confirms a change in " + x.role + " leadership. " + reason,
    -1,
    x.manual,
  );
}
function createBrand(s, x) {
  const b = {
    id: s.brands.length,
    title: x.title,
    description: x.description,
    characters: x.hero,
    canon: x.type,
    confidence: 50,
    recognition: Math.round(x.pop * 0.45 + x.fans / 1000),
    loyalty: Math.round(x.franchise * 0.3),
    fatigue: 0,
  };
  s.brands.push(b);
  x.brand = b.id;
  s.characters.push({
    id: ++s.seq,
    brand: b.id,
    name: x.hero,
    description: x.description,
    prior: "",
    status: "Active",
    parts: [],
    pop: x.pop,
  });
}
export function empireAction(s, f, a, d, pay) {
  const e = s.empire,
    x = e.ips[d.id],
    p = e.staff[d.id];
  if (a.startsWith("direct")) check(s.mode === "Sandbox", "Sandbox only");
  switch (a) {
    case "directIP": {
      const item = x || property(s, e.ips.length);
      check(types.includes(d.type) && genres.includes(d.genre));
      Object.assign(item, {
        manual: true,
        title: name(d.title),
        hero: name(d.hero),
        description: name(d.description),
        genre: d.genre,
        type: d.type,
        price: num(d.price, 1, 1e8),
        weeks: num(d.weeks, 1, 5200),
        rate: num(d.rate, 0, 30),
        pop: num(d.pop, 0, 100),
        potential: num(d.potential, 0, 100),
        expect: num(d.expect, 0, 100),
        franchise: num(d.franchise, 0, 100),
        fans: num(d.fans),
        holder: name(d.holder),
        deal: d.owned === "Yes" ? "Purchase" : null,
        end: 0,
        deadline: 0,
        rival: 0,
      });
      if (!x) e.ips.push(item);
      if (item.deal && item.brand == null) createBrand(s, item);
      if (item.brand != null) {
        Object.assign(s.brands[item.brand], {
          title: item.title,
          description: item.description,
          characters: item.hero,
        });
        const c = s.characters.find((c) => c.brand === item.brand);
        if (c) c.name = item.hero;
      }
      break;
    }
    case "directExec": {
      if (typeof d.id === "string" && d.id.startsWith("seat:")) {
        directEditManagedSeat(s, d.id.slice(5), d);
        break;
      }
      check(
        Object.hasOwn(roles, d.role) && (!p || !p.hired || p.role === d.role),
      );
      const item = p || recruit(s, d.role);
      Object.assign(item, {
        manual: true,
        name: name(d.title),
        role: d.role,
        skill: num(d.skill, 0, 100),
        rep: num(d.rep, 0, 100),
        salary: num(d.salary, 0, 1e7),
        age: num(d.age, 18, 99),
        experience: num(d.experience, 0, 80),
      });
      if (d.specialty != null && String(d.specialty).trim()) item.specialty = String(d.specialty).trim().slice(0, 80);
      if (d.formerStudio != null && String(d.formerStudio).trim()) item.formerStudio = String(d.formerStudio).trim().slice(0, 60);
      if (d.careerHistory != null && String(d.careerHistory).trim()) {
        item.careerHistory = String(d.careerHistory).trim().slice(0, 180);
        item.history = [item.careerHistory];
      } else if (item.formerStudio) {
        item.history = [item.formerStudio];
      }
      if (d.equityPct != null && d.equityPct !== "") {
        const eq = Number(d.equityPct);
        check(Number.isFinite(eq) && eq >= 0 && eq <= 25, "Enter a number from 0 to 25");
        item.equityPct = Math.round(eq * 100) / 100;
      }
      if (!p) e.staff.push(item);
      else syncManagedSeatFromDepartmentHead(s, item);
      break;
    }
    case "bargain": {
      check(
        x && !x.rival && !x.deal && !(x.nextOffer > s.week),
        "Negotiations closed",
      );
      x.nextOffer = s.week + 26;
      x.discount =
        roll(e, 100) < 40 + s.rep * 0.2 + 20 * skill(s, "Acquisitions")
          ? 0.85
          : 1.05;
      news(
        s,
        x.title +
          " · " +
          (x.discount < 1
            ? "Holder accepts a lower fee"
            : "Holder counters at a premium"),
      );
      break;
    }
    case "secure": {
      const t = d.term;
      check(
        x && !x.deal && !x.rival && Object.hasOwn(terms, t),
        "Rights unavailable",
      );
      const scope = d.rightsScope && rightsScopes.includes(d.rightsScope) ? d.rightsScope : defaultScopeFor(x, t);
      const cost = quoteIP(s, x, t, d.rightsScope);
      pay(s, null, "IP · " + x.title, -cost);
      x.paid = cost;
      delete x.discount;
      x.deal = t;
      x.rightsScope = scope;
      x.end = t === "Purchase" ? 0 : s.week + x.weeks;
      if (t === "Purchase") x.holder = s.studio;
      if (t === "Option") x.deadline = s.week + Math.min(52, x.weeks);
      if (x.brand == null) createBrand(s, x);
      if (x.realWorld) seedPackageCharacters(s, x);
      const priced = cost > 0;
      const fee = priced ? money(cost) : "";
      announce(
        s,
        "rights",
        x.id,
        s.studio +
          (t === "Sharing"
            ? " secures crossover rights to " + x.hero
            : " lands " + x.title) +
          (priced ? " in " + fee + " deal" : ""),
        t === "Sharing"
          ? x.holder +
              " allows character appearances in other franchises" +
              (priced ? " for " + fee : "") +
              "."
          : priced
            ? x.type +
              " rights change hands for " +
              fee +
              " under " +
              (/^[aeiou]/i.test(t) ? "an " : "a ") +
              t.toLowerCase() +
              " agreement."
            : x.type + " rights enter the studio catalog at no cost.",
        -1,
        x.manual,
      );
      break;
    }
    case "upgradeRights": {
      check(x && x.deal, "Select an active IP agreement to upgrade");
      const nextScope = d.rightsScope;
      check(rightsScopes.includes(nextScope), "Choose a valid rights scope");
      const curScope = x.rightsScope || defaultScopeFor(x, x.deal);
      check(curScope !== nextScope, "Property already holds " + nextScope + " rights");
      const curCost = quoteIP(s, x, x.deal, curScope);
      const nextCost = quoteIP(s, x, x.deal, nextScope);
      const diff = Math.max(50, nextCost - curCost);
      pay(s, null, "IP upgrade · " + x.title + " (" + nextScope + ")", -diff);
      x.paid = (x.paid || 0) + diff;
      x.rightsScope = nextScope;
      announce(
        s,
        "rights",
        x.id,
        s.studio +
          " expands " +
          x.title +
          " to " +
          nextScope +
          " rights" +
          (diff > 0 ? " for " + money(diff) : ""),
        x.title +
          " rights expanded from " +
          curScope +
          " to " +
          nextScope +
          (diff > 0 ? " for " + money(diff) : "") +
          ".",
        -1,
        x.manual,
      );
      break;
    }
    case "sellBrand": {
      const b = s.brands[d.id],
        old = b && rights(s, b.id);
      check(!b?.deleted, "That franchise was deleted.");
      check(
        b &&
          (old
            ? old.deal === "Purchase"
            : s.films.some(
                (f) => f.brands.includes(b.id) && f.stage === "Library",
              )) &&
          !s.films.some(
            (f) =>
              f.brands.includes(b.id) &&
              !isSoldStudioFilm(f) && !["Library", "Cancelled"].includes(f.stage),
          ),
        "Only acquired or released franchises with no active production can be sold",
      );
      const item = old || property(s, e.ips.length);
      if (!old) e.ips.push(item);
      const sale = franchiseSaleValue(s, b.id);
      Object.assign(item, {
        title: b.title,
        hero: s.characters.find((c) => c.brand === b.id)?.name || b.characters,
        description: b.description,
        brand: b.id,
        holder: s.companies[0]?.label || "Independent",
        deal: null,
        type: "Dormant franchise",
        price: sale.value,
      });
      const proceeds = sale.proceeds;
      pay(s, null, "Franchise sale", proceeds);
      announce(
        s,
        "rights",
        "sale" + b.id,
        item.holder +
          " buys " +
          b.title +
          (proceeds > 0 ? " for " + money(proceeds) : ""),
        s.studio +
          (proceeds > 0
            ? " sells " + b.title + " for " + money(proceeds) + " and retains"
            : " retains") +
          " distribution of completed titles.",
      );
      break;
    }
    case "appoint": {
      check(
        p && !p.retired && !p.away && (p.role !== "Streaming" || e.service),
      );
      const incumbent = chief(s, p.role);
      check(p !== incumbent);
      if (incumbent && Array.isArray(incumbent.history)) depart(s, incumbent, "A successor has been named.");
      p.hired = true;
      p.started = s.week;
      claimSeatForDepartmentHead(s, p);
      announce(
        s,
        "appointment",
        p.id,
        p.name + " joins " + s.studio,
        p.name + " will lead " + p.role + ".",
        -1,
        p.manual,
      );
      break;
    }
    case "dismiss":
      check(p?.hired);
      depart(s, p, "The position is open.");
      break;
    case "goal":
      check(
        [
          "Revenue",
          "Profit",
          "Releases",
          "Originals",
          "Subscribers",
          "Awards",
          "Budget cap",
        ].includes(d.metric),
      );
      e.goals[d.metric] = num(d.target, 0, 1e9);
      break;
    case "adapt":
      check(f && !f.cast && f.brands.length);
      f.fidelity = num(d.fidelity, 0, 100);
      break;
    case "cutChoice": {
      check(f?.stage === "Filming" && !f.event && !f.authority && !f.hold);
      const director = f.cast[0] === "PLAYER" ? { name: s.producer || "President", skill: 78, rep: s.rep || 55, pop: 65 } : s.people[f.cast[0]],
        freedom = d.authority === "Director";
      check(
        freedom || !f.contracts.some((t) => t.control && t.id === director.id),
        "Final cut is guaranteed",
      );
      f.authority = freedom ? "Director" : "Studio";
      director.loyalty = clamp((director.loyalty || 0) + (freedom ? 6 : -4));
      f.bonus += freedom ? (director.skill - 60) / 5 : (f.script - 55) / 10;
      if (!freedom) {
        pay(s, f, "Studio cut", -Math.ceil(f.budget * 0.03));
        f.left++;
        if (f.budget >= 10000)
          announce(
            s,
            "creative",
            f.id,
            s.studio + " takes final cut on " + f.title,
            director.name + " will deliver a revised cut.",
          );
      }
      break;
    }
    case "recut":
      check(
        f?.stage === "Marketing" &&
          !f.recut &&
          !f.entry &&
          f.authority !== "Director" &&
          !f.contracts.some((t) => t.id === f.cast[0] && t.control),
      );
      pay(s, f, "Re-edit", -Math.ceil(f.budget * 0.04));
      applyChosenRuntime(s, f, d.runtime, { recut: true });
      f.stage = "Finishing";
      f.left = f.duration = 2;
      break;
    default:
      return networkAction(s, f, a, d, pay);
  }
  return true;
}
export function empireWeek(s, pay) {
  syncNetworks(s);
  const e = s.empire;
  for (const p of e.staff) {
    if (p.hired) {
      const n = (s.week - p.started - 1) % 52;
      pay(
        s,
        null,
        "Executive · " + p.role,
        -(
          Math.floor(((n + 1) * p.salary) / 52) -
          Math.floor((n * p.salary) / 52)
        ),
        true,
      );
    }
    if (p.away <= s.week) delete p.away;
    if (s.week % 52 === 0 && !p.retired) {
      p.age++;
      p.experience++;
      if (!s.rules?.stableTeam && !p.hired && p.age >= 68) {
        p.retired = true;
        e.staff.push(recruit(s, p.role));
      }
    }
  }
  for (const x of e.ips) {
    if (x.nextOffer <= s.week) delete x.discount;
    if (x.rival <= s.week) x.rival = 0;
    if (x.deal && (x.end === s.week || x.deadline === s.week)) {
      news(s, x.title + " reverts to " + x.holder);
      if (x.deadline === s.week)
        announce(
          s,
          "rights",
          "loss" + x.id,
          x.holder + " reclaims " + x.title,
          "The production deadline passed without a qualifying shoot.",
        );
      x.deal = null;
      x.end = x.deadline = 0;
    }
  }
  if (s.companies.length && s.week % 26 === 0 && !s.rules?.noStudios) {
    const item = e.ips
      .filter((x) => !x.deal && !x.rival && !x.realWorld && !x.retired)
      .sort((a, b) => b.pop - a.pop)[0];
    if (item) {
      item.adapted = false;
      item.rival = s.week + 78;
      item.bidder = roll(e, s.companies.length);
      const c = s.companies[item.bidder];
      if (item.pop >= 85)
        announce(
          s,
          "rights",
          item.id,
          c.label + " wins the race for " + item.title,
          item.holder + " has licensed the " + item.type + " for 78 weeks.",
          item.bidder,
          item.manual,
        );
    }
    if (e.ips.filter((x) => !x.deal).length < 10)
      e.ips.push(property(s, e.ips.length));
  }
  // Newly published real-world properties enter the market as the years pass.
  syncRealAdaptationRights(s);
  networkWeek(s, pay);
}

export function meeting(s, commitment) {
  const e = s.empire,
    p = e.service,
    start = s.week - 52;
  const entries = s.ledger.slice(e.cursor);
  e.cursor = s.ledger.length;
  if (e.start > start) return;
  const auth = computeAuthoritativeFinancials(s, { afterWeek: start, endWeek: s.week, scope: "consolidated" });
  const wf = workforceSummary(s);
  const released = s.films.filter(
      (f) =>
        f.release > start && f.release <= s.week && f.stage !== "Cancelled",
    ),
    staff = e.staff.filter((x) => x.hired),
    previous = e.reports.at(-1);
  const revenue = auth.incomeStatement.totalRevenue,
    expenses = auth.incomeStatement.totalExpenses;
  const gross = (f) => f.dom + f.int;
  const leaders = [
    { label: s.studio, total: sum(s.films, gross) },
    ...s.companies.map((c) => ({ label: c.label, total: c.gross })),
  ].sort((a, b) => b.total - a.total);
  const best = (rows, score) =>
    rows.slice().sort((a, b) => score(b) - score(a))[0]?.title || "—";
  const recent = s.ceremonies
    .filter((c) => c.week > start && c.week <= s.week)
    .flatMap((c) => c.categories);
  const values = {
    Revenue: revenue,
    Expenses: expenses,
    Profit: revenue - expenses,
    "Financing cash flow": auth.cashFlow.financingCashFlow,
    "Investing cash flow": auth.cashFlow.investingCashFlow,
    Cash: auth.cashFlow.closingCash ?? auth.cashFlow.endingCash ?? s.cash,
    Employees: wf.totalEmployees,
    Commitments:
      s.debt +
      sum(s.films, (f) => f.remaining || 0) +
      sum(staff, (x) => x.salary) +
      sum(s.agreements || [], commitment),
    Releases: released.filter((f) => f.strategy !== "Streaming").length,
    Features: released.filter((f) => !f.series).length,
    Completed: s.films.filter((f) => f.finished > start).length,
    Delayed: s.films.filter((f) => f.delayed > start).length,
    "Budget cap": Math.max(0, ...released.map((f) => f.budget)),
    Overruns: released.filter((f) => f.budget > f.target).length,
    Originals: released.filter((f) => f.original).length,
    "Top gross": best(
      released.filter((f) => f.weekly.length),
      gross,
    ),
    "Best profit": best(
      released.filter((f) => f.stage === "Library"),
      (f) => f.revenue - f.cost,
    ),
    Losses: released.filter(
      (f) => f.stage === "Library" && (f.revenue || 0) < (f.cost || 0),
    ).length,
    Audience: Math.round(
      sum(released, (f) => f.audienceScore || 0) / Math.max(1, released.length),
    ),
    Upcoming: s.films
      .filter((f) => !isSoldStudioFilm(f) && !["Library", "Cancelled", "In theaters"].includes(f.stage))
      .map((f) => f.title)
      .slice(0, 6)
      .join(", "),
    Franchises: s.brands
      .filter((b) => !b.deleted)
      .map(
        (b) =>
          b.title +
          " · recognition " +
          b.recognition +
          " / fatigue " +
          b.fatigue,
      )
      .join(", "),
    Rights: e.ips
      .filter((x) => x.deal)
      .map((x) => x.title)
      .join(", "),
    Roadmap: s.plans
      .filter((r) => !r.closed)
      .slice(0, 6)
      .map((r) => r.title)
      .join(", "),
    Ranking: leaders
      .map(
        (x) =>
          x.label +
          " " +
          Math.round(
            (100 * x.total) /
              Math.max(
                1,
                sum(leaders, (x) => x.total),
              ),
          ) +
          "%",
      )
      .join(", "),
    Awards: recent.filter((x) => x.winner > 0).length,
    Nominations: sum(recent, (x) => x.nominees.filter((i) => i > 0).length),
    Record: s.legacy?.history.at(-1)?.title ?? "—",
    Competition:
      s.press.items
        .filter((x) => x.week > start && x.refs.some((r) => /^s\d/.test(r)))
        .sort((a, b) => b.score - a.score)[0]?.headline ?? "—",
    Payroll: -sum(
      (s.ledger || []).filter(([w]) => w > start && w <= s.week),
      (r) => (r[1].startsWith("Executive ·") ? r[2] : 0),
    ),
    Team: staff
      .map(
        (x) => x.name + " · " + roles[x.role] + " since " + date(s, x.started),
      )
      .join(", "),
  };
  if (streamingServiceInPeriod(s, start, s.week, null, auth.incomeStatement)) {
    values[STREAMING_SIGNUPS_KEY] = sum(
      released.filter((f) => f.original || f.strategy === "Streaming"),
      (f) => f.signups || 0,
    );
  }
  if (p) {
    const originals = new Set(
      s.films.filter((f) => f.original).map((f) => f.id),
    );
    const production = -sum(entries, (r) =>
      originals.has(r[3]) && r[2] < 0 ? r[2] : 0,
    );
    const costs =
      production -
      sum(entries, (r) =>
        [
          "Streaming operations",
          "Streaming rights",
          "Streaming license payment",
          "Streaming license revenue share",
          "Platform launch",
        ].includes(r[1])
          ? r[2]
          : 0,
      );
    const income = sum(entries, (r) => (r[1] === "Subscriptions" ? r[2] : 0));
    Object.assign(values, summary(s), {
      Growth: p.subs - p.subsStart,
      Cancellations: p.lost,
      Subscriptions: income,
      "Original spending": production,
      "Platform costs": costs,
      "Platform net": income - costs,
      "Top original": best(
        released.filter((f) => f.original),
        (f) => f.signups || 0,
      ),
    });
    p.subsStart = p.subs;
    p.lost = 0;
  }
  const advice = [];
  if (values.Profit < 0)
    advice.push("Finance recommends smaller budgets after a loss.");
  if (values.Delayed)
    advice.push(
      "Production recommends more time between shoots after " +
        values.Delayed +
        " delays.",
    );
  if (s.brands.some((b) => b.fatigue > 60))
    advice.push(
      "Creative suggests resting " +
        s.brands.find((b) => b.fatigue > 60).title +
        ".",
    );
  if (
    previous?.values.Cancellations != null &&
    values.Cancellations > previous.values.Cancellations
  )
    advice.push(
      "Streaming suggests staggering exclusives as cancellations rose.",
    );
  if (values.Profit >= 100000 && previous?.values.Profit < 100000)
    announce(
      s,
      "results",
      s.week,
      s.studio + " clears $100 million in annual profit",
      "The studio passed the mark in " + (s.year + start / 52) + ".",
    );
  e.reports.push({
    manual:
      !!p?.manual ||
      staff.some((x) => x.manual) ||
      released.some((x) => x.manual),
    year: s.year + start / 52,
    studio: s.studio,
    values,
    goals: e.goals,
    advice,
    financials: {
      afterWeek: start,
      endWeek: s.week,
      incomeStatement: auth.incomeStatement,
      cashFlow: auth.cashFlow,
      balanceSheet: snapshotYearEndBalanceSheet(s, s.week),
      stamp: closedYearLedgerStamp(s, s.week),
      cacheVersion: CLOSED_YEAR_CACHE_VERSION,
    },
  });
  e.goals = {};
}
