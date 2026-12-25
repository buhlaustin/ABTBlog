// Franchise lifecycle helpers: safe soft-delete for unused franchises and
// Archive/Restore for retired ones.
//
// INVARIANT: films, TV series, agreements, characters, universes, plans and IP
// reference franchises by their index in s.brands (s.brands[id]). Never splice
// an element out of s.brands. Deletion only flags b.deleted = true.

const sameId = (a, b) => a != null && a !== "" && Number(a) === Number(b);

export const isDeletedBrand = (b) => Boolean(b && b.deleted);
export const isArchivedBrand = (b) => Boolean(b && b.archived && !b.deleted);

// Visible anywhere a franchise is listed (includes archived, excludes deleted).
export const isListedBrand = (b) => Boolean(b) && !b.deleted;

// Offered in creation / attach dropdowns (excludes deleted and archived).
export const isSelectableBrand = (b) => Boolean(b) && !b.deleted && !b.archived;

export function listedBrands(s) {
  return (s?.brands || []).filter(isListedBrand);
}

export function selectableBrands(s) {
  return (s?.brands || []).filter(isSelectableBrand);
}

// Dropdown options [[id, title]], keeping the current selection visible even
// when it is archived so editing an existing record never silently reassigns it.
export function brandOptions(s, current = null) {
  return (s?.brands || [])
    .filter((b) => isSelectableBrand(b) || (current != null && current !== "" && sameId(b.id, current) && isListedBrand(b)))
    .map((b) => [b.id, b.title + (b.archived ? " (archived)" : "")]);
}

export function brandIsDeleted(s, id) {
  if (id == null || id === "") return false;
  return isDeletedBrand(s?.brands?.[+id]);
}

function filmRefsBrand(f, id) {
  if (!f) return false;
  return (
    (Array.isArray(f.brands) && f.brands.some((b) => sameId(b, id))) ||
    sameId(f.primaryBrand, id) ||
    (Array.isArray(f.participatingBrands) && f.participatingBrands.some((b) => sameId(b, id))) ||
    (Array.isArray(f.guestBrands) && f.guestBrands.some((b) => sameId(b, id)))
  );
}

function tvSeriesList(s) {
  const out = [];
  if (Array.isArray(s?.television?.series)) out.push(...s.television.series);
  if (Array.isArray(s?.tv?.series)) out.push(...s.tv.series);
  return out;
}

const OPEN_AGREEMENT = new Set(["Active", "Proposed", "Under negotiation"]);

export function franchiseUsage(s, id) {
  const films = (s.films || []).filter((f) => filmRefsBrand(f, id)).length;
  const tv = tvSeriesList(s).filter(
    (show) => show && (sameId(show.brandId, id) || sameId(show.brand, id)),
  ).length;
  const agreements = (s.agreements || []).filter(
    (a) => a && sameId(a.brand, id) && OPEN_AGREEMENT.has(a.status),
  ).length;
  const roadmap = (s.plans || []).filter(
    (r) =>
      r &&
      (sameId(r.brand, id) ||
        (Array.isArray(r.participatingBrands) && r.participatingBrands.some((b) => sameId(b, id)))),
  ).length;
  return { films, tv, agreements, roadmap };
}

export function franchiseDeleteBlockers(s, id) {
  const u = franchiseUsage(s, id);
  const reasons = [];
  if (u.films) reasons.push(u.films + " film" + (u.films === 1 ? "" : "s"));
  if (u.tv) reasons.push(u.tv + " linked TV series");
  if (u.agreements) reasons.push(u.agreements + " active talent agreement" + (u.agreements === 1 ? "" : "s"));
  if (u.roadmap) reasons.push(u.roadmap + " roadmap slot" + (u.roadmap === 1 ? "" : "s"));
  return reasons;
}

export function canDeleteBrand(s, id) {
  const b = s?.brands?.[+id];
  return Boolean(b) && !b.deleted && franchiseDeleteBlockers(s, id).length === 0;
}

export const DELETE_BLOCKED_MESSAGE =
  "Cannot delete a franchise with films, linked TV series, active agreements, or roadmap slots — archive it instead.";

function checkBrand(cond, msg) {
  if (!cond) throw Error(msg);
}

// Guard for actions that target a franchise. Deleted franchises are always
// rejected; archived ones are rejected for new assignments unless the record
// already points at that franchise (opts.current).
export function assertBrandTargetable(s, id, opts = {}) {
  if (id == null || id === "") return;
  const b = s?.brands?.[+id];
  if (!b) return; // existing validation reports unknown franchises
  checkBrand(!b.deleted, "That franchise was deleted. Choose another franchise.");
  if (opts.allowArchived) return;
  if (opts.current != null && opts.current !== "" && sameId(opts.current, id)) return;
  checkBrand(!b.archived, (b.title || "That franchise") + " is archived. Restore it from the Franchises page first.");
}

function detachIpLinks(s, id) {
  let detached = 0;
  const lists = [s?.empire?.ips, s?.ips, s?.empire?.rights];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const x of list) {
      if (x && sameId(x.brand, id)) {
        x.brand = null;
        detached++;
      }
    }
  }
  const entries = s?.ipPortfolio?.entries;
  if (Array.isArray(entries)) {
    for (const e of entries) {
      if (e && sameId(e.brandId, id)) {
        e.brandId = null;
        detached++;
      }
    }
  }
  return detached;
}

export function deleteBrand(s, id) {
  const b = s?.brands?.[+id];
  checkBrand(b, "Select a valid franchise");
  checkBrand(!b.deleted, "That franchise is already deleted.");
  const blockers = franchiseDeleteBlockers(s, id);
  checkBrand(!blockers.length, DELETE_BLOCKED_MESSAGE + " (" + b.title + " has " + blockers.join(", ") + ".)");
  b.deleted = true;
  b.deletedWeek = s.week ?? 0;
  b.archived = false;
  b.universe = null;
  detachIpLinks(s, +id);
  return b;
}

export function archiveBrand(s, id) {
  const b = s?.brands?.[+id];
  checkBrand(b && !b.deleted, "Select a valid franchise");
  b.archived = true;
  return b;
}

export function restoreBrand(s, id) {
  const b = s?.brands?.[+id];
  checkBrand(b && !b.deleted, "Select a valid franchise");
  b.archived = false;
  return b;
}

// Older saves have no flags; treat missing as false.
export function normalizeBrandFlags(s) {
  for (const b of s?.brands || []) {
    if (!b) continue;
    b.deleted = Boolean(b.deleted);
    b.archived = Boolean(b.archived) && !b.deleted;
  }
  return s;
}
