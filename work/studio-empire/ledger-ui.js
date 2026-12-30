// Ledger page presentation. Reads ledger rows; never writes amounts, types, or film ids.
import { date, monthIndex } from "./world.js";
import { exact as formatExact } from "./currency.js";
import { classifyLedgerEntry, resolveReportingWindow } from "./corporate.js";
import { acquiredLibraryFilm } from "./acquired-library.js";
import { VIRTUAL_STAGES } from "./production.js";

export const LEDGER_PAGE_SIZE = 25;
export const LEDGER_CATEGORIES = [
  "Film",
  "Television",
  "Streaming",
  "Licensing",
  "Payroll",
  "Real Estate",
  "Financing",
  "Taxes",
  "Overhead",
  "Other",
];
export const LEDGER_SORT_KEYS = ["date", "account", "category", "project", "amount"];
export const LEDGER_GROUPS = ["none", "month", "category", "project"];
export const LEDGER_PERIODS = ["all", "quarter", "year", "lastYear"];
export const LEDGER_PERIOD_BUTTONS = [
  ["quarter", "This Quarter"],
  ["year", "This Year"],
  ["lastYear", "Last Year"],
  ["all", "All Time"],
];
export const LEDGER_FLOWS = ["all", "in", "out"];
export const LEDGER_QUARTERS = ["1", "2", "3", "4"];

const TV_TYPE_RE =
  /^TV (Greenlight|License Upfront|Renewal License|Renewal|Production Wrap|Production|Broadcast\/License|Syndication Upfront|Syndication)\b/;

const PROJECT_FROM_TYPE = [
  [/^IP Acquisition · (.+)$/, 1, "ip"],
  [/^IP buyout · (.+)$/, 1, "ip"],
  [/^IP rights · (.+)$/, 1, "ip"],
  [/^IP upgrade · (.+)$/, 1, "ip"],
  [/^IP License Upfront · (.+)$/, 1, "ip"],
  [/^IP License · (.+)$/, 1, "ip"],
  [/^IP Royalties · (.+)$/, 1, "ip"],
  [/^Original IP Commission · (.+)$/, 1, "ip"],
  [/^IP · (.+)$/, 1, "ip"],
  [/^Subsidiary catalog · (.+)$/, 1, "subsidiary"],
  [/^Studio Acquisition · (.+)$/, 1, "studio"],
  [/^Subsidiary formation · (.+)$/, 1, "subsidiary"],
  [/^Subsidiary Divestiture · (.+)$/, 1, "subsidiary"],
  [/^Acquisition Cash · (.+)$/, 1, "studio"],
  [/^Facility · (.+)$/, 1, "facility"],
  [/^Real estate · (?:Purchase|Construct|Upgrade|Sale of|Lease deposit) (.+)$/, 1, "realestate"],
  [/^Office Upgrade · (.+)$/, 1, "office"],
  [/^Office Consolidation Exit Fee · (.+)$/, 1, "office"],
];
const VIRTUAL_STAGE_NAMES = new Set(VIRTUAL_STAGES.map((stage) => stage.name).filter(Boolean));

let decorateCache = { key: "", rows: null };

export function defaultLedgerView() {
  return {
    page: 1,
    query: "",
    category: "all",
    project: "all",
    flow: "all",
    period: "all",
    year: "",
    quarter: "",
    sort: "date",
    dir: "desc",
    group: "none",
  };
}

export function normalizeLedgerView(raw = {}) {
  const base = defaultLedgerView();
  const view = { ...base, ...raw };
  view.page = Math.max(1, Math.floor(Number(view.page) || 1));
  view.query = String(view.query || "");
  view.category = LEDGER_CATEGORIES.includes(view.category) ? view.category : "all";
  view.project = String(view.project || "all") || "all";
  view.flow = LEDGER_FLOWS.includes(view.flow) ? view.flow : "all";
  const yearRaw = view.year == null ? "" : String(view.year).trim();
  view.year = /^\d{4}$/.test(yearRaw) ? yearRaw : "";
  const quarterRaw = view.quarter == null ? "" : String(view.quarter).trim();
  view.quarter = view.year && LEDGER_QUARTERS.includes(quarterRaw) ? quarterRaw : "";
  if (view.year) {
    view.period = "all";
  } else if (view.period === "trailing52" || view.period === "custom") {
    view.period = "all";
  } else {
    view.period = LEDGER_PERIODS.includes(view.period) ? view.period : "all";
  }
  delete view.fromWeek;
  delete view.toWeek;
  view.sort = LEDGER_SORT_KEYS.includes(view.sort) ? view.sort : "date";
  view.dir = view.dir === "asc" ? "asc" : "desc";
  view.group = LEDGER_GROUPS.includes(view.group) ? view.group : "none";
  return view;
}

