// Sum of current IP Marketplace buyout prices for real-world rights a company
// (and, for a parent flagship, its subsidiaries) still holds. Amounts in $K.

import {
  eligibleRealRights,
  marketplaceBuyoutPrice,
  marketYear,
  realWorldTimeline,
} from "./ip-market.js";
import { parentAtDate, simDate, studioDisplayName } from "./history.js";

const PARENT_FLAGSHIP = {
  "The Walt Disney Company": "Walt Disney Pictures",
  "Comcast / NBCUniversal": "Universal Pictures",
  "Time Warner": "Warner Bros. Pictures",
  WarnerMedia: "Warner Bros. Pictures",
  "Warner Bros. Discovery": "Warner Bros. Pictures",
  "Sony Corporation": "Columbia Pictures",
  Viacom: "Paramount Pictures",
  ViacomCBS: "Paramount Pictures",
  "Paramount Global": "Paramount Pictures",
  "21st Century Fox": "20th Century Studios",
  "Amazon MGM Studios": "Metro-Goldwyn-Mayer",
};

// Label and alias tokens used to match marketplace holders to rival studios.
const COMPANY_ALIASES = {
  "Walt Disney Pictures": ["disney", "walt disney", "walt disney pictures", "disney television animation"],
  "Marvel Studios": ["marvel", "marvel studios", "marvel entertainment"],
  "Pixar Animation Studios": ["pixar", "pixar animation studios"],
  Lucasfilm: ["lucasfilm", "lucasfilm ltd"],
  "20th Century Studios": ["20th century studios", "20th century fox", "20th television", "20th century"],
  "Searchlight Pictures": ["searchlight pictures", "fox searchlight", "fox searchlight pictures", "searchlight"],
  "Universal Pictures": ["universal pictures", "universal", "nbcuniversal"],
  Illumination: ["illumination"],
  "DreamWorks Animation": ["dreamworks animation", "dreamworks"],
  "Focus Features": ["focus features"],
  "Warner Bros. Pictures": [
    "warner bros pictures",
    "warner bros",
    "warner brothers",
    "warner bros television",
    "warner bros animation",
    "dc",
    "dc comics",
  ],
  "New Line Cinema": ["new line cinema", "new line"],
  "Columbia Pictures": ["columbia pictures", "columbia", "sony pictures", "sony pictures television", "sony"],
  "Sony Pictures Animation": ["sony pictures animation"],
  "Paramount Pictures": ["paramount pictures", "paramount"],
  Lionsgate: ["lionsgate", "lionsgate television"],
  A24: ["a24"],
  "Metro-Goldwyn-Mayer": ["metro goldwyn mayer", "mgm", "mgm television", "amazon mgm studios", "united artists"],
  "Blumhouse Productions": ["blumhouse productions", "blumhouse"],
  Neon: ["neon"],
};

