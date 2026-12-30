// Acquisition-only festival buyers. These stay off s.companies so rival counts,
// rankings, IP bidding, and other studio systems keep the player's chosen slate.
// Stable ids are negative so they never collide with s.companies indices.

export const ACQUISITION_BUYER_ID_BASE = -101;

export const SPECIALTY_ACQUISITION_BUYERS = [
  { id: -101, label: "Sony Pictures Classics", prestige: 58, workingCapital: 150000 },
  { id: -102, label: "IFC Films", prestige: 46, workingCapital: 70000 },
  { id: -103, label: "Magnolia Pictures", prestige: 44, workingCapital: 65000 },
  { id: -104, label: "Roadside Attractions", prestige: 45, workingCapital: 72000 },
  { id: -105, label: "Mubi", prestige: 50, workingCapital: 80000 },
  { id: -106, label: "Bleecker Street", prestige: 47, workingCapital: 68000 },
  { id: -107, label: "Vertical", prestige: 43, workingCapital: 60000 },
];

export function isAcquisitionBuyerId(id) {
  return Number.isInteger(id) && id <= ACQUISITION_BUYER_ID_BASE;
}

export function isSpecialtyAcquisitionBuyer(label) {
  return SPECIALTY_ACQUISITION_BUYERS.some((row) => row.label === label);
}

export function ensureAcquisitionBuyers(s) {
  if (!s) return [];
  s.acquisitionBuyers = Array.isArray(s.acquisitionBuyers) ? s.acquisitionBuyers : [];
  for (const spec of SPECIALTY_ACQUISITION_BUYERS) {
    let row = s.acquisitionBuyers.find((buyer) => buyer?.id === spec.id || buyer?.label === spec.label);
    if (!row) {
      row = {
        id: spec.id,
        label: spec.label,
        prestige: spec.prestige,
        workingCapital: spec.workingCapital,
        capital: spec.workingCapital,
        gross: 0,
        brands: [],
        acquisitionOnly: true,
      };
      s.acquisitionBuyers.push(row);
    } else {
      row.id = spec.id;
      row.label = spec.label;
      row.prestige ??= spec.prestige;
      row.workingCapital ??= spec.workingCapital;
      row.capital ??= row.workingCapital;
      row.gross ??= 0;
      row.brands = Array.isArray(row.brands) ? row.brands : [];
      row.acquisitionOnly = true;
    }
  }
  return s.acquisitionBuyers;
}

export function resolveBuyer(s, id) {
  if (id == null || !s) return null;
  const index = Number(id);
  if (!Number.isInteger(index)) return null;
  if (index >= 0) return s.companies?.[index] || null;
  ensureAcquisitionBuyers(s);
  return (s.acquisitionBuyers || []).find((buyer) => buyer?.id === index) || null;
}

export function buyerLabel(s, filmOrId) {
  if (filmOrId && typeof filmOrId === "object") {
    if (filmOrId.company == null) return null;
    return resolveBuyer(s, filmOrId.company)?.label || filmOrId.buyer || filmOrId.sold || null;
  }
  return resolveBuyer(s, filmOrId)?.label || null;
}

export function migrateAcquisitionBuyers(s) {
  if (!s) return s;
  ensureAcquisitionBuyers(s);
  const leaked = [];
  s.companies = Array.isArray(s.companies) ? s.companies : [];
  for (let i = 0; i < s.companies.length; i++) {
    const company = s.companies[i];
    if (!company?.acquisitionOnly) continue;
    const spec = SPECIALTY_ACQUISITION_BUYERS.find((row) => row.label === company.label);
    if (!spec) continue;
    leaked.push({ from: i, to: spec.id });
  }
  if (!leaked.length) return s;
  const remap = new Map(leaked.map((row) => [row.from, row.to]));
  const rewrite = (value) => (remap.has(value) ? remap.get(value) : value);
  for (const film of s.films || []) {
    if (film?.indieSale?.company != null) film.indieSale.company = rewrite(film.indieSale.company);
    for (const bid of film?.indieAuction?.bids || []) {
      if (bid?.company != null) bid.company = rewrite(bid.company);
    }
  }
  for (const film of s.competition || []) {
    if (film?.company != null) film.company = rewrite(film.company);
  }
  for (const listing of s.markets || []) {
    if (listing?.soldCompany != null) listing.soldCompany = rewrite(listing.soldCompany);
  }
  s.companies = s.companies.filter((company) => !company?.acquisitionOnly || !SPECIALTY_ACQUISITION_BUYERS.some((row) => row.label === company.label));
  return s;
}