export function signedExact(n) {
  const v = Number(n) || 0;
  if (v === 0) return "$0";
  const body = formatExact(Math.abs(v));
  return (v > 0 ? "+" : "-") + body;
}

export function ledgerCategory(typeRaw, amount = 0) {
  const t = String(typeRaw || "");
  // Category is a display bucket. It follows the account name, never the sign.
  void amount;

  if (/tax/i.test(t)) return "Taxes";
  if (
    classifyLedgerEntry(t, 1).section === "financing" ||
    classifyLedgerEntry(t, -1).section === "financing" ||
    /^Private Placement\b/i.test(t) ||
    /^Startup Financing\b/i.test(t) ||
    /^Distribution credit interest$/i.test(t) ||
    /^Corporate Card interest$/i.test(t) ||
    /^Corporate Bond Coupon\b/i.test(t)
  ) {
    return "Financing";
  }
  if (TV_TYPE_RE.test(t)) return "Television";
  if (
    t === "Platform launch" ||
    t === "Streaming operations" ||
    t === "Subscriptions" ||
    t === "Streaming advertising"
  ) {
    return "Streaming";
  }
  if (/^Festival advance(?: repayment)?$/i.test(t)) return "Film";
  if (
    /^(IP Acquisition|IP buyout|IP rights|IP · |IP upgrade|Original IP Commission|IP License|IP Royalties)/.test(t) ||
    /Licensing|Auto-License|Catalogue|Novux licensing|Novux enterprise|Streaming rights|royalties/i.test(t) ||
    /^(Digital rental|Digital purchase|Physical media|International|Merchandise|Airline & hotel) · /i.test(t) ||
    /^Franchise sale$/i.test(t)
  ) {
    return "Licensing";
  }
  if (
    /^Overhead\b/i.test(t) ||
    /^Operating Expenses\b/i.test(t) ||
    /^R&D\b/i.test(t) ||
    /^Novux R&D\b/i.test(t)
  ) {
    return "Overhead";
  }
  const inflow = classifyLedgerEntry(t, 1);
  const outflow = classifyLedgerEntry(t, -1);
  if (inflow.bucket === "streamingSubscriptions" || outflow.bucket === "streamingPlatform") {
    return "Streaming";
  }
  if (inflow.bucket === "thirdPartyLicensing") return "Licensing";
  if (outflow.bucket === "payrollAndExec" || inflow.bucket === "payrollAndExec") return "Payroll";
  if (
    inflow.bucket === "facilityLeasing" ||
    outflow.bucket === "facilitiesUpkeep" ||
    /^Real estate/i.test(t) ||
    /^Facility ·/i.test(t) ||
    /Facilities upkeep|Vault storage|Office Upgrade|Office Consolidation|Virtual Stage/i.test(t)
  ) {
    return "Real Estate";
  }
  if (
    inflow.bucket === "theatrical" ||
    outflow.bucket === "production" ||
    outflow.bucket === "marketing" ||
    /Theatrical|Re-release|Marketing|Photography|Screenplay/i.test(t) ||
    (/Distribution/i.test(t) && !/^Distribution credit/i.test(t)) ||
    /^(Advance screening|Awards campaign|Cast interviews|CinemaCon|Digital ads|New York Comic Con|Outdoor|Premiere|Social media|testing|Intervention)$/i.test(t) ||
    /^(Contract appearance|Contract revision|Exercised option|Termination|Unused guarantee) · /i.test(t) ||
    /^President (creative fee|backend participation)\b/i.test(t) ||
    /^(Ownership|Full film ownership)$/i.test(t) ||
    /^Indie Auction (sale|royalty) · /i.test(t)
  ) {
    return "Film";
  }
  return "Other";
}

export function ledgerCalendarYear(s, week) {
  const w = Number(week) || 0;
  const fyIdx = w > 0 ? Math.floor((w - 1) / 52) : 0;
  return (Number(s?.year) || 0) + fyIdx;
}

