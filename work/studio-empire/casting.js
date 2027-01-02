import { sum } from "./world.js";
import { presidentPerson, filmFounderRoles } from "./career.js";
import { roleSkill, genreAffinityBonus } from "./talent.js";

// Resolve any cast id (NPC id or the President "PLAYER") to a person-like object.
// Returns null for missing / unmatched ids so callers never read properties of undefined.
export function castPerson(s, id) {
  if (id === "PLAYER") {
    const p = presidentPerson(s);
    return { ...p, skill: p.acting };
  }
  const p = id != null ? s.people?.[id] ?? null : null;
  if (!p) return null;
  return { ...p, skill: roleSkill(p, "Actor") };
}

// Display name for any cast id, safe for the President and for stale/missing ids.
export function castPersonName(s, id) {
  if (id === "PLAYER") return (s?.producer || "President") + " (President)";
  return (id != null && s?.people?.[id]?.name) || "Unknown";
}

// True when the President is credited as Actor or Cameo on this production.
export function presidentActsIn(f) {
  if (!f || f.company != null) return false;
  const roles = filmFounderRoles(f);
  return roles.includes("Actor") || roles.includes("Cameo");
}

// Cast role the President takes when credited on screen.
export function presidentCastRole(f) {
  const roles = filmFounderRoles(f);
  const fc = f?.founderCastEntry;
  if (roles.includes("Actor")) return fc?.role === "Cameo" ? "Supporting" : fc?.role || "Supporting";
  return "Cameo";
}

// Repair saved productions where the President is credited as Actor / Cameo but the
// founder cast record is missing or malformed (older or partially written saves),
// so the President is resolved into the cast everywhere.
export function repairFounderCast(s) {
  if (!s || !Array.isArray(s.films)) return s;
  for (const f of s.films) {
    if (!f || f.company != null) continue;
    if (!presidentActsIn(f)) continue;
    const roles = filmFounderRoles(f);
    const name = s.producer || "President";
    const fc = f.founderCastEntry;
    if (!fc || typeof fc !== "object") {
      f.founderCastEntry = {
        id: "PLAYER",
        isPlayer: true,
        name,
        role: roles.includes("Actor") ? "Lead" : "Cameo",
        character: roles.includes("Actor") ? name : name + " (Cameo)",
      };
    } else {
      fc.id = "PLAYER";
      fc.isPlayer = true;
      if (!fc.name) fc.name = name;
      if (!fc.role) fc.role = roles.includes("Actor") ? "Lead" : "Cameo";
    }
    // Drop unmatched cast ids (undefined / null holes) saved by older builds.
    if (Array.isArray(f.cast) && f.cast.length > 1) {
      const keep = [];
      const meta = [];
      for (let i = 1; i < f.cast.length; i++) {
        const id = f.cast[i];
        if (id === "PLAYER" || (id != null && s.people?.[id])) {
          keep.push(id);
          meta.push(f.castMeta?.[i - 1] ?? null);
        }
      }
      if (keep.length !== f.cast.length - 1) {
        f.cast = [f.cast[0], ...keep];
        if (Array.isArray(f.castMeta)) f.castMeta = meta.map((m) => m || { role: "Supporting", character: "" });
      }
    }
  }
  return s;
}

// The President acting on screen (credited Actor or Cameo) joins the cast pool.
function withFounderEntry(f, entries) {
  const fc = f?.founderCastEntry;
  // Accept the founder record when it is flagged as the player or carries the PLAYER id,
  // and also when the President is credited Actor / Cameo but the record was never saved.
  const hasRecord = fc && typeof fc === "object" && (fc.isPlayer || fc.id === "PLAYER");
  if (!hasRecord && !presidentActsIn(f)) return entries;
  if (entries.some((e) => e.id === "PLAYER")) return entries;
  const role = presidentCastRole(f);
  return [...entries, { slot: 99, id: "PLAYER", role, character: (hasRecord && fc.character) || "", characterId: null, founder: true }];
}

