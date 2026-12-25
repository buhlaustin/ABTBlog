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
import { findUniversity } from "./universities.js";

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

  // Education (follow-up): repeatable extra degrees across a lifetime.
  { id: "additional-degree", category: "education", label: "Earn an Additional Degree", cost: 75, repeat: 26, credential: "Additional Degree", blurb: "Go back to school for another degree at any point in your career, with its own institution and major." },
];

export const PERSONAL_LIFE_BY_ID = Object.fromEntries(PERSONAL_LIFE_ACTIVITIES.map((a) => [a.id, a]));

const TIMELINE_LIMIT = 200;

// ---------------------------------------------------------------------------
// Education records: multiple degrees across a lifetime.
// Each degree record: { id, activity, degree, institution, major, state,
//   enrollmentYear, graduationYear, enrollmentWeek, graduationWeek, debtFree }
// institution / major are optional free text (catalog school or custom name).
// ---------------------------------------------------------------------------
export const EDUCATION_ACTIVITY_IDS = ["college-tuition", "college-graduate", "film-school-mfa", "executive-mba", "additional-degree"];

export const ADDITIONAL_DEGREE_TYPES = [
  "Bachelor's Degree",
  "Master's Degree",
  "MFA",
  "MBA",
  "Executive MBA",
  "PhD",
  "JD",
  "Certificate",
];

const MAX_DEGREES = 40;

export function simulatedYear(s, week = s.week || 0) {
  return (s.year || 2026) + Math.floor((week || 0) / 52);
}