export function ledgerCalendarQuarter(week) {
  const w = Number(week) || 0;
  if (w <= 0) return 1;
  return Math.floor(((w - 1) % 52) / 13) + 1;
}

export function ledgerYearsWithEntries(s) {
  const years = new Set();
  for (const row of s.ledger || []) {
    years.add(ledgerCalendarYear(s, Number(row?.[0]) || 0));
  }
  return [...years].sort((a, b) => b - a);
}

export function ledgerCategoriesPresent(s) {
  const present = new Set();
  for (const row of decorateLedger(s)) present.add(row.category);
  return LEDGER_CATEGORIES.filter((c) => present.has(c));
}

function tvShowTitles(show) {
  const titles = [show?.title, ...(show?.titleHistory || [])].filter(Boolean);
  return [...new Set(titles)].sort((a, b) => b.length - a.length);
}

export function matchTvLedgerShow(s, type) {
  const t = String(type || "");
  if (!TV_TYPE_RE.test(t)) return null;
  let best = null;
  let bestTitle = "";
  for (const show of s.television?.series || []) {
    for (const title of tvShowTitles(show)) {
      const needle = " · " + title;
      let idx = t.indexOf(needle);
      let matched = false;
      while (idx >= 0) {
        const rest = t.slice(idx + needle.length);
        if (rest === "" || /^ S\d/.test(rest) || rest.startsWith(" (")) {
          matched = true;
          break;
        }
        idx = t.indexOf(needle, idx + 1);
      }
      if (matched && title.length > bestTitle.length) {
        best = show;
        bestTitle = title;
      }
    }
  }
  if (!best) return null;
  const escaped = bestTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const seasonMatch = t.match(new RegExp(" · " + escaped + " S(\\d+)"));
  return { show: best, seasonNumber: seasonMatch ? Number(seasonMatch[1]) : null, matchedTitle: bestTitle };
}

function parseParenPartner(type) {
  const m = String(type || "").match(/ \(([^)]+)\)\s*$/);
  return m ? m[1] : "";
}

function seasonRecord(show, seasonNumber) {
  if (seasonNumber == null) return null;
  return (show.seasons || []).find((x) => Number(x.seasonNumber) === Number(seasonNumber)) || null;
}

function tvProjectLabel(show) {
  return String(show?.title || "").trim();
}

function withSeason(account, seasonNumber) {
  if (seasonNumber == null) return account;
  return account + " · S" + seasonNumber;
}

export function labelTvLedgerRow(s, typeRaw) {
  const type = String(typeRaw || "");
  const matched = matchTvLedgerShow(s, type);
  if (!matched) {
    return { account: type, project: "Studio", matched: false, show: null, seasonNumber: null, partner: "" };
  }
  const { show, seasonNumber } = matched;
  const season = seasonRecord(show, seasonNumber);
  const partnerFromSeason = String(season?.partner || "").trim();
  const partnerFromType = parseParenPartner(type);
  const syndicationPartner = String(show.syndication?.partner || "").trim();
  const project = tvProjectLabel(show) || "Studio";

  const withPartner = (prefix, partner) => {
    if (!partner) {
      return { account: withSeason(type, seasonNumber), project, matched: true, show, seasonNumber, partner: "" };
    }
    return { account: withSeason(prefix + " · " + partner, seasonNumber), project, matched: true, show, seasonNumber, partner };
  };

  if (/^TV Greenlight · /.test(type)) {
    return { account: withSeason("TV Greenlight · Production Deposit", seasonNumber), project, matched: true, show, seasonNumber, partner: partnerFromSeason };
  }
  if (/^TV Renewal License · /.test(type)) {
    return withPartner("TV Renewal License", partnerFromSeason);
  }
  if (/^TV Renewal · /.test(type)) {
    return { account: withSeason("TV Renewal · Production Deposit", seasonNumber), project, matched: true, show, seasonNumber, partner: partnerFromSeason };
  }
  if (/^TV License Upfront · /.test(type)) {
    return withPartner("TV License Upfront", partnerFromSeason || partnerFromType);
  }
  if (/^TV Production Wrap · /.test(type)) {
    return { account: withSeason("TV Production Wrap", seasonNumber), project, matched: true, show, seasonNumber, partner: partnerFromSeason };
  }
  if (/^TV Production · /.test(type)) {
    return { account: withSeason("TV Production", seasonNumber), project, matched: true, show, seasonNumber, partner: partnerFromSeason };
  }
  if (/^TV Broadcast\/License · /.test(type)) {
    return withPartner("TV Broadcast/License", partnerFromSeason);
  }
  if (/^TV Syndication Upfront · /.test(type)) {
    return withPartner("TV Syndication Upfront", partnerFromType || syndicationPartner);
  }
  if (/^TV Syndication · /.test(type)) {
    return withPartner("TV Syndication", syndicationPartner);
  }
  return { account: withSeason(type, seasonNumber), project, matched: true, show, seasonNumber, partner: partnerFromSeason };
}

