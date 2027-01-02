import { assertBrandTargetable } from "./franchises.js";
import { talentDeal } from "./coverage.js";
import { hasRole, personRoles } from "./talent.js";
import { filmUniverse, getUniverse } from "./universes.js";
import { MAX_CAST } from "./casting.js";
import { check, num, news, clamp, date, sum } from "./world.js";
import { isProducerPresidentPerson } from "./producer-presidents.js";
import { departmentOperationalEffects } from "./staffing.js";
export const roles = [
  "Lead",
  "Supporting",
  "Cameo",
  "Ensemble",
  "Director",
  "Writer",
];
export const deals = (s) => s.agreements || [];
export const live = (a) => a.status === "Active";
export const remaining = (a) => a.count - a.slots.length;
export function nextSlot(a) {
  let n = 1;
  while (a.slots.some((x) => x.n === n)) n++;
  return n;
}
export function salary(a, n = nextSlot(a)) {
  const step = Math.max(0, n - 1);
  const raw = a.base * Math.pow(1 + (a.raise || 0) / 100, step);
  if (!Number.isFinite(raw) || raw >= Number.MAX_SAFE_INTEGER)
    return Number.MAX_SAFE_INTEGER;
  return Math.round(raw);
}
export function salarySchedule(a, count = a.count) {
  const rows = [];
  for (let n = 1; n <= count; n++) {
    const slot = a.slots?.find((x) => x.n === n);
    rows.push({
      n,
      salary: slot?.started ? slot.price : salary(a, n),
      locked: !!slot?.started,
    });
  }
  return rows;
}
export function commitment(a) {
  if (!live(a)) return 0;
  let due = 0;
  for (let n = 1; n <= a.count; n++) {
    const slot = a.slots.find((x) => x.n === n);
    if (!slot?.started) due += slot?.price ?? salary(a, n);
  }
  return due;
}
export const reservations = (s, f) =>
  deals(s).flatMap((a) =>
    a.slots.filter((x) => x.film === f.id).map((x) => ({ a, x })),
  );
