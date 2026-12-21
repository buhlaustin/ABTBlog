import { talentDeal } from "./coverage.js";
import { check, num, news, clamp, date } from "./world.js";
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
export const salary = (a, n = nextSlot(a)) =>
  Math.round((a.base * (100 + a.raise * (n - 1))) / 100);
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
export function eligible(s, a, f, slot) {
  if (s.rules?.relaxDeals) return true;
  if (a.brand != null && !f.brands.includes(a.brand)) return false;
  if (!a.character) return true;
  const plan = s.plans.find((r) => r.film === f.id);
  return s.characters
    .find((c) => c.id === a.character)
    ?.parts.some((x) => x.plan === plan?.id && x.slot === slot);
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
      (a.brand != null ? " · " + s.brands[a.brand].title : ""),
  );
}
function refresh(s, a) {
  if (live(a) && !remaining(a) && a.slots.every((x) => x.done)) {
    if (!a.options) {
      a.status = "Fulfilled";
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
    const brand =
      d.brand === "" || d.brand == null
        ? null
        : num(d.brand, 0, s.brands.length - 1);
    const character = +d.character || 0;
    check(
      !character ||
        (p.role === "Actor" &&
          s.characters.some((c) => c.id === character && c.brand === brand)),
      "Match the character and franchise",
    );
    const start =
      s.week + num(d.start || 0, 0, Number.MAX_SAFE_INTEGER - s.week);
    const end =
      s.week + num(d.end, start - s.week + 1, Number.MAX_SAFE_INTEGER - s.week);
    const types =
      p.role === "Actor" ? roles.slice(0, 4).filter((r) => d[r]) : [p.role];
    check(types.length, "Select a role that counts");
    list.push({
      id: ++s.seq,
      person: p.id,
      brand,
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
    const ask = Math.ceil(
      p.fee *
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
    const value =
      a.base +
      a.signing / a.count +
      a.base * ((a.raise * (a.count - 1)) / 200 + a.backend * 0.02) +
      a.bonus * 0.15;
    if (!override && action === "submitDeal" && value < ask) {
      a.status = value < ask * 0.45 ? "Rejected" : "Under negotiation";
      if (a.status === "Under negotiation")
        a.counter = Math.ceil(a.base + ask - value);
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
    const slot = num(d.slot, -1, 2);
    check(
      slot === -1
        ? p.role === "Writer" && ["Development", "Review"].includes(f.stage)
        : slot === 0
          ? p.role === "Director"
          : p.role === "Actor" && roles.slice(0, 4).includes(d.role),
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
        (r) => r.x.slot === slot || r.a.person === a.person,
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
      price: salary(a),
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
  announce(s, a, mutual ? "Mutual release" : "Agreement terminated");
  return true;
}
export function booking(s, f, p, slot) {
  const r = reservations(s, f).find((r) => r.x.slot === slot && !r.x.started);
  if (!r) return;
  check(
    r.a.person === p.id,
    "Choose the reserved performer or remove the reservation",
  );
  check(
    live(r.a) &&
      (s.rules?.relaxDeals ||
        (s.week >= r.a.start && s.week < r.a.end && eligible(s, r.a, f, slot))),
    "Outside agreement dates or scope",
  );
  return r;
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
    a.slots.splice(a.slots.indexOf(x), 1);
    if (a.status === "Fulfilled") {
      a.status = "Active";
      announce(s, a, "Cancelled appearance restored");
    }
    const t = f.contracts.find((t) => t.deal === a.id);
    if (t) {
      t.backend = 0;
      t.bonus = 0;
    }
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
      announce(s, a, "Agreement expired");
      continue;
    }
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
