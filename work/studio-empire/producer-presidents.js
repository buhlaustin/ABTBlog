import { TALENT_LIFESPAN } from "./talent-lifespan.js";

const key = (v) => String(v ?? "").trim().toLowerCase();
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const number = (v, fallback) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : fallback);

function interpolate(x, points) {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x0, y0] = points[i - 1];
    if (x <= x1) return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  }
  return points[points.length - 1][1];
}

// Producer scores are compressed near the top of the scale. Map them onto the
// same 56–97 range used by executive candidates.
const RATING_CURVE = [[0, 20], [60, 40], [83, 58], [98, 97], [100, 97]];
// Midpoints of the four subsidiary-president executive tiers.
const SALARY_CURVE = [[20, 600], [56, 760], [62, 792], [74, 1045], [84.5, 1342], [93.5, 1672], [97, 1672]];
const TIERS = [
  { min: 90, label: "Industry Heavyweight", eqMult: 1.55 },
  { min: 80, label: "Veteran Studio SVP", eqMult: 1.25 },
  { min: 69, label: "Established VP", eqMult: 1 },
  { min: 0, label: "Rising Indie Exec", eqMult: 0.75 },
];

export function isProducerPresidentSeat(seat) {
  return Boolean(seat?.producerPresident && seat.status !== "Departed");
}

export function seatedProducerPresidents(s) {
  const seats = s?.execSuite?.subsidiarySeats;
  if (!seats) return [];
  let found = null;
  for (const id of Object.keys(seats)) {
    const seat = seats[id];
    if (!isProducerPresidentSeat(seat)) continue;
    const sub = (s.corporate?.subsidiaries || []).find((x) => x && String(x.id) === String(id));
    if (sub?.active === false) continue;
    (found ??= []).push(seat);
  }
  return found || [];
}

// Rival principal photography begins up to 52 weeks before release (realestate.js).
const RIVAL_PRODUCTION_WEEKS = 52;

function matchesTenure(t, seat) {
  return (
    t.endWeek == null &&
    String(t.seatId) === String(seat.id) &&
    key(t.name) === key(seat.producerPresident.name)
  );
}

function addTenure(s, seat, subsidiaryId, knownFilmRange = true) {
  const ex = s.execSuite;
  const t = {
    seatId: seat.id ?? null,
    subsidiaryId: String(subsidiaryId),
    kind: seat.producerPresident.kind,
    id: seat.producerPresident.id,
    name: seat.producerPresident.name,
    startWeek: Number.isFinite(seat.contractStart) ? seat.contractStart : s.week || 0,
    endWeek: null,
  };
  if (knownFilmRange) t.startFilmIndex = (s.competition || []).length;
  (ex.producerPresidentTenures ??= []).push(t);
  return t;
}

export function startProducerPresidentTenure(s, seat) {
  if (!seat?.producerPresident) return;
  syncProducerPresidentTenures(s, seat);
  const ex = s.execSuite;
  if (!(ex.producerPresidentTenures || []).some((t) => matchesTenure(t, seat)))
    addTenure(s, seat, seat.subsidiaryId ?? String(seat.role || "").replace(/^sub:/, ""));
}

// Preserve the tenure of a producer who was already seated in a save without
// tenure history, but only when that producer leaves.
export function rememberDepartingProducerPresident(s, seat, subsidiaryId) {
  if (!seat?.producerPresident || !s.execSuite) return;
  const tenures = s.execSuite.producerPresidentTenures || [];
  if (!tenures.some((t) => matchesTenure(t, seat))) addTenure(s, seat, subsidiaryId, false);
}

function tenureEnd(s, t) {
  const subs = s.corporate?.subsidiaries || [];
  for (const sub of subs) {
    if (
      sub &&
      String(sub.id) === String(t.subsidiaryId) &&
      sub.active === false &&
      Number.isFinite(sub.foldedWeek) &&
      sub.foldedWeek >= t.startWeek
    )
      return sub.foldedWeek;
  }
  return s.week || 0;
}

export function syncProducerPresidentTenures(s, excludeSeat = null) {
  const tenures = s?.execSuite?.producerPresidentTenures;
  if (!tenures?.length || !tenures.some((t) => t.endWeek == null)) return;
  const seats = s.execSuite.subsidiarySeats || {};
  const active = [];
  for (const id of Object.keys(seats)) {
    const seat = seats[id];
    if (!isProducerPresidentSeat(seat) || seat === excludeSeat) continue;
    const sub = (s.corporate?.subsidiaries || []).find((x) => x && String(x.id) === String(id));
    if (sub?.active === false) continue;
    active.push({ id, seat });
  }
  for (const t of tenures) {
    if (t.endWeek != null) continue;
    const current = active.find((x) => matchesTenure(t, x.seat));
    if (current) {
      // A surviving president can move to another subsidiary in a merger.
      if (t.subsidiaryId !== String(current.id)) t.subsidiaryId = String(current.id);
      continue;
    }
    const sub = (s.corporate?.subsidiaries || []).find(
      (x) => x && String(x.id) === String(t.subsidiaryId),
    );
    // An inactive subsidiary ends the tenure when it became inactive.
    t.endWeek = sub?.active === false ? tenureEnd(s, t) : s.week || 0;
    t.endFilmIndex = (s.competition || []).length;
  }
}

