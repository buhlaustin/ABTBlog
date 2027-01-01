// Optional co-directors sit beside the lead director (f.cast[0]) and never enter f.cast.
export const CO_DIRECTOR_SLOT = -2;

export function filmDirectorIds(f) {
  const ids = [];
  const lead = f?.cast?.[0];
  if (lead != null && lead !== "") ids.push(lead);
  const co = f?.coDirector;
  if (co != null && co !== "" && String(co) !== String(lead)) ids.push(co);
  return ids;
}

export function directorName(s, id) {
  if (id === "PLAYER") return s?.producer || "President";
  if (id == null || id === "") return "";
  return s?.people?.[id]?.name || "";
}

export function directedByText(s, f) {
  const names = filmDirectorIds(f)
    .map((id) => directorName(s, id))
    .filter(Boolean);
  if (!names.length) return "";
  return "Directed by " + names.join(" & ");
}

export function directorCreditLabel(s, f) {
  const names = filmDirectorIds(f)
    .map((id) => directorName(s, id))
    .filter(Boolean);
  return names.join(" & ");
}

// Small lift when the co-director is stronger than the lead. Never negative, capped at +2.
export function coDirectorQualityLift(leadSkill, coSkill) {
  if (leadSkill == null || coSkill == null) return 0;
  const lead = Number(leadSkill);
  const co = Number(coSkill);
  if (!Number.isFinite(lead) || !Number.isFinite(co)) return 0;
  return Math.min(2, Math.max(0, (co - lead) * 0.15));
}

export function isFilmDirector(f, personId) {
  if (!f || personId == null) return false;
  return f.cast?.[0] === personId || f.coDirector === personId;
}
