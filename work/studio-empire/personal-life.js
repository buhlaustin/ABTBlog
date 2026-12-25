// Personal Life: optional personal experiences and adult milestones for the President.
// Everything here is paid strictly from the President's personal cash
// (s.career.personalWealth). Nothing in this module touches s.cash, the studio
// ledger, or studio operating expenses.
//
// Personal Life is 100% optional: there are no happiness, well-being, burnout,
// or relationship meters, no upkeep, and no penalties for ignoring it. It never
// runs on the weekly tick. It only records what the player chooses to do.
//
// Units: every internal amount is in thousands of dollars ($K).
import { check } from "./world.js";
import { initCareer } from "./career.js";
import { roundCents, personalMoney } from "./personal-wealth.js";

export const PERSONAL_LIFE_CATEGORIES = [
  ["education", "Education"],
  ["travel", "Travel"],
  ["relationships", "Relationships"],
  ["family", "Family"],
  ["social", "Social Life"],
  ["development", "Personal Development"],
  ["community", "Community"],
];

// repeat: cooldown in weeks for repeatable experiences; omitted = one-time milestone.
// requires: earlier milestone that must be completed first.
export const PERSONAL_LIFE_ACTIVITIES = [
  // Education
  { id: "college-tuition", category: "education", label: "Attend College · Pay Tuition Debt-Free", cost: 120, credential: "College Graduate (Debt-Free)", blurb: "Pay your college tuition in full from personal cash. No student loans, zero debt." },
  { id: "college-graduate", category: "education", label: "Graduate College", cost: 2, requires: "college-tuition", credential: "Bachelor's Degree", blurb: "Walk at graduation with your degree paid in full and no student loans." },
  { id: "film-school-mfa", category: "education", label: "Film School / MFA", cost: 90, credential: "MFA, Film", blurb: "Enroll in a graduate film program and pay the tuition in full." },
  { id: "executive-mba", category: "education", label: "Executive MBA", cost: 180, credential: "Executive MBA", blurb: "Complete an executive MBA program, paid in full from personal cash." },

  // Travel
  { id: "cruise", category: "travel", label: "Go on a Cruise", cost: 12, repeat: 8, blurb: "A Caribbean or Mediterranean cruise. Disconnect for a week at sea." },
  { id: "weekend-getaway", category: "travel", label: "Weekend Getaway", cost: 3, repeat: 3, blurb: "A weekend road trip or national park getaway." },
  { id: "international-vacation", category: "travel", label: "International Vacation", cost: 35, repeat: 12, blurb: "A luxury vacation in Europe or Tokyo." },
  { id: "ski-trip", category: "travel", label: "Ski Trip", cost: 18, repeat: 12, blurb: "Hit the slopes in Aspen or the Alps." },
  { id: "yacht-retreat", category: "travel", label: "Private Island / Yacht Charter Retreat", cost: 150, repeat: 26, blurb: "Charter a yacht to a private island for a quiet retreat." },

  // Relationships
  { id: "start-dating", category: "relationships", label: "Start Dating", cost: 1.5, blurb: "Start seeing someone. Dinners, dates, and a life outside the studio." },
  { id: "engagement", category: "relationships", label: "Get Engaged", cost: 25, requires: "start-dating", blurb: "Propose, ring included." },
  { id: "marriage", category: "relationships", label: "Get Married", cost: 80, requires: "engagement", blurb: "Plan and host your wedding, paid from personal cash." },
  { id: "anniversary-trip", category: "relationships", label: "Anniversary Trip", cost: 15, repeat: 52, requires: "marriage", blurb: "Celebrate your anniversary with a trip together." },

  // Family
  { id: "start-family", category: "family", label: "Start a Family / Raise Children", cost: 40, blurb: "Welcome children and set up the household for raising them." },
  { id: "fund-kids-college", category: "family", label: "Fund Your Children's College Education", cost: 250, requires: "start-family", blurb: "Set aside your children's college tuition so they graduate debt-free." },
  { id: "family-vacation", category: "family", label: "Family Vacation", cost: 20, repeat: 12, requires: "start-family", blurb: "Take the whole family on vacation." },
  { id: "family-home", category: "family", label: "Buy a Family Home", cost: 600, blurb: "Buy a home for your family, paid in cash from personal funds." },
  { id: "family-mortgage", category: "family", label: "Pay Off Family Mortgage / Help Family Out", cost: 200, blurb: "Pay off your parents' mortgage or help family through a hard stretch." },

  // Social Life
  { id: "reunion", category: "social", label: "Attend a Reunion", cost: 2, repeat: 52, blurb: "Catch up with old classmates and friends at a reunion." },
  { id: "private-party", category: "social", label: "Host a Private Party", cost: 15, repeat: 6, blurb: "Host a private dinner or party for friends and collaborators." },
  { id: "vip-sporting-event", category: "social", label: "Courtside / VIP Sporting Event", cost: 8, repeat: 4, blurb: "Courtside seats or a VIP suite at the big game." },
  { id: "festival-getaway", category: "social", label: "VIP Cannes / Sundance Personal Getaway", cost: 30, repeat: 26, blurb: "Attend a major festival as a guest, on your own time and dime." },

  // Personal Development
  { id: "acting-classes", category: "development", label: "Acting Classes", cost: 4, repeat: 12, credential: "Acting Classes", blurb: "Take acting classes to understand the craft from the other side of the camera." },
  { id: "screenwriting-workshop", category: "development", label: "Screenwriting Workshop", cost: 5, repeat: 12, credential: "Screenwriting Workshop", blurb: "Workshop your own pages with working screenwriters." },
  { id: "executive-coaching", category: "development", label: "Executive Coaching", cost: 10, repeat: 12, credential: "Executive Coaching", blurb: "Work one-on-one with an executive coach." },

  // Community
  { id: "volunteer", category: "community", label: "Volunteer", cost: 1, repeat: 4, blurb: "Give your time and a small donation to a local cause." },
  { id: "sponsor-local-event", category: "community", label: "Sponsor a Local Event", cost: 20, repeat: 26, blurb: "Sponsor a local film festival, charity run, or community event." },
  { id: "support-alma-mater", category: "community", label: "Support Your Alma Mater", cost: 50, repeat: 52, blurb: "Give back to your alma mater with a personal gift." },
];