function filmById(s, id) {
  if (id == null || id === "" || Number(id) === 0) return null;
  const films = s.films || [];
  for (let i = 0; i < films.length; i++) {
    if (films[i] && films[i].id === id) return films[i];
  }
  return acquiredLibraryFilm(s, id);
}

function stripTierSuffix(name) {
  return String(name || "")
    .replace(/\s+\(Tier\s+\d+\)\s*$/i, "")
    .trim();
}

function knownIpTitles(s) {
  const titles = [];
  for (const entry of s?.ipPortfolio?.entries || []) if (entry?.title) titles.push(String(entry.title));
  for (const ip of s?.empire?.ips || []) if (ip?.title) titles.push(String(ip.title));
  for (const cat of s?.corporate?.ipCatalogs || []) if (cat?.name) titles.push(String(cat.name));
  for (const brand of s?.brands || []) if (brand?.title) titles.push(String(brand.title));
  return [...new Set(titles.filter(Boolean))].sort((a, b) => b.length - a.length);
}

function resolveIpProject(s, raw) {
  const text = String(raw || "").trim();
  for (const title of knownIpTitles(s)) {
    if (text === title || text.startsWith(title + " (")) return title;
  }
  const stripped = text.replace(/\s+\([^)]+\)\s*$/, "").trim();
  return stripped || text;
}

function resolveSubsidiaryProject(s, raw) {
  const text = String(raw || "").trim();
  const subs = [...(s?.corporate?.subsidiaries || [])].sort(
    (a, b) => String(b?.name || "").length - String(a?.name || "").length,
  );
  for (const sub of subs) {
    const name = String(sub?.name || "").trim();
    if (!name) continue;
    if (text === name || text === name + " (divested)" || text === name + " (folded)") return name;
  }
  return text.replace(/\s+\((?:divested|folded)\)\s*$/i, "").trim() || text;
}

function realEstateAssets(s) {
  return Array.isArray(s?.realEstate?.assets) ? s.realEstate.assets : [];
}

function resolveRealEstateProject(s, raw) {
  const text = String(raw || "").trim();
  const stripped = stripTierSuffix(text);
  const assets = [...realEstateAssets(s)].sort(
    (a, b) => String(b?.name || "").length - String(a?.name || "").length,
  );
  for (const asset of assets) {
    const name = String(asset?.name || "").trim();
    if (!name) continue;
    if (text === name || stripped === name || text.startsWith(name + " (Tier ")) return name;
  }
  if (VIRTUAL_STAGE_NAMES.has(stripped) || VIRTUAL_STAGE_NAMES.has(text)) {
    const vp = assets.find((asset) => asset?.type === "virtual_production");
    if (vp?.name) return String(vp.name);
    return "Virtual Production Stage";
  }
  return stripped || text;
}

function projectFromType(s, type) {
  const t = String(type || "");
  for (const [re, idx, kind] of PROJECT_FROM_TYPE) {
    const m = t.match(re);
    if (!m || !m[idx]) continue;
    const raw = m[idx].trim();
    if (kind === "realestate" || kind === "facility") return resolveRealEstateProject(s, raw);
    if (kind === "ip") return resolveIpProject(s, raw);
    if (kind === "subsidiary") return resolveSubsidiaryProject(s, raw);
    if (kind === "office") return "Headquarters";
    return raw;
  }
  return "";
}

export function labelLedgerProject(s, typeRaw, filmId) {
  const type = String(typeRaw || "");
  if (TV_TYPE_RE.test(type)) {
    const tv = labelTvLedgerRow(s, type);
    return tv.matched ? tv.project : "Studio";
  }
  const film = filmById(s, filmId);
  if (film?.title) return String(film.title);
  const named = projectFromType(s, type);
  if (named) return named;
  return "Studio";
}