export function normalizeHolderName(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function aliasTokensForCompany(company, year, month) {
  const label = company?.label || "";
  const tokens = new Set();
  const add = (name) => {
    const n = normalizeHolderName(name);
    if (n) tokens.add(n);
  };
  add(label);
  add(studioDisplayName(label, year, month));
  for (const alias of COMPANY_ALIASES[label] || []) add(alias);
  return tokens;
}

function holderParts(holder) {
  return String(holder || "")
    .split(/[/,&]| and /i)
    .map(normalizeHolderName)
    .filter(Boolean);
}

export function holderMatchesCompany(holder, company, year = 2026, month = 1) {
  if (!company) return false;
  const aliases = aliasTokensForCompany(company, year, month);
  if (!aliases.size) return false;
  for (const part of holderParts(holder)) {
    if (aliases.has(part)) return true;
  }
  return false;
}

function listingKey(x) {
  return x?.realKey || normalizeHolderName(x?.title) || String(x?.id ?? "");
}

function isHeldByCompany(x) {
  if (!x || x.retired) return false;
  if (x.deal === "Purchase") return false;
  return true;
}

function marketplaceListings(s) {
  const live = (s.empire?.ips || []).filter((x) => x?.realWorld && !x.retired);
  if (live.length) return live;
  if (!realWorldTimeline(s)) return [];
  return eligibleRealRights(s).map((r) => ({
    realKey: r.key,
    title: r.title,
    holder: r.holder,
    published: r.year,
    realWorld: true,
    year: r.year,
    pop: r.pop,
    maturePrice: r.maturePrice,
    tier: r.tier,
  }));
}

export function companiesCoveredByStudioAcquisition(s, companyIndex) {
  const company = s.companies?.[companyIndex];
  if (!company) return [];
  const { year, month } = simDate(s);
  const covered = [company];
  const parent = company.acquired ? s.studio : parentAtDate(company.label, year, month);
  const flagship = PARENT_FLAGSHIP[parent];
  if (!flagship || flagship !== company.label) return covered;
  for (const other of s.companies || []) {
    if (!other || other === company || other.acquired) continue;
    if (parentAtDate(other.label, year, month) === parent) covered.push(other);
  }
  return covered;
}

function listingHeldByAny(s, listing, companies, year, month) {
  return companies.some((company) => holderMatchesCompany(listing.holder, company, year, month));
}

export function ownedMarketplaceIpBreakdown(s, companies) {
  const list = Array.isArray(companies) ? companies.filter(Boolean) : [companies].filter(Boolean);
  if (!list.length) return { totalK: 0, titles: [] };
  const { year, month } = simDate(s);
  const seen = new Set();
  const titles = [];
  let totalK = 0;
  for (const listing of marketplaceListings(s)) {
    if (!isHeldByCompany(listing)) continue;
    if (!listingHeldByAny(s, listing, list, year, month)) continue;
    const key = listingKey(listing);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const price = marketplaceBuyoutPrice(s, listing);
    if (!(price > 0)) continue;
    totalK += price;
    titles.push({ title: listing.title, holder: listing.holder, priceK: price, realKey: listing.realKey || null });
  }
  titles.sort((a, b) => b.priceK - a.priceK || String(a.title).localeCompare(b.title));
  return { totalK, titles };
}

export function ownedMarketplaceIpValue(s, companyOrIndex, opts = {}) {
  if (typeof companyOrIndex === "number") {
    const companies = opts.includeSubsidiaries === false
      ? [s.companies?.[companyOrIndex]].filter(Boolean)
      : companiesCoveredByStudioAcquisition(s, companyOrIndex);
    return ownedMarketplaceIpBreakdown(s, companies).totalK;
  }
  return ownedMarketplaceIpBreakdown(s, companyOrIndex).totalK;
}

export function ownedMarketplaceIpForStudio(s, companyIndex) {
  return ownedMarketplaceIpBreakdown(s, companiesCoveredByStudioAcquisition(s, companyIndex));
}

function catalogTitleKey(title) {
  return normalizeHolderName(title);
}

export function ownedMarketplaceIpForPublisher(s, cat) {
  if (!cat) return { totalK: 0, titles: [] };
  const { year, month } = simDate(s);
  const propKeys = new Set((cat.properties || []).map((p) => catalogTitleKey(p.title)).filter(Boolean));
  const publisherCompany = { label: cat.name };
  const seen = new Set();
  const titles = [];
  let totalK = 0;
  for (const listing of marketplaceListings(s)) {
    if (!isHeldByCompany(listing)) continue;
    const titleMatch = propKeys.has(catalogTitleKey(listing.title));
    const holderMatch = holderMatchesCompany(listing.holder, publisherCompany, year, month);
    if (!titleMatch && !holderMatch) continue;
    const key = listingKey(listing);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const price = marketplaceBuyoutPrice(s, listing);
    if (!(price > 0)) continue;
    totalK += price;
    titles.push({ title: listing.title, holder: listing.holder, priceK: price, realKey: listing.realKey || null });
  }
  titles.sort((a, b) => b.priceK - a.priceK || String(a.title).localeCompare(b.title));
  return { totalK, titles };
}