export const MAX_CAST = 30;
export const CAST_ROLES = ["Lead", "Supporting", "Cameo"];

const POP_WEIGHTS = [
  1.0, 1.0, 0.4, 0.25, 0.16, 0.1, 0.07, 0.05, 0.03, 0.02,
  // Slots 11-20: gentle diminishing tail so deep ensemble casts add depth
  // without breaking box-office balance (max tail contribution: 0.106 * pop).
  0.02, 0.015, 0.015, 0.01, 0.01, 0.01, 0.008, 0.008, 0.005, 0.005,
  // Slots 21-30: continue the same geometric taper from slot 11 (0.02) to
  // slot 20 (0.005), about 0.857 per slot (max extra contribution: 0.0236 * pop).
  0.0043, 0.0037, 0.0031, 0.0027, 0.0023, 0.002, 0.0017, 0.0015, 0.0012, 0.0011,
];
export { POP_WEIGHTS };

export function normalizeRole(role, index = 0) {
  if (CAST_ROLES.includes(role)) return role;
  return index === 0 ? "Lead" : "Supporting";
}

function cleanText(value) {
  return String(value ?? "")
    .trim()
    .slice(0, 60);
}

/**
 * Normalize casting input from either:
 * 1) Structured array (or JSON string) in d.cast
 * 2) Indexed form fields actor_1..actor_MAX_CAST / role_1..role_MAX_CAST / character_1..character_MAX_CAST / characterId_1..characterId_MAX_CAST
 * 3) Legacy { lead, support } fields
 * Empty optional slots are stripped cleanly.
 */
export function parseCastInput(d = {}) {
  let raw = null;
  if (Array.isArray(d.cast)) {
    raw = d.cast;
  } else if (typeof d.cast === "string" && d.cast.trim()) {
    try {
      const parsed = JSON.parse(d.cast);
      if (Array.isArray(parsed)) raw = parsed;
    } catch {
      raw = null;
    }
  }
  if (!raw) {
    const indexed = [];
    let hasIndexed = false;
    for (let i = 1; i <= MAX_CAST; i++) {
      const key = "actor_" + i;
      if (key in d || "role_" + i in d || "character_" + i in d) {
        hasIndexed = true;
        indexed.push({
          actor: d[key],
          role: d["role_" + i],
          character: d["character_" + i],
          characterId: d["characterId_" + i],
        });
      }
    }
    if (hasIndexed) {
      raw = indexed;
    } else {
      raw = [];
      if (d.lead !== undefined && d.lead !== "" && d.lead !== null) {
        raw.push({
          actor: d.lead,
          role: d.leadRole || "Lead",
          character: d.leadCharacter || "",
          characterId: d.leadCharacterId,
        });
      }
      if (d.support !== undefined && d.support !== "" && d.support !== null) {
        raw.push({
          actor: d.support,
          role: d.supportRole || "Supporting",
          character: d.supportCharacter || "",
          characterId: d.supportCharacterId,
        });
      }
    }
  }
  const out = [];
  for (const item of raw) {
    if (item == null) continue;
    const actorVal =
      typeof item === "object" ? (item.actor ?? item.id ?? item.person) : item;
    if (actorVal === "" || actorVal === null || actorVal === undefined)
      continue;
    // The President can be cast in a slot (value "PLAYER") when credited Actor / Cameo.
    const actorId = actorVal === "PLAYER" ? "PLAYER" : +actorVal;
    if (actorId !== "PLAYER" && !Number.isInteger(actorId)) continue;
    const idx = out.length;
    const role = normalizeRole(
      typeof item === "object" ? item.role : undefined,
      idx,
    );
    const character = cleanText(typeof item === "object" ? item.character : "");
    const cidRaw =
      typeof item === "object" ? item.characterId : undefined;
    const characterId =
      cidRaw !== undefined && cidRaw !== "" && cidRaw !== null && +cidRaw > 0
        ? +cidRaw
        : null;
    out.push({
      slot: idx + 1,
      actor: actorId,
      role,
      character,
      ...(characterId ? { characterId } : {}),
    });
  }
  return out;
}