export function labelLedgerAccount(s, typeRaw) {
  const type = String(typeRaw || "");
  if (!TV_TYPE_RE.test(type)) return type;
  return labelTvLedgerRow(s, type).account;
}

function monthLabel(s, week) {
  return date(s, week).replace(/ · W\d+$/, "");
}

function decorateKey(s) {
  const ledger = s.ledger || [];
  const last = ledger.length ? ledger[ledger.length - 1] : null;
  const shows = (s.television?.series || [])
    .map((sh) =>
      [
        sh.id,
        sh.title,
        (sh.titleHistory || []).join("/"),
        sh.syndication?.partner || "",
        (sh.seasons || []).map((se) => se.seasonNumber + ":" + (se.partner || "")).join(","),
      ].join("|"),
    )
    .join(";");
  const films = (s.films || []).map((f) => f.id + ":" + f.title).join(";");
  const assets = (s.realEstate?.assets || []).map((a) => a.id + ":" + a.name + ":" + a.type).join(";");
  const ips = [
    ...(s.ipPortfolio?.entries || []).map((e) => e.title),
    ...(s.empire?.ips || []).map((e) => e.title),
    ...(s.corporate?.ipCatalogs || []).map((e) => e.name),
  ].join(";");
  const subs = (s.corporate?.subsidiaries || []).map((sub) => sub.id + ":" + sub.name).join(";");
  return [s.year, s.week, ledger.length, last ? last.join("|") : "", shows, films, assets, ips, subs].join("#");
}

export function decorateLedger(s) {
  const key = decorateKey(s);
  if (decorateCache.key === key && decorateCache.rows) return decorateCache.rows;
  const ledger = s.ledger || [];
  const rows = new Array(ledger.length);
  for (let i = 0; i < ledger.length; i++) {
    const row = ledger[i] || [];
    const week = Number(row[0]) || 0;
    const type = String(row[1] || "");
    const amount = Number(row[2]) || 0;
    const filmId = row[3];
    const tv = TV_TYPE_RE.test(type) ? labelTvLedgerRow(s, type) : null;
    const account = tv ? tv.account : type;
    const project = tv ? (tv.matched ? tv.project : "Studio") : labelLedgerProject(s, type, filmId);
    rows[i] = {
      index: i,
      week,
      type,
      amount,
      filmId,
      dateLabel: date(s, week),
      monthKey: String(s.year + Math.floor(week / 52)) + "-" + String(monthIndex(week)).padStart(2, "0"),
      monthLabel: monthLabel(s, week),
      account,
      category: ledgerCategory(type, amount),
      project,
      searchText: (account + " " + project + " " + type).toLowerCase(),
    };
  }
  decorateCache = { key, rows };
  return rows;
}

export function invalidateLedgerCache() {
  decorateCache = { key: "", rows: null };
}

function periodWindow(s, view) {
  if (view.year) {
    return { afterWeek: -Infinity, endWeek: Infinity, year: Number(view.year), quarter: view.quarter ? Number(view.quarter) : 0 };
  }
  if (view.period === "quarter") {
    const win = resolveReportingWindow(s, { period: "current_quarter" });
    return { afterWeek: win.afterWeek, endWeek: win.endWeek };
  }
  if (view.period === "year") {
    const win = resolveReportingWindow(s, { period: "ytd" });
    return { afterWeek: win.afterWeek, endWeek: win.endWeek };
  }
  if (view.period === "lastYear") {
    const win = resolveReportingWindow(s, { period: "previous_fy" });
    return { afterWeek: win.afterWeek, endWeek: win.endWeek };
  }
  const win = resolveReportingWindow(s, { period: "lifetime" });
  return { afterWeek: win.afterWeek, endWeek: Infinity };
}

function rowInWindow(s, row, win, view) {
  if (view.year) {
    if (ledgerCalendarYear(s, row.week) !== Number(view.year)) return false;
    if (view.quarter && ledgerCalendarQuarter(row.week) !== Number(view.quarter)) return false;
    return true;
  }
  if (view.period === "all") return true;
  return row.week > win.afterWeek && row.week <= win.endWeek;
}

function compareRows(a, b, sort, dir) {
  const mul = dir === "asc" ? 1 : -1;
  let cmp = 0;
  if (sort === "date") cmp = a.week - b.week || a.index - b.index;
  else if (sort === "amount") cmp = a.amount - b.amount || a.index - b.index;
  else if (sort === "account") cmp = a.account.localeCompare(b.account) || a.index - b.index;
  else if (sort === "category") cmp = a.category.localeCompare(b.category) || a.index - b.index;
  else cmp = a.project.localeCompare(b.project) || a.index - b.index;
  return cmp * mul;
}