function cleanText(v, max = 90) {
  if (typeof v !== "string" && typeof v !== "number") return "";
  return String(v).replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function cleanInstitution(v) {
  const t = cleanText(v);
  if (!t) return "";
  const hit = findUniversity(t);
  return hit ? hit.name : t;
}

export function cleanMajor(v) {
  return cleanText(v, 60);
}

function cleanDegreeType(v) {
  const t = cleanText(v, 40);
  if (!t) return "Additional Degree";
  const hit = ADDITIONAL_DEGREE_TYPES.find((d) => d.toLowerCase() === t.toLowerCase());
  return hit || t;
}

function intOrNull(v) {
  return typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null;
}

function sanitizeDegrees(pl) {
  if (!Array.isArray(pl.degrees)) pl.degrees = [];
  pl.degrees = pl.degrees
    .filter((d) => d && typeof d === "object" && !Array.isArray(d))
    .slice(-MAX_DEGREES)
    .map((d, i) => {
      const institution = cleanInstitution(d.institution);
      return {
        id: typeof d.id === "string" && d.id ? d.id.slice(0, 40) : "deg-" + (i + 1),
        activity: typeof d.activity === "string" ? d.activity.slice(0, 40) : "",
        degree: cleanText(d.degree, 40) || "Degree",
        institution,
        major: cleanMajor(d.major),
        state: (findUniversity(institution) || {}).state || "",
        enrollmentYear: intOrNull(d.enrollmentYear),
        graduationYear: intOrNull(d.graduationYear),
        enrollmentWeek: intOrNull(d.enrollmentWeek),
        graduationWeek: intOrNull(d.graduationWeek),
        debtFree: d.debtFree !== false,
      };
    });
  pl.almaMater = cleanInstitution(pl.almaMater);
}

// Older saves that completed generic education before institutions existed get
// degree records synthesized from the milestone weeks (no institution/major).
function backfillDegrees(s, pl) {
  const has = (activity) => pl.degrees.some((d) => d.activity === activity);
  const mk = (activity, degree, enrollWeek, gradWeek, major = "") => ({
    id: "deg-" + (pl.degrees.length + 1) + "-" + activity,
    activity,
    degree,
    institution: "",
    major,
    state: "",
    enrollmentYear: simulatedYear(s, enrollWeek),
    graduationYear: gradWeek == null ? null : simulatedYear(s, gradWeek),
    enrollmentWeek: enrollWeek,
    graduationWeek: gradWeek,
    debtFree: true,
  });
  const tuition = pl.done["college-tuition"];
  const grad = pl.done["college-graduate"];
  if ((tuition || grad) && !has("college-tuition")) {
    const ew = tuition ? tuition.week || 0 : grad.week || 0;
    pl.degrees.unshift(mk("college-tuition", "Bachelor's Degree", ew, grad ? grad.week || 0 : null));
  } else if (grad) {
    const b = pl.degrees.find((d) => d.activity === "college-tuition");
    if (b && b.graduationYear == null) {
      b.graduationYear = simulatedYear(s, grad.week || 0);
      b.graduationWeek = grad.week || 0;
    }
  }
  const mfa = pl.done["film-school-mfa"];
  if (mfa && !has("film-school-mfa")) pl.degrees.push(mk("film-school-mfa", "MFA", mfa.week || 0, mfa.week || 0));
  const mba = pl.done["executive-mba"];
  if (mba && !has("executive-mba")) pl.degrees.push(mk("executive-mba", "Executive MBA", mba.week || 0, mba.week || 0));
}

export function degreeYears(d) {
  if (d.enrollmentYear == null && d.graduationYear == null) return "";
  if (d.graduationYear == null) return "enrolled " + d.enrollmentYear;
  if (d.enrollmentYear == null || d.enrollmentYear === d.graduationYear) return String(d.graduationYear);
  return d.enrollmentYear + "–" + d.graduationYear;
}

// e.g. "Bachelor's Degree — Maryville College — Marketing (2016–2020)"
export function formatDegree(d) {
  let text = d.degree || "Degree";
  if (d.institution) text += " — " + d.institution;
  if (d.major && !(d.degree || "").toLowerCase().includes(d.major.toLowerCase())) text += " — " + d.major;
  const y = degreeYears(d);
  if (y) text += " (" + y + ")";
  return text;
}

// Credential badges. Without an institution/major the original generic labels are kept
// ("College Graduate (Debt-Free)", "Bachelor's Degree", "MFA, Film", "Executive MBA").
function degreeSuffix(d, withYears = true) {
  if (!d || (!d.institution && !d.major)) return "";
  let t = "";
  if (d.institution) t += " — " + d.institution;
  if (d.major) t += " — " + d.major;
  const y = withYears ? degreeYears(d) : "";
  if (y) t += " (" + y + ")";
  return t;
}

export function educationCredentials(pl) {
  const out = [];
  const bachelor = pl.degrees.find((d) => d.activity === "college-tuition");
  if (pl.done["college-tuition"]) out.push("College Graduate (Debt-Free)" + degreeSuffix(bachelor, false) + (bachelor && (bachelor.institution || bachelor.major) ? " (enrolled " + bachelor.enrollmentYear + ")" : ""));
  if (pl.done["college-graduate"]) out.push("Bachelor's Degree" + degreeSuffix(bachelor));
  if (pl.done["film-school-mfa"]) out.push("MFA, Film" + degreeSuffix(pl.degrees.find((d) => d.activity === "film-school-mfa")));
  if (pl.done["executive-mba"]) out.push("Executive MBA" + degreeSuffix(pl.degrees.find((d) => d.activity === "executive-mba")));
  for (const d of pl.degrees) if (d.activity === "additional-degree") out.push(formatDegree(d));
  return out;
}

function schoolPhrase(institution, major) {
  if (institution && major) return institution + " — " + major;
  return institution || major || "";
}

export function almaMaterOf(pl) {
  if (pl.almaMater) return pl.almaMater;
  const withSchool = pl.degrees.find((d) => d.institution);
  return withSchool ? withSchool.institution : "";
}

function nextDegreeId(pl) {
  return "deg-" + (pl.degrees.length + 1) + "-" + (pl.timeline.length + 1);
}

function recordEducation(s, pl, spec, week, details) {
  const institution = cleanInstitution(details.institution);
  const major = cleanMajor(details.major);
  const year = simulatedYear(s, week);
  const at = schoolPhrase(institution, major);
  let detail = null;
  if (spec.id === "college-tuition") {
    pl.degrees.push({
      id: nextDegreeId(pl),
      activity: "college-tuition",
      degree: "Bachelor's Degree",
      institution,
      major,
      state: (findUniversity(institution) || {}).state || "",
      enrollmentYear: year,
      graduationYear: null,
      enrollmentWeek: week,
      graduationWeek: null,
      debtFree: true,
    });
    detail = at ? "Paid off college tuition (debt-free) at " + at + " (enrolled " + year + ")" : null;
  } else if (spec.id === "college-graduate") {
    let rec =
      pl.degrees.find((d) => d.activity === "college-tuition" && d.graduationYear == null) ||
      pl.degrees.find((d) => d.activity === "college-tuition");
    if (!rec) {
      rec = { id: nextDegreeId(pl), activity: "college-tuition", degree: "Bachelor's Degree", institution: "", major: "", state: "", enrollmentYear: year, graduationYear: null, enrollmentWeek: week, graduationWeek: null, debtFree: true };
      pl.degrees.push(rec);
    }
    if (institution) {
      rec.institution = institution;
      rec.state = (findUniversity(institution) || {}).state || "";
    }
    if (major) rec.major = major;
    rec.graduationYear = year;
    rec.graduationWeek = week;
    const school = schoolPhrase(rec.institution, rec.major);
    detail = school ? (rec.institution ? "Graduated from " + school : "Earned credential: Bachelor's Degree — " + rec.major) + " (" + degreeYears(rec) + ")" : null;
  } else if (spec.id === "film-school-mfa" || spec.id === "executive-mba" || spec.id === "additional-degree") {
    const degree =
      spec.id === "film-school-mfa"
        ? "MFA"
        : spec.id === "executive-mba"
          ? "Executive MBA"
          : cleanDegreeType(details.degree ?? details.degreeKind ?? details.degreeType);
    const rec = {
      id: nextDegreeId(pl),
      activity: spec.id,
      degree,
      institution,
      major,
      state: (findUniversity(institution) || {}).state || "",
      enrollmentYear: year,
      graduationYear: year,
      enrollmentWeek: week,
      graduationWeek: week,
      debtFree: true,
    };
    pl.degrees.push(rec);
    detail = !institution && !major && spec.id !== "additional-degree" ? null :
      "Earned " + rec.degree +
      (rec.institution ? " from " + rec.institution : "") +
      (rec.major && !rec.degree.toLowerCase().includes(rec.major.toLowerCase()) ? " — " + rec.major : "") +
      " (" + year + ")";
  }
  if (institution && !pl.almaMater) pl.almaMater = institution;
  if (pl.degrees.length > MAX_DEGREES) pl.degrees.splice(0, pl.degrees.length - MAX_DEGREES);
  return detail;
}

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
  sanitizeDegrees(pl);
  backfillDegrees(s, pl);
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

export function doPersonalLifeActivity(s, id, details = {}) {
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
  let detail = spec.credential && count === 1 ? "Earned credential: " + spec.credential : spec.repeat ? (count > 1 ? "Experience #" + count : "Experience") : "Milestone";
  if (EDUCATION_ACTIVITY_IDS.includes(spec.id)) {
    const eduDetail = recordEducation(s, pl, spec, week, details && typeof details === "object" ? details : {});
    if (eduDetail) detail = eduDetail;
  } else if (spec.id === "support-alma-mater") {
    const alma = almaMaterOf(pl);
    detail = alma ? "Supported " + alma : "Supported your alma mater";
  }
  pl.timeline.unshift({
    week,
    id: spec.id,
    category,
    label: spec.label,
    detail,
    amount: -spec.cost,
    balanceAfter: c.personalWealth,
  });
  if (pl.timeline.length > TIMELINE_LIMIT) pl.timeline.length = TIMELINE_LIMIT;
  return spec;
}

export function personalLifeJournalSummary(s) {
  const pl = initPersonalLifeJournal(s);
  const statuses = PERSONAL_LIFE_ACTIVITIES.map((a) => personalLifeActivityStatus(s, a.id));
  const credentials = educationCredentials(pl).concat(
    PERSONAL_LIFE_ACTIVITIES.filter((a) => a.credential && pl.done[a.id] && !EDUCATION_ACTIVITY_IDS.includes(a.id)).map((a) => a.credential),
  );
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
    degrees: pl.degrees.map((d) => ({ ...d, years: degreeYears(d), text: formatDegree(d) })),
    almaMater: almaMaterOf(pl),
  };
}

export function personalLifeAction(s, action, d = {}) {
  if (action === "doPersonalLifeActivity") {
    doPersonalLifeActivity(s, d.activity ?? d.id, d);
    return true;
  }
  return false;
}