export const PERSONAL_LIFE_BY_ID = Object.fromEntries(PERSONAL_LIFE_ACTIVITIES.map((a) => [a.id, a]));

const TIMELINE_LIMIT = 200;

export function initPersonalLifeJournal(s) {
  const c = initCareer(s);
  if (!c.personalLife || typeof c.personalLife !== "object" || Array.isArray(c.personalLife)) c.personalLife = {};
  const pl = c.personalLife;
  if (!pl.done || typeof pl.done !== "object" || Array.isArray(pl.done)) pl.done = {};
  for (const [id, rec] of Object.entries(pl.done)) {
    if (!PERSONAL_LIFE_BY_ID[id] || !rec || typeof rec !== "object") delete pl.done[id];
  }
  if (!Array.isArray(pl.timeline)) pl.timeline = [];
  pl.timeline = pl.timeline.filter((e) => e && typeof e === "object");
  if (typeof pl.spent !== "number" || !Number.isFinite(pl.spent)) pl.spent = 0;
  return pl;
}

export function personalLifeActivityStatus(s, id) {
  const pl = initPersonalLifeJournal(s);
  const spec = PERSONAL_LIFE_BY_ID[id];
  if (!spec) return null;
  const rec = pl.done[id];
  const week = s.week || 0;
  const cash = roundCents(s.career.personalWealth || 0);
  let reason = "";
  if (spec.requires && !pl.done[spec.requires]) reason = "Requires: " + PERSONAL_LIFE_BY_ID[spec.requires].label;
  else if (!spec.repeat && rec) reason = "Completed";
  else if (spec.repeat && rec && week < rec.week + spec.repeat) {
    const left = rec.week + spec.repeat - week;
    reason = "Available again in " + left + " week" + (left === 1 ? "" : "s");
  } else if (cash + 1e-9 < spec.cost) reason = "Needs " + personalMoney(spec.cost) + " personal cash";
  return {
    spec,
    count: rec ? rec.count || 1 : 0,
    lastWeek: rec ? rec.week : null,
    completed: !spec.repeat && !!rec,
    available: !reason,
    reason,
  };
}