function totalsOf(rows) {
  let moneyIn = 0;
  let moneyOut = 0;
  for (let i = 0; i < rows.length; i++) {
    const n = rows[i].amount;
    if (n > 0) moneyIn += n;
    else if (n < 0) moneyOut += -n;
  }
  return { moneyIn, moneyOut, net: moneyIn - moneyOut, count: rows.length };
}

function groupKey(row, group) {
  if (group === "month") return row.monthKey;
  if (group === "category") return row.category;
  if (group === "project") return row.project;
  return "";
}

function groupLabel(row, group) {
  if (group === "month") return row.monthLabel;
  if (group === "category") return row.category;
  if (group === "project") return row.project;
  return "";
}

export function queryLedger(s, rawView = {}) {
  const view = normalizeLedgerView(rawView);
  const decorated = decorateLedger(s);
  const presentCategories = LEDGER_CATEGORIES.filter((c) => decorated.some((row) => row.category === c));
  if (view.category !== "all" && !presentCategories.includes(view.category)) view.category = "all";
  const years = [];
  const yearSeen = new Set();
  for (const row of decorated) {
    const year = ledgerCalendarYear(s, row.week);
    if (!yearSeen.has(year)) {
      yearSeen.add(year);
      years.push(year);
    }
  }
  years.sort((a, b) => b - a);
  if (view.year && !yearSeen.has(Number(view.year))) {
    view.year = "";
    view.quarter = "";
  }
  const win = periodWindow(s, view);
  const q = view.query.trim().toLowerCase();
  const matched = [];
  for (let i = 0; i < decorated.length; i++) {
    const row = decorated[i];
    if (!rowInWindow(s, row, win, view)) continue;
    if (view.category !== "all" && row.category !== view.category) continue;
    if (view.project !== "all" && row.project !== view.project) continue;
    if (view.flow === "in" && !(row.amount > 0)) continue;
    if (view.flow === "out" && !(row.amount < 0)) continue;
    if (q && !row.searchText.includes(q)) continue;
    matched.push(row);
  }
  matched.sort((a, b) => compareRows(a, b, view.sort, view.dir));
  const totals = totalsOf(matched);

  const groups = [];
  if (view.group === "none") {
    groups.push({ key: "all", label: "", rows: matched, totals });
  } else {
    const map = new Map();
    for (const row of matched) {
      const key = groupKey(row, view.group);
      let g = map.get(key);
      if (!g) {
        g = { key, label: groupLabel(row, view.group), rows: [] };
        map.set(key, g);
        groups.push(g);
      }
      g.rows.push(row);
    }
    if (view.group === "month") {
      groups.sort((a, b) => (view.dir === "asc" && view.sort === "date" ? a.key.localeCompare(b.key) : b.key.localeCompare(a.key)));
    } else {
      groups.sort((a, b) => a.label.localeCompare(b.label));
    }
    for (const g of groups) g.totals = totalsOf(g.rows);
  }

  const ordered = [];
  for (const g of groups) {
    for (let i = 0; i < g.rows.length; i++) {
      ordered.push({
        row: g.rows[i],
        group: g,
        lastInGroup: i === g.rows.length - 1,
      });
    }
  }

  const pageSize = LEDGER_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(matched.length / pageSize) || 1);
  const page = Math.min(totalPages, view.page);
  const start = (page - 1) * pageSize;
  const pageEntries = ordered.slice(start, start + pageSize);
  const pageItems = [];
  if (view.group === "none") {
    for (const item of pageEntries) pageItems.push({ kind: "row", row: item.row });
  } else {
    let lastKey = null;
    for (const item of pageEntries) {
      if (item.group.key !== lastKey) {
        pageItems.push({ kind: "group", group: item.group });
        lastKey = item.group.key;
      }
      pageItems.push({ kind: "row", row: item.row, group: item.group });
      if (item.lastInGroup) pageItems.push({ kind: "subtotal", group: item.group });
    }
  }

  const projects = [];
  const seen = new Set();
  for (const row of decorated) {
    if (!seen.has(row.project)) {
      seen.add(row.project);
      projects.push(row.project);
    }
  }
  projects.sort((a, b) => a.localeCompare(b));

  return {
    view: { ...view, page },
    matched,
    groups,
    totals,
    pageItems,
    page,
    totalPages,
    pageSize,
    start,
    projects,
    years,
    categories: presentCategories,
    window: win,
    ledgerCount: decorated.length,
    filtersOn:
      Boolean(q) ||
      view.category !== "all" ||
      view.project !== "all" ||
      view.flow !== "all" ||
      view.period !== "all" ||
      Boolean(view.year),
  };
}