/**
 * Return normalized actor entries for any film (player film with or without
 * f.castMeta, or rival film using f.crew).
 * Slot is 1-based to match f.cast[slot] and agreements.js slot indices.
 */
export function castEntries(f) {
  if (!f) return withFounderEntry(f, []);
  if (Array.isArray(f.cast) && f.cast.length > 1) {
    const out = [];
    for (let i = 1; i < f.cast.length; i++) {
      const meta = f.castMeta?.[i - 1];
      out.push({
        slot: i,
        id: f.cast[i],
        role: normalizeRole(meta?.role, i - 1),
        character: meta?.character || "",
        characterId: meta?.characterId ?? null,
      });
    }
    return withFounderEntry(f, out);
  }
  if (Array.isArray(f.crew) && f.crew.length > 2) {
    const out = [];
    for (let i = 2; i < f.crew.length; i++) {
      const idx = i - 2;
      out.push({
        slot: idx + 1,
        id: f.crew[i],
        role: idx === 0 ? "Lead" : "Supporting",
        character: "",
        characterId: null,
      });
    }
    return withFounderEntry(f, out);
  }
  return withFounderEntry(f, []);
}

/**
 * Diminishing-returns cast popularity score on the legacy 2-actor scale (0..200 baseline).
 * - Legacy 2-actor [Lead, Supporting] film: exact parity (a.pop + b.pop).
 * - Single-actor solo vehicle: 1.45x solo pop (fair solo viability, below dual-star ceiling).
 * - 3..MAX_CAST actor ensembles: diminishing marginal weights + soft cap above 200 so
 *   stacking 10 stars never guarantees a record-breaking hit on its own.
 */
export function castPopularity(s, f) {
  const entries = castEntries(f);
  if (!entries.length) return 100;
  const values = entries.map((e) => {
    const p = castPerson(s, e.id);
    const pop = p?.pop ?? 50;
    const roleMult = e.role === "Cameo" ? 0.35 : 1.0;
    return pop * roleMult;
  });
  const weighted = [...values].sort((a, b) => b - a);
  if (weighted.length === 1) return weighted[0] * 1.45;
  // Preserve previous scores for rival crews and for films with up to 20 cast slots
  // plus a separately credited President.
  const playerCastSize =
    Array.isArray(f.cast) && f.cast.length > 1 ? f.cast.length - 1 : 0;
  const preservePrevious = playerCastSize <= 20;
  let raw = 0;
  for (let i = 0; i < weighted.length; i++) {
    const weight =
      preservePrevious && i >= 20
        ? 0.02
        : (POP_WEIGHTS[i] ?? POP_WEIGHTS[POP_WEIGHTS.length - 1] * 0.857);
    raw += weighted[i] * weight;
  }
  // A separately credited President retains the score reached with earlier actors,
  // so expanding past 20 actors never lowers popularity while the legacy extra
  // contribution is overtaken by the new tapering tail.
  if (playerCastSize > 20 && entries[entries.length - 1].founder) {
    for (let n = 20; n < playerCastSize; n++) {
      const prefix = [...values.slice(0, n), values[values.length - 1]].sort(
        (a, b) => b - a,
      );
      let prefixRaw = 0;
      for (let i = 0; i < prefix.length; i++) {
        const weight =
          n === 20 && i >= 20
            ? 0.02
            : (POP_WEIGHTS[i] ?? POP_WEIGHTS[POP_WEIGHTS.length - 1] * 0.857);
        prefixRaw += prefix[i] * weight;
      }
      raw = Math.max(raw, prefixRaw);
    }
  }
  if (weighted.length === 2) return raw;
  // Soft-cap ensemble pop above 200 and hard-cap at 245 (+22.5% max over 200 baseline).
  const capped = raw <= 200 ? raw : 200 + (raw - 200) * 0.4;
  return Math.min(245, capped);
}