function recordedRivalIndex(s, f) {
  if (!f || !Number.isInteger(f.id) || f.id >= 0) return -1;
  const i = -1 - f.id;
  const actual = s.competition?.[i];
  if (!actual) return -1;
  if (actual === f || (actual.id === f.id && actual.title === f.title)) return i;
  return -1;
}

function overlapsPastTenure(s, t, f) {
  const end = t.endWeek != null ? t.endWeek : tenureEnd(s, t);
  const index = recordedRivalIndex(s, f);
  const hasEndIndex = t.endWeek != null && Number.isInteger(t.endFilmIndex);
  if (index >= 0 && hasEndIndex && index >= t.endFilmIndex) return false;
  if (
    index >= 0 &&
    hasEndIndex &&
    Number.isInteger(t.startFilmIndex) &&
    index >= t.startFilmIndex &&
    index < t.endFilmIndex
  )
    return true;

  if (end <= t.startWeek) return false;
  if (!Number.isFinite(f.release)) return (s.week || 0) >= t.startWeek && (s.week || 0) < end;

  let productionStart = f.release - RIVAL_PRODUCTION_WEEKS;
  for (const value of [f.productionStart, f.startWeek]) {
    if (Number.isFinite(value)) {
      productionStart = value;
      break;
    }
  }
  if (Number.isFinite(f.festival)) productionStart = Math.min(productionStart, f.festival);
  // The departure week is the first week the producer is free again.
  return productionStart < end && f.release >= t.startWeek;
}

// When a rival film is supplied, preserve credits for films released before
// the producer took office, and keep excluding past tenures after departure.
export function producerPresidentBlocker(s, rivalFilm = null) {
  const seats = s?.execSuite?.subsidiarySeats;
  if (!seats) return null;
  let any = false;
  for (const id in seats) {
    if (seats[id]?.producerPresident) {
      any = true;
      break;
    }
  }
  const tenures = rivalFilm ? s.execSuite.producerPresidentTenures : null;
  if (!any && !tenures?.length) return null;
  const current = any ? seatedProducerPresidents(s) : [];
  let seated = current;
  if (rivalFilm && Number.isFinite(rivalFilm.release)) {
    seated = seated.filter(
      (seat) => !Number.isFinite(seat.contractStart) || rivalFilm.release >= seat.contractStart,
    );
  }
  if (rivalFilm && tenures?.length) {
    seated = seated.slice();
    for (const t of tenures) {
      if (t.endWeek == null && current.some((seat) => matchesTenure(t, seat))) continue;
      if (overlapsPastTenure(s, t, rivalFilm)) {
        seated.push({ producerPresident: { kind: t.kind, id: t.id, name: t.name } });
      }
    }
  }
  if (!seated.length) return null;
  const rosterIds = new Set();
  const rosterNames = new Set();
  const talentIds = new Set();
  const talentNames = new Set();
  for (const seat of seated) {
    const info = seat.producerPresident;
    const name = key(info.name);
    // A producer may have a separate record in the actor/director/writer roster.
    rosterNames.add(name);
    talentNames.add(name);
    if (info.kind === "producer") rosterIds.add(String(info.id));
    else talentIds.add(String(info.id));
  }
  return {
    producer(p) {
      return Boolean(p && (rosterNames.has(key(p.name)) || (p.name == null && p.id != null && rosterIds.has(String(p.id)))));
    },
    person(p) {
      return Boolean(p && (talentNames.has(key(p.name)) || (p.name == null && p.id != null && talentIds.has(String(p.id)))));
    },
  };
}

export function isProducerPresidentPerson(s, p) {
  const blocker = producerPresidentBlocker(s);
  return Boolean(blocker && blocker.person(p));
}

export function producerLeadershipTerms(producerSkill, producerRep, popularity = null) {
  const skill = clamp(number(producerSkill, 70), 0, 100);
  const rep = clamp(number(producerRep, 50), 0, 100);
  const standing =
    popularity != null && Number.isFinite(Number(popularity))
      ? (rep + clamp(Number(popularity), 0, 100)) / 2
      : rep;
  const score = skill * 0.7 + standing * 0.3;
  const rating = Math.round(interpolate(score, RATING_CURVE));
  const tier = TIERS.find((t) => rating >= t.min);
  const salary = Math.round(interpolate(rating, SALARY_CURVE));
  const experience = Math.round(interpolate(rating, [[20, 2], [56, 4], [68, 9], [79, 15], [89, 21], [97, 28]]));
  return {
    rating,
    salary,
    experience,
    tier: tier.label,
    standing: Math.round(standing),
    equity: Math.round(Math.max(0.15, (0.25 + (rating - 55) * 0.03) * tier.eqMult) * 100) / 100,
  };
}