export function doPersonalLifeActivity(s, id) {
  const c = initCareer(s);
  const pl = initPersonalLifeJournal(s);
  const spec = PERSONAL_LIFE_BY_ID[id];
  check(spec, "Choose a valid Personal Life activity");
  const rec = pl.done[id];
  const week = s.week || 0;
  if (spec.requires && !pl.done[spec.requires]) {
    check(false, spec.label + " requires completing " + PERSONAL_LIFE_BY_ID[spec.requires].label + " first");
  }
  check(spec.repeat || !rec, "You already completed: " + spec.label);
  if (spec.repeat && rec && week < rec.week + spec.repeat) {
    const left = rec.week + spec.repeat - week;
    check(false, spec.label + " is available again in " + left + " week" + (left === 1 ? "" : "s"));
  }
  const cash = roundCents(c.personalWealth || 0);
  check(
    cash + 1e-9 >= spec.cost,
    "Insufficient personal cash for " + spec.label + ": needs " + personalMoney(spec.cost) + ", you have " + personalMoney(cash) + " in personal cash",
  );
  // Strictly personal cash. s.cash (studio cash) is never read or written here.
  c.personalWealth = roundCents(cash - spec.cost);
  const count = (rec ? rec.count || 1 : 0) + 1;
  pl.done[id] = { week, count, paid: roundCents((rec?.paid || 0) + spec.cost) };
  pl.spent = roundCents(pl.spent + spec.cost);
  const category = (PERSONAL_LIFE_CATEGORIES.find(([k]) => k === spec.category) || [])[1] || spec.category;
  pl.timeline.unshift({
    week,
    id: spec.id,
    category,
    label: spec.label,
    detail: spec.credential && count === 1 ? "Earned credential: " + spec.credential : spec.repeat ? (count > 1 ? "Experience #" + count : "Experience") : "Milestone",
    amount: -spec.cost,
    balanceAfter: c.personalWealth,
  });
  if (pl.timeline.length > TIMELINE_LIMIT) pl.timeline.length = TIMELINE_LIMIT;
  return spec;
}

export function personalLifeJournalSummary(s) {
  const pl = initPersonalLifeJournal(s);
  const statuses = PERSONAL_LIFE_ACTIVITIES.map((a) => personalLifeActivityStatus(s, a.id));
  const credentials = PERSONAL_LIFE_ACTIVITIES.filter((a) => a.credential && pl.done[a.id]).map((a) => a.credential);
  const milestones = PERSONAL_LIFE_ACTIVITIES.filter((a) => !a.repeat && pl.done[a.id]).length;
  const experiences = Object.entries(pl.done).reduce((n, [id, r]) => n + (PERSONAL_LIFE_BY_ID[id].repeat ? r.count || 1 : 0), 0);
  return {
    cash: roundCents(s.career.personalWealth || 0),
    statuses,
    credentials,
    milestones,
    experiences,
    spent: roundCents(pl.spent),
    timeline: pl.timeline,
  };
}

export function personalLifeAction(s, action, d = {}) {
  if (action === "doPersonalLifeActivity") {
    doPersonalLifeActivity(s, d.activity ?? d.id);
    return true;
  }
  return false;
}