/**
 * Acting quality & genre suitability for variable cast sizes (1..MAX_CAST).
 * Exact parity with legacy 2-actor films:
 *   skillScore = 0.16 * (a.skill + b.skill)
 *   fitScore   = genreFit(a, f) + genreFit(b, f)
 */
export function castActingScore(s, f, genreFit) {
  const entries = castEntries(f);
  if (!entries.length) return { skillScore: 16, fitScore: 0 };
  if (entries.length === 2 && entries[0].role !== "Cameo" && entries[1].role !== "Cameo") {
    const a = castPerson(s, entries[0].id);
    const b = castPerson(s, entries[1].id);
    return {
      skillScore: 0.16 * ((a?.skill ?? 50) + (b?.skill ?? 50)),
      fitScore: genreAffinityBonus(
        0.16 * ((a?.skill ?? 50) + (b?.skill ?? 50)),
        (Math.max(0, genreFit(a, f)) + Math.max(0, genreFit(b, f))) / 2,
      ),
    };
  }
  let weightSum = 0;
  let skillSum = 0;
  let fitSum = 0;
  for (const e of entries) {
    const p = castPerson(s, e.id);
    if (!p) continue;
    const w = e.role === "Lead" ? 1.0 : e.role === "Supporting" ? 0.75 : 0.25;
    weightSum += w;
    skillSum += (p.skill ?? 50) * w;
    fitSum += genreFit(p, f) * w;
  }
  if (!weightSum) return { skillScore: 16, fitScore: 0 };
  const avgSkill = skillSum / weightSum;
  const avgFit = fitSum / weightSum;
  // Modest diminishing depth bonus for well-acted ensembles (>2 non-cameo actors), capped at +2.5.
  const substantive = entries.filter((e) => e.role !== "Cameo").length;
  const depthBonus =
    substantive > 2
      ? Math.min(2.5, Math.log2(substantive - 1) * ((avgSkill - 50) / 40))
      : 0;
  return {
    skillScore: 0.32 * avgSkill + Math.max(0, depthBonus),
    fitScore: genreAffinityBonus(0.32 * avgSkill + Math.max(0, depthBonus), Math.max(0, avgFit)),
  };
}

/**
 * Ensemble chemistry from pairwise collaboration ties.
 * Exact parity for 2-actor films; averages all actor pairs for 3..MAX_CAST actors;
 * solo baseline for 1-actor films.
 */
export function castChemistry(s, actorIds, rollFn) {
  const base = rollFn(s, 31) - 15;
  if (!actorIds || actorIds.length < 2) return base;
  let totalTie = 0;
  let pairs = 0;
  for (let i = 0; i < actorIds.length; i++) {
    for (let j = i + 1; j < actorIds.length; j++) {
      const key =
        actorIds[i] < actorIds[j]
          ? actorIds[i] + "-" + actorIds[j]
          : actorIds[j] + "-" + actorIds[i];
      totalTie += s.ties?.[key] ?? 50;
      pairs++;
    }
  }
  const avgTie = pairs ? totalTie / pairs : 50;
  return base + (avgTie - 50) / 6;
}

/**
 * Reliability incident factor normalized to the 3-person (1 director + 2 actors) baseline.
 * Prevents negative values on larger ensembles and adds slight coordination friction.
 */
export function castIncidentFactor(castPeople) {
  if (!castPeople.length) return 0;
  const avgReliable = sum(castPeople, (x) => x?.reliable ?? 50) / castPeople.length;
  const coordination = Math.max(0, castPeople.length - 3) * 3;
  return Math.max(0, 310 - 3 * avgReliable + coordination);
}