export function ledgerSum(s) {
  let n = 0;
  for (const row of s.ledger || []) n += Number(row?.[2]) || 0;
  return n;
}

function option(esc, value, label, selected) {
  return (
    '<option value="' +
    esc(value) +
    '"' +
    (String(selected) === String(value) ? " selected" : "") +
    ">" +
    esc(label) +
    "</option>"
  );
}

function sortButton(label, key, view, btn) {
  const active = view.sort === key;
  const arrow = active ? (view.dir === "asc" ? " ↑" : " ↓") : "";
  return btn(label + arrow, "ledgerSort", key, active ? "selected" : "");
}

function amountCell(amount, esc) {
  const cls = amount > 0 ? "ledger-in" : amount < 0 ? "ledger-out" : "ledger-zero";
  return '<span class="' + cls + '">' + esc(signedExact(amount)) + "</span>";
}

function projectCell(s, row, h) {
  const { esc, filmLink } = h;
  if (row.filmId && filmLink) {
    const film = filmById(s, row.filmId);
    if (film) return filmLink(film);
  }
  return esc(row.project);
}

export function ledgerPanel(s, rawView, h) {
  const { panel, btn, esc } = h;
  const result = queryLedger(s, rawView);
  const view = result.view;
  const exactMoney = (n) => signedExact(n);

  const categoryOpts =
    option(esc, "all", "All categories", view.category) +
    result.categories.map((c) => option(esc, c, c, view.category)).join("");
  const projectOpts =
    option(esc, "all", "All projects", view.project) +
    result.projects.map((p) => option(esc, p, p, view.project)).join("");
  const flowOpts =
    option(esc, "all", "All money", view.flow) +
    option(esc, "in", "Money in", view.flow) +
    option(esc, "out", "Money out", view.flow);
  const groupOpts =
    option(esc, "none", "No grouping", view.group) +
    option(esc, "month", "Month", view.group) +
    option(esc, "category", "Category", view.group) +
    option(esc, "project", "Project", view.group);

  const yearOpts =
    option(esc, "", "Any year", view.year) +
    result.years.map((y) => option(esc, String(y), String(y), view.year)).join("");
  const quarterOpts =
    option(esc, "", "Any quarter", view.quarter) +
    LEDGER_QUARTERS.map((q) => option(esc, q, "Q" + q, view.quarter)).join("");

  const periodBtn = (id, label) =>
    btn(label, "ledgerPeriod", id, !view.year && view.period === id ? "selected" : "");

  const controls =
    '<div class="ledger-toolbar" data-ledger-toolbar>' +
    '<div class="ledger-toolbar-row">' +
    '<label>Search<input type="search" name="ledgerQuery" value="' +
    esc(view.query) +
    '" placeholder="Account or project" autocomplete="off"></label>' +
    '<label>Category<select name="ledgerCategory">' +
    categoryOpts +
    "</select></label>" +
    '<label>Project<select name="ledgerProject">' +
    projectOpts +
    "</select></label>" +
    '<label>Flow<select name="ledgerFlow">' +
    flowOpts +
    "</select></label>" +
    '<label>Group<select name="ledgerGroup">' +
    groupOpts +
    "</select></label>" +
    '<label class="ledger-sort-narrow">Sort<select name="ledgerSortField">' +
    option(esc, "date", "Date", view.sort) +
    option(esc, "account", "Account", view.sort) +
    option(esc, "category", "Category", view.sort) +
    option(esc, "project", "Project", view.sort) +
    option(esc, "amount", "Amount", view.sort) +
    "</select></label>" +
    '<label class="ledger-sort-narrow">Direction<select name="ledgerSortDir">' +
    option(esc, "desc", "Descending", view.dir) +
    option(esc, "asc", "Ascending", view.dir) +
    "</select></label>" +
    "</div>" +
    '<div class="ledger-toolbar-row">' +
    '<div class="ledger-period-btns">' +
    LEDGER_PERIOD_BUTTONS.map(([id, label]) => periodBtn(id, label)).join("") +
    "</div>" +
    '<label>Year<select name="ledgerYear">' +
    yearOpts +
    "</select></label>" +
    '<label>Quarter<select name="ledgerQuarter"' +
    (view.year ? "" : " disabled") +
    ">" +
    quarterOpts +
    "</select></label>" +
    btn("Clear Filters", "ledgerClear", "") +
    '<span class="ledger-match-count">' +
    result.totals.count +
    (result.totals.count === 1 ? " entry matches" : " entries match") +
    "</span>" +
    "</div></div>";

  const totals =
    '<div class="ledger-totals" data-ledger-totals>' +
    "<div><small>Money In</small><b class=\"ledger-in\">" +
    esc(exactMoney(result.totals.moneyIn)) +
    "</b></div>" +
    "<div><small>Money Out</small><b class=\"ledger-out\">" +
    esc(result.totals.moneyOut ? "-" + formatExact(result.totals.moneyOut).replace(/^-/, "") : "$0") +
    "</b></div>" +
    "<div><small>Net</small><b class=\"" +
    (result.totals.net > 0 ? "ledger-in" : result.totals.net < 0 ? "ledger-out" : "") +
    '">' +
    esc(exactMoney(result.totals.net)) +
    "</b></div></div>";

  let tableHtml;
  if (!result.ledgerCount) {
    tableHtml = '<p class="ledger-empty" data-ledger-empty>No ledger entries yet.</p>';
  } else if (!result.totals.count) {
    tableHtml = '<p class="ledger-empty" data-ledger-empty>No entries match these filters.</p>';
  } else {
    const head =
      "<thead><tr>" +
      "<th>" +
      sortButton("Date", "date", view, btn) +
      "</th><th>" +
      sortButton("Account", "account", view, btn) +
      "</th><th>" +
      sortButton("Category", "category", view, btn) +
      "</th><th>" +
      sortButton("Project", "project", view, btn) +
      "</th><th>" +
      sortButton("Amount", "amount", view, btn) +
      "</th></tr></thead>";
    const body = result.pageItems
      .map((item) => {
        if (item.kind === "group") {
          return (
            '<tr class="ledger-group-row"><td colspan="5">' +
            esc(item.group.label) +
            " · " +
            item.group.totals.count +
            (item.group.totals.count === 1 ? " entry" : " entries") +
            "</td></tr>"
          );
        }
        if (item.kind === "subtotal") {
          const t = item.group.totals;
          return (
            '<tr class="ledger-subtotal-row"><td colspan="4">Subtotal · ' +
            esc(item.group.label) +
            '</td><td class="ledger-amount">' +
            amountCell(t.net, esc) +
            "</td></tr>"
          );
        }
        const row = item.row;
        return (
          "<tr>" +
          '<td data-label="Date">' +
          esc(row.dateLabel) +
          "</td>" +
          '<td data-label="Account">' +
          esc(row.account) +
          "</td>" +
          '<td data-label="Category">' +
          esc(row.category) +
          "</td>" +
          '<td data-label="Project">' +
          projectCell(s, row, h) +
          "</td>" +
          '<td class="ledger-amount" data-label="Amount">' +
          amountCell(row.amount, esc) +
          "</td></tr>"
        );
      })
      .join("");
    tableHtml =
      '<div class="scroll ledger-table-wrap"><table class="ledger-table">' +
      head +
      "<tbody>" +
      body +
      "</tbody></table></div>";
  }

  const shownStart = result.totals.count ? result.start + 1 : 0;
  const shownEnd = result.totals.count ? Math.min(result.totals.count, result.start + result.pageSize) : 0;
  const pager =
    '<div class="ledger-pager"><span>' +
    (result.totals.count
      ? "Showing " + shownStart + "–" + shownEnd + " of " + result.totals.count + " · Page " + result.page + " of " + result.totalPages
      : result.ledgerCount
        ? "0 entries match"
        : "No transactions yet.") +
    "</span><div>" +
    (result.page > 1 ? btn("Previous", "ledgerPage", result.page - 1) : '<button type="button" disabled>Previous</button>') +
    (result.page < result.totalPages
      ? btn("Next", "ledgerPage", result.page + 1)
      : '<button type="button" disabled>Next</button>') +
    "</div></div>";

  return panel("Ledger", controls + totals + tableHtml + pager);
}