export function isProducerCandidateId(id) {
  return typeof id === "string" && (id.startsWith("producer:") || id.startsWith("talent-producer:"));
}

export function buildProducerPresidentCandidates(s) {
  if (!s) return [];
  const year = (s.year || 2026) + Math.floor((s.week || 0) / 52);
  const occupied = new Set();
  const occupiedIds = new Set();
  for (const seat of seatedProducerPresidents(s)) {
    occupied.add(key(seat.producerPresident.name));
    occupiedIds.add(seat.producerPresident.kind + ":" + seat.producerPresident.id);
  }
  // Retained incumbents can be the same person as a roster producer.
  for (const sub of s.corporate?.subsidiaries || []) {
    if (!sub || sub.active === false) continue;
    const seat = s.execSuite?.subsidiarySeats?.[String(sub.id)];
    if (seat?.name && seat.holderType !== "player") occupied.add(key(seat.name));
  }

  const peopleByName = new Map();
  for (const p of s.people || []) {
    if (p?.name && !peopleByName.has(key(p.name))) peopleByName.set(key(p.name), p);
  }
  const out = [];
  const seen = new Set();

  const eligible = (p, linked) => {
    if (!p || p.retired || p.retiredFromRoster || p.deceased) return false;
    const span = TALENT_LIFESPAN[p.name];
    if (span?.d && year > span.d) return false;
    if (span?.b && year - span.b < 18) return false;
    if (linked) {
      if (linked.retired || linked.deceased) return false;
      if (linked.debutWeek != null && linked.debutWeek > (s.week || 0) && !s.rules?.available) return false;
      if (typeof linked.age === "number" && !span?.b && linked.age < 18) return false;
    }
    return true;
  };

  const add = (kind, p, linked, skill, popularity) => {
    const n = key(p.name);
    if (!n || seen.has(n)) return;
    seen.add(n);
    if (occupied.has(n) || occupiedIds.has(kind + ":" + p.id)) return;
    if (!eligible(p, linked)) return;
    const terms = producerLeadershipTerms(skill, p.rep, popularity);
    const span = TALENT_LIFESPAN[p.name];
    let age = null;
    if (span?.b) age = year - span.b;
    else if (typeof p.age === "number") age = p.age;
    else if (typeof linked?.age === "number") age = linked.age;
    const genre = p.genre || "Drama";
    out.push({
      id: (kind === "producer" ? "producer:" : "talent-producer:") + p.id,
      name: p.name,
      role: "Subsidiary President",
      producerPresident: { kind, id: p.id, name: p.name },
      tier: terms.tier,
      skill: terms.rating,
      producerSkill: number(skill, 70),
      rep: terms.standing,
      experience: terms.experience,
      age,
      specialty: genre + " production",
      formerStudio: p.studioAffiliation || "",
      careerHistory: "Producer" + (p.studioAffiliation ? " · " + p.studioAffiliation : ""),
      askSalary: terms.salary,
      askSigningBonus: Math.round(terms.salary * 0.15),
      askEquityPct: terms.equity,
      currentEmployer: "Producer",
    });
  };

  for (const p of s.producers || []) {
    if (!p || p.id == null) continue;
    add("producer", p, peopleByName.get(key(p.name)), p.skill, null);
  }
  for (const [i, p] of (s.people || []).entries()) {
    if (!p) continue;
    // Actors, directors and writers are primarily listed under their own
    // profession. Dedicated producers come from the producer roster above.
    if (p.role !== "Producer") continue;
    const person = p.id == null ? { ...p, id: i } : p;
    const skill = p.roleSkills?.Producer ?? p.skill;
    add("talent", person, p, skill, p.pop ?? null);
  }
  return out;
}

export function producerPresidentEndedCareer(s, seat) {
  const info = seat?.producerPresident;
  if (!info) return false;
  const year = (s.year || 2026) + Math.floor((s.week || 0) / 52);
  const span = TALENT_LIFESPAN[info.name];
  if (span?.d && year > span.d) return true;
  if (info.kind === "producer") {
    const p = (s.producers || []).find((x) => x && String(x.id) === String(info.id));
    return Boolean(p && (p.retired || p.deceased));
  }
  const p = (s.people || []).find((x) => x && String(x.id) === String(info.id));
  return Boolean(p && (p.retired || p.deceased));
}