/** Case-, trim- and whitespace-insensitive key for typed character names. */
export function characterNameKey(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}
/** Find the registered character a typed casting name refers to (preferring the film's brands). */
export function characterIdForName(s, f, value) {
  const key = characterNameKey(value);
  if (!key) return null;
  const hits = (s.characters || []).filter((c) => characterNameKey(c.name) === key);
  if (!hits.length) return null;
  const onFilm = f?.brands?.length ? hits.find((c) => f.brands.includes(c.brand)) : null;
  return (onFilm ?? hits[0]).id;
}
export function eligible(s, a, f, slot, opts = {}) {
  if (s.rules?.relaxDeals) return true;
  let charId =
    opts.characterId ??
    (slot >= 1 ? f.castMeta?.[slot - 1]?.characterId : null) ??
    null;
  if (charId != null && charId !== "") charId = +charId;
  else charId = null;
  // The casting form only has a free-text Character field, so resolve the typed
  // name to a registered character when no explicit character id was supplied.
  // An explicit character id (picker / stored link) wins; the typed name is only
  // consulted when no id was supplied.
  const explicitId = charId != null;
  const typedName = explicitId
    ? null
    : (opts.character ?? (slot >= 1 ? f.castMeta?.[slot - 1]?.character : null) ?? null);
  if (charId == null && slot >= 1 && typedName) {
    charId = characterIdForName(s, f, typedName);
  }
  const boundChar = charId
    ? s.characters?.find((c) => c.id === charId)
    : null;
  if (a.universe != null) {
    if (filmUniverse(s, f) !== a.universe) return false;
  } else if (
    a.brand != null &&
    !f.brands.includes(a.brand) &&
    !(f.kind === "Crossover" && boundChar?.brand === a.brand)
  )
    return false;
  if (!a.character) return true;
  if (charId != null && charId === +a.character) return true;
  // A typed name equal to the contracted character's name counts as a match too.
  if (slot >= 1 && a.character && typedName) {
    const agreed = s.characters?.find((c) => c.id === +a.character);
    if (agreed && characterNameKey(typedName) === characterNameKey(agreed.name))
      return true;
  }
  const plan = s.plans.find((r) => r.film === f.id);
  return !!s.characters
    .find((c) => c.id === a.character)
    ?.parts.some((x) => x.plan === plan?.id && x.slot === slot);
}
export function matchingRole(s, a, p, slot, preferredRole) {
  if (!p) return null;
  if (slot === -1)
    return hasRole(p, "Writer", s) &&
      (s.rules?.relaxDeals || a.types.includes("Writer"))
      ? "Writer"
      : null;
  if (slot === 0 || slot === -2)
    return hasRole(p, "Director", s) &&
      (s.rules?.relaxDeals || a.types.includes("Director"))
      ? "Director"
      : null;
  if (!hasRole(p, "Actor", s)) return null;
  if (preferredRole && roles.slice(0, 4).includes(preferredRole)) {
    if (preferredRole === "Cameo")
      return s.rules?.relaxDeals || a.types.includes("Cameo") ? "Cameo" : null;
    if (a.types.includes(preferredRole)) return preferredRole;
    if (
      (preferredRole === "Lead" || preferredRole === "Supporting") &&
      a.types.includes("Ensemble")
    )
      return "Ensemble";
    return s.rules?.relaxDeals ? preferredRole : null;
  }
  const candidates =
    slot === 1 ? ["Lead", "Ensemble"] : ["Supporting", "Ensemble", "Cameo"];
  const hit = candidates.find((r) => a.types.includes(r));
  if (hit) return hit;
  return s.rules?.relaxDeals ? (slot === 1 ? "Lead" : "Supporting") : null;
}
export function exclusiveUntil(s, personId) {
  let until = 0;
  for (const a of deals(s)) {
    if (
      live(a) &&
      a.exclusive &&
      a.person === personId &&
      a.start <= s.week &&
      a.end > s.week
    )
      until = Math.max(until, a.end);
  }
  for (const f of s.films || []) {
    if (f.stage === "Cancelled") continue;
    for (const t of f.contracts || []) {
      if (t.id === personId && t.exclusive && !t.deal && t.week + 52 > s.week)
        until = Math.max(until, t.week + 52);
    }
  }
  return until;
}
export function syncExclusivity(s, personId) {
  const p = s.people?.[personId];
  if (!p) return;
  const until = exclusiveUntil(s, personId);
  if (until > s.week) p.exclusive = until;
  else if (p.exclusive) delete p.exclusive;
}
export function rivalBlocked(s, p, producerPresidents = undefined) {
  if (producerPresidents === undefined ? isProducerPresidentPerson(s, p) : producerPresidents?.person(p)) return true;
  if (p.exclusive > s.week) return true;
  return deals(s).some(
    (a) =>
      live(a) &&
      a.person === p.id &&
      a.start <= s.week + 8 &&
      s.week < a.end &&
      (a.exclusive ||
        (a.priority && remaining(a) > 0) ||
        a.slots.some((x) => x.started && !x.done)),
  );
}
export function inspectDeal(s, f, p, slot, { role, characterId, character } = {}) {
  if (!p) return { match: null, deal: null, reason: null };
  if (f) {
    const exactReserved = reservations(s, f).find(
      (r) => r.x.slot === slot && !r.x.started,
    );
    const movedReserved =
      !exactReserved && slot >= 1
        ? reservations(s, f).find(
            (r) => r.a.person === p.id && r.x.slot >= 1 && !r.x.started,
          )
        : null;
    const reserved = exactReserved || movedReserved;
    if (reserved && reserved.a.person === p.id) {
      const ok =
        live(reserved.a) &&
        (s.rules?.relaxDeals ||
          (s.week >= reserved.a.start &&
            s.week < reserved.a.end &&
            eligible(s, reserved.a, f, slot, { characterId, character }) &&
            (!role ||
              role !== "Cameo" ||
              reserved.a.types.includes("Cameo"))));
      if (ok)
        return {
          match: { a: reserved.a, x: reserved.x, reserved: true },
          deal: reserved.a,
          reason: null,
        };
      return {
        match: null,
        deal: reserved.a,
        reason: "Outside agreement dates or scope",
      };
    }
    if (slot === -1) {
      const rev = reservations(s, f).find(
        (r) => r.a.person === p.id && r.x.slot === -1 && r.x.started,
      );
      if (rev)
        return {
          match: { a: rev.a, x: rev.x, revision: true },
          deal: rev.a,
          reason: null,
        };
    }
  }
  const activeDeals = deals(s).filter((a) => live(a) && a.person === p.id);
  if (!activeDeals.length) return { match: null, deal: null, reason: null };
  let firstReason = null;
  let firstDeal = activeDeals[0];
  for (const a of activeDeals) {
    if (f && a.slots.some((x) => x.film === f.id)) {
      firstReason ??= "Already assigned on this production";
      continue;
    }
    if (remaining(a) <= 0) {
      firstReason ??= a.options
        ? "No guaranteed appearances left (exercise option to extend)"
        : "All guaranteed appearances already assigned";
      continue;
    }
    if (!s.rules?.relaxDeals && s.week < a.start) {
      firstReason ??= "Agreement starts " + date(s, a.start);
      continue;
    }
    if (!s.rules?.relaxDeals && s.week >= a.end) {
      firstReason ??= "Agreement expired " + date(s, a.end);
      continue;
    }
    if (f && !eligible(s, a, f, slot, { characterId, character })) {
      firstReason ??=
        a.universe != null && filmUniverse(s, f) !== a.universe
          ? "Restricted to " + (getUniverse(s, a.universe)?.title || "shared universe")
          : a.brand != null && !f.brands.includes(a.brand)
            ? "Restricted to " + s.brands[a.brand].title
            : "Character assignment does not match agreement";
      continue;
    }
    const matchedRole = matchingRole(s, a, p, slot, role);
    if (!matchedRole) {
      firstReason ??= "Role not covered (" + a.types.join(", ") + ")";
      continue;
    }
    const n = nextSlot(a);
    const x = {
      film: f?.id,
      slot,
      role: matchedRole,
      n,
      optional: a.exercised?.includes(n) || false,
      price: salary(a, n),
    };
    return { match: { a, x, auto: true }, deal: a, reason: null };
  }
  return { match: null, deal: firstDeal, reason: firstReason };
}
function charge(s, a, pay, label, amount, forced = false) {
  if (s.rules?.freeCast || !amount) return;
  pay(s, null, label + " · " + s.people[a.person].name, -amount, forced);
  a.paid += amount;
}
function announce(s, a, msg) {
  news(
    s,
    s.studio +
      " · " +
      s.people[a.person].name +
      " · " +
      msg +
      (a.universe != null
        ? " · " + (getUniverse(s, a.universe)?.title || "Universe")
        : a.brand != null
          ? " · " + s.brands[a.brand].title
          : ""),
  );
}
function refresh(s, a) {
  if (live(a) && !remaining(a) && a.slots.every((x) => x.done)) {
    if (!a.options) {
      a.status = "Fulfilled";
      syncExclusivity(s, a.person);
      announce(s, a, "Agreement fulfilled");
    } else if (!a.optionNotice) {
      announce(s, a, "Options ready to exercise");
      a.optionNotice = true;
    }
  }
}
export function agreementAction(s, f, action, d, pay) {
  if (
    ![
      "proposeDeal",
      "submitDeal",
      "acceptDeal",
      "dropDeal",
      "amendDeal",
      "exerciseDeal",
      "endDeal",
      "reserveRole",
      "removeRole",
    ].includes(action)
  )
    return false;
  const list = (s.agreements ??= []);
  if (action === "proposeDeal") {
    const p = s.people[d.person];
    check(p && !p.retired, "Choose working talent");
    const universe =
      d.universe === "" || d.universe == null ? null : +d.universe;
    if (universe != null) check(getUniverse(s, universe), "Select a valid shared universe");
    const brand =
      d.brand === "" || d.brand == null
        ? null
        : num(d.brand, 0, s.brands.length - 1);
    if (brand != null) assertBrandTargetable(s, brand);
    const character = +d.character || 0;
    check(
      !character ||
        (hasRole(p, "Actor", s) &&
          ((brand != null &&
            s.characters.some((c) => c.id === character && c.brand === brand)) ||
            (universe != null &&
              s.characters.some(
                (c) =>
                  c.id === character &&
                  (s.brands[c.brand]?.universe === universe || c.universe === universe),
              )))),
      "Match the character and franchise or shared universe",
    );
    const start =
      s.week + num(d.start || 0, 0, Number.MAX_SAFE_INTEGER - s.week);
    const end =
      s.week + num(d.end, start - s.week + 1, Number.MAX_SAFE_INTEGER - s.week);
    const types =
      p.role === "Actor" ? roles.slice(0, 4).filter((r) => d[r]) : personRoles(p, s).filter((r) => roles.includes(r));
    check(types.length, "Select a role that counts");
    list.push({
      id: ++s.seq,
      person: p.id,
      brand,
      universe,
      character,
      start,
      end,
      types,
      count: num(d.count, 1, 500),
      options: num(d.options || 0, 0, 500),
      base: num(d.base, 1, 1e6),
      signing: num(d.signing || 0, 0, 1e8),
      raise: num(d.raise || 0, 0, 100),
      bonus: num(d.bonus || 0, 0, 1000),
      backend: num(d.backend || 0, 0, 5),
      penalty: num(d.penalty ?? 25, 0, 100),
      exclusive: !!d.exclusive,
      priority: !!d.priority,
      slots: [],
      paid: 0,
      status: "Proposed",
    });
    return true;
  }
  const a = list.find((x) => x.id === +(d.deal || d.id));
  check(a, "Choose an agreement");
  const p = s.people[a.person],
    b = s.brands[a.brand],
    override = s.rules?.accept;
  if (action === "dropDeal") {
    check(["Under negotiation", "Proposed"].includes(a.status));
    a.status = "Withdrawn";
    return true;
  }
  if (action === "submitDeal" || action === "acceptDeal") {
    check(a.end > s.week && !p.retired);
    check(
      action === "submitDeal"
        ? a.status === "Proposed"
        : a.status === "Under negotiation",
    );
    check(
      s.rules?.relaxDeals ||
        (!p.options &&
          !(p.rivalDeal?.left > 0) &&
          !list.some(
            (x) =>
              x.person === a.person &&
              live(x) &&
              a.start < x.end &&
              x.start < a.end,
          )),
      "Resolve overlapping agreements first",
    );
    if (action === "acceptDeal") a.base = a.counter;
    const legalDisc = departmentOperationalEffects(s).contractNegotiationDiscount || 0;
    const ask = Math.ceil(
      p.fee * (1 - legalDisc) *
        Math.max(
          0.55,
          0.94 +
            p.pop / 500 +
            p.rep / 800 +
            (p.job || p.until > a.start ? 0.12 : 0) +
            (a.exclusive ? 0.23 : 0) +
            (a.priority ? 0.09 : 0) +
            Math.min(0.4, (a.end - a.start) / 2600) +
            a.options * 0.015 -
            Math.min(0.22, a.count * 0.03) -
            s.rep / 600 -
            (p.loyalty || 0) / 400 -
            (b?.recognition || 0) / 700 -
            (a.character ? 0.05 : 0),
        ),
    );
    let totalScheduled = 0;
    for (let n = 1; n <= a.count; n++) totalScheduled += salary(a, n);
    const avgSalary = totalScheduled / a.count;
    const value =
      avgSalary +
      a.signing / a.count +
      a.base * a.backend * 0.02 +
      a.bonus * 0.15;
    if (!override && action === "submitDeal" && value < ask) {
      a.status = value < ask * 0.45 ? "Rejected" : "Under negotiation";
      if (a.status === "Under negotiation") {
        const mult = Math.max(1, avgSalary / a.base + a.backend * 0.02);
        a.counter = Math.ceil(a.base + (ask - value) / mult);
      }
      announce(s, a, "Contract talks · " + a.status);
      return true;
    }
    charge(s, a, pay, "Signing bonus", a.signing);
    Object.assign(a, {
      status: "Active",
      signed: s.week,
      fame: p.pop,
      wins: p.awards.filter((x) => x.win).length,
      recognition: b?.recognition || 0,
    });
    syncExclusivity(s, a.person);
    announce(
      s,
      a,
      "Signs " + a.count + "-film agreement through " + date(s, a.end),
    );
    if (
      a.count >= 4 &&
      !list.some(
        (x) =>
          x !== a && x.person === a.person && x.signed != null && x.count >= 4,
      )
    ) {
      s.rep = clamp(s.rep + 1);
      if (b) b.recognition = clamp(b.recognition + 3);
    }
    return true;
  }
  check(live(a), "Agreement is closed");
  if (action === "reserveRole") {
    check(
      f &&
        !f.release &&
        !f.distributionOnly &&
        ["Development", "Writing", "Review", "Casting"].includes(f.stage),
    );
    const slot = num(d.slot, -1, MAX_CAST);
    check(
      slot === -1
        ? hasRole(p, "Writer", s) && ["Development", "Review"].includes(f.stage)
        : slot === 0
          ? hasRole(p, "Director", s)
          : hasRole(p, "Actor", s) && roles.slice(0, 4).includes(d.role),
      "Choose a matching role and production stage",
    );
    const role = slot < 1 ? p.role : d.role;
    check(
      remaining(a) > 0 &&
        eligible(s, a, f, slot) &&
        (a.types.includes(role) || s.rules?.relaxDeals),
      "Check role, character, franchise and remaining appearances",
    );
    check(
      !reservations(s, f).some(
        (r) => (r.x.slot === slot && !r.x.done) || r.a.person === a.person,
      ),
      "Role or performer already assigned",
    );
    const n = nextSlot(a);
    a.slots.push({
      film: f.id,
      slot,
      role,
      n,
      optional: a.exercised?.includes(n) || false,
      price: salary(a, n),
    });
    if (remaining(a) === 1) announce(s, a, "One unassigned appearance left");
    return true;
  }
  if (action === "removeRole") {
    const x = a.slots.find((x) => x.film === f?.id);
    check(x && !x.started);
    a.slots.splice(a.slots.indexOf(x), 1);
    return true;
  }
  if (action === "exerciseDeal") {
    check(a.options > 0);
    a.options--;
    a.count++;
    (a.exercised ??= []).push(a.count);
    a.optionNotice = false;
    announce(s, a, "Optional appearance exercised");
    return true;
  }
  if (action === "amendDeal") {
    const count = num(
      d.count,
      s.rules ? Math.max(1, ...a.slots.map((x) => x.n)) : a.count,
      1000,
    );
    const base = num(d.base, 1, 1e6);
    const end =
      s.week +
      num(
        d.end,
        Math.max(1, a.start - s.week + 1),
        Number.MAX_SAFE_INTEGER - s.week,
      );
    check(
      !list.some(
        (x) =>
          x !== a &&
          live(x) &&
          x.person === p.id &&
          a.start < x.end &&
          x.start < end,
      ),
      "Overlapping extension",
    );
    check(
      override ||
        s.rules ||
        (base >= a.base &&
          end >= a.end &&
          ((count === a.count && end === a.end) ||
            base >= Math.ceil(p.fee * 0.85))),
      "Extension declined. Offer at least 85% of current fee and preserve signed terms.",
    );
    Object.assign(a, {
      base,
      count,
      end,
      request: false,
      warned: false,
      fame: p.pop,
      recognition: b?.recognition || 0,
      wins: p.awards.filter((x) => x.win).length,
    });
    if (a.exercised) a.exercised = a.exercised.filter((n) => n <= count);
    if (s.rules) a.options = num(d.options ?? a.options, 0, 500);
    for (const slot of a.slots)
      if (!slot.started) slot.price = salary(a, slot.n);
    syncExclusivity(s, a.person);
    announce(s, a, "Amended to " + count + " pictures through " + date(s, end));
    refresh(s, a);
    return true;
  }
  check(!a.slots.some((x) => x.started && !x.done), "Finish production first");
  const mutual = d.method === "Mutual";
  check(
    override || !mutual || p.fee >= a.base || p.loyalty >= 50 || a.request,
    "Mutual release declined",
  );
  const penalty = mutual ? 0 : Math.ceil((commitment(a) * a.penalty) / 100);
  if (!s.rules?.noPenalties) charge(s, a, pay, "Termination", penalty);
  if (!mutual) {
    p.loyalty = clamp((p.loyalty || 0) - 15);
    s.rep = clamp(s.rep - 3);
  }
  a.slots = a.slots.filter((x) => x.done);
  a.status = "Terminated";
  syncExclusivity(s, a.person);
  announce(s, a, mutual ? "Mutual release" : "Agreement terminated");
  return true;
}
export function booking(
  s,
  f,
  p,
  slot,
  { commit = false, role, characterId, character } = {},
) {
  const exactReserved = reservations(s, f).find(
    (r) => r.x.slot === slot && !r.x.started,
  );
  const movedReserved =
    !exactReserved && slot >= 1
      ? reservations(s, f).find(
          (r) => r.a.person === p.id && r.x.slot >= 1 && !r.x.started,
        )
      : null;
  const reserved = exactReserved || movedReserved;
  if (reserved) {
    check(
      reserved.a.person === p.id,
      "Choose the reserved performer or remove the reservation",
    );
    check(
      live(reserved.a) &&
        (s.rules?.relaxDeals ||
          (s.week >= reserved.a.start &&
            s.week < reserved.a.end &&
            eligible(s, reserved.a, f, slot, { characterId, character }))),
      "Outside agreement dates or scope",
    );
    if (commit && movedReserved) reserved.x.slot = slot;
    return reserved;
  }
  const { match } = inspectDeal(s, f, p, slot, { role, characterId, character });
  if (!match) return;
  if (match.auto && commit) {
    match.a.slots.push(match.x);
    if (remaining(match.a) === 1)
      announce(s, match.a, "One unassigned appearance left");
  }
  return match;
}
export function complete(s, f, writing) {
  for (const { a, x } of reservations(s, f))
    if (x.started && !x.done && (x.slot === -1) === writing) {
      x.done = true;
      refresh(s, a);
    }
}
export function releaseRoles(s, f, id) {
  for (const { a, x } of reservations(s, f)) {
    if (id != null && id !== a.person) continue;
    for (const t of f.contracts) {
      if (t.deal === a.id) {
        t.backend = 0;
        t.bonus = 0;
        t.box = 0;
        t.control = false;
      }
    }
    if (x.done) continue;
    a.slots.splice(a.slots.indexOf(x), 1);
    a.optionNotice = false;
    if (a.status === "Fulfilled") {
      a.status = "Active";
      announce(s, a, "Cancelled appearance restored");
    }
    syncExclusivity(s, a.person);
  }
}
export function repairAgreements(s) {
  if (!Array.isArray(s?.agreements) || !s.agreements.length) return;
  const films = [...(s.films || [])].sort((a, b) => a.id - b.id);
  for (const a of s.agreements) {
    a.slots ??= [];
    if (!a.types || !a.count) continue;
    if (
      a.signed == null &&
      !["Active", "Fulfilled", "Expired", "Terminated"].includes(a.status)
    )
      continue;
    const p = s.people?.[a.person];
    if (!p) continue;
    for (const f of films) {
      if (f.stage === "Cancelled") continue;
      if (a.slots.some((x) => x.film === f.id)) continue;
      const t = (f.contracts || []).find(
        (c) =>
          c.id === a.person &&
          !c.deal &&
          c.week >= (a.signed ?? a.start) &&
          c.week >= a.start &&
          c.week < a.end,
      );
      if (!t) continue;
      let slot = null;
      const castIndex = f.cast ? f.cast.indexOf(a.person) : -1;
      if (hasRole(p, "Writer", s) && f.writer === a.person) slot = -1;
      else if (castIndex >= 0) slot = castIndex;
      if (slot == null) continue;
      if (remaining(a) <= 0) break;
      const meta = slot >= 1 ? f.castMeta?.[slot - 1] : null;
      if (!eligible(s, a, f, slot, { characterId: meta?.characterId, character: meta?.character }))
        continue;
      const role = matchingRole(s, a, p, slot, meta?.role);
      if (!role) continue;
      const done =
        slot === -1
          ? !["Development", "Writing"].includes(f.stage)
          : ![
              "Development",
              "Writing",
              "Review",
              "Casting",
              "Filming",
            ].includes(f.stage);
      const n = nextSlot(a);
      a.slots.push({
        film: f.id,
        slot,
        role,
        n,
        optional: a.exercised?.includes(n) || false,
        price: t.price,
        started: true,
        ...(done ? { done: true } : {}),
      });
      t.deal = a.id;
      t.appearance = n;
      t.role = role;
      if (a.exclusive) t.exclusive = true;
      if (!t.settled) {
        t.bonus = Math.max(t.bonus || 0, a.bonus || 0);
        const room = Math.max(
          0,
          30 - sum(f.contracts, (c) => (c === t ? 0 : c.backend || 0)),
        );
        t.backend = Math.min(room, Math.max(t.backend || 0, a.backend || 0));
      }
    }
    for (const slot of a.slots)
      if (!slot.started) slot.price = salary(a, slot.n);
    if (live(a) && !remaining(a) && a.slots.every((x) => x.done) && !a.options)
      a.status = "Fulfilled";
    if (a.exclusive && live(a) && s.week >= a.start && s.week < a.end)
      p.exclusive = Math.max(p.exclusive || 0, a.end);
  }
}
export function agreementWeek(s, pay) {
  for (const p of s.people) if (p.rivalDeal?.end <= s.week) delete p.rivalDeal;
  for (const a of deals(s)) {
    if (["Proposed", "Under negotiation"].includes(a.status) && s.week >= a.end)
      a.status = "Expired";
    if (!live(a)) continue;
    const p = s.people[a.person];
    if (s.week >= a.end) {
      charge(s, a, pay, "Unused guarantee", commitment(a), true);
      a.slots = a.slots.filter((x) => x.started);
      a.status = "Expired";
      syncExclusivity(s, a.person);
      announce(s, a, "Agreement expired");
      continue;
    }
    if (
      a.exclusive &&
      s.week >= a.start &&
      (!p.exclusive || p.exclusive < a.end)
    )
      syncExclusivity(s, a.person);
    if (a.end - s.week <= 13 && !a.warned) {
      a.warned = true;
      announce(s, a, "Agreement nearing expiry");
    }
    if (
      !a.request &&
      (p.pop >= a.fame + 20 ||
        p.awards.filter((x) => x.win).length > a.wins ||
        (s.brands[a.brand]?.recognition || 0) > a.recognition + 25)
    ) {
      a.request = true;
      announce(s, a, "Requests a raise · signed terms stand");
    }
    const risk = a.slots.some((x) => {
      const f = s.films.find((y) => y.id === x.film);
      return (
        !x.done &&
        ((!x.started && (p.job || p.until > s.week)) ||
          Math.max(s.week, a.start) + (f?.left || (x.slot === -1 ? 2 : 3)) >=
            a.end)
      );
    });
    if (risk && !a.risk)
      announce(s, a, "Scheduling conflict threatens appearance");
    a.risk = risk;
  }
}
export function rivalHire(s, c, f, brand) {
  const actors = f.crew
    .map((i) => s.people[i])
    .filter((p) => p.role === "Actor");
  for (const p of actors) {
    const a = p.rivalDeal;
    if (a?.company === f.company && a.left) {
      const i = f.crew.indexOf(p.id);
      f.cost += a.fee - f.fees[i];
      f.fees[i] = a.fee;
      if (!--a.left && (a.option || f.quality > 80)) {
        a.left = a.option ? 1 : 2;
        news(
          s,
          c.label +
            " " +
            (a.option ? "exercises option on " : "extends agreement with ") +
            p.name,
        );
        a.option = false;
        a.end = s.week + 156;
      }
    }
  }
  const candidate = actors
    .filter(
      (p) =>
        !p.rivalDeal?.left &&
        !deals(s).some((a) => a.person === p.id && live(a)),
    )
    .sort(
      (a, b) =>
        a.pop -
        (a.rivals?.[f.company] || 0) -
        (b.pop - (b.rivals?.[f.company] || 0)),
    )[0];
  if (!candidate || c.nextSigning > s.week || c.capital < candidate.fee * 3)
    return;
  c.nextSigning = s.week + 52;
  talentDeal(s, candidate, 3, f.company, "rival/" + f.id, brand);
  candidate.rivalDeal = {
    company: f.company,
    left: 2,
    franchise: brand?.title ?? null,
    option: true,
    fee: candidate.fee,
    end: s.week + 156,
  };
  news(
    s,
    c.label +
      " signs " +
      candidate.name +
      " to three pictures starting with " +
      f.title,
  );
}
export function payments(s, a) {
  let paid = a.paid,
    bonus = 0;
  for (const f of s.films)
    for (const t of f.contracts)
      if (t.deal === a.id) {
        paid += t.price + (t.performance || 0) + (t.paid || 0);
        if (!t.settled && f.stage !== "Cancelled") bonus += t.bonus || 0;
      }
  return { paid, bonus };
}
