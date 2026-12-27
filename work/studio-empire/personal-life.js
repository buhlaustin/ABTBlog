// Personal Life: optional personal experiences and adult milestones for the President.
// Everything here is paid strictly from the President's personal cash
// (s.career.personalWealth). Nothing in this module touches s.cash, the studio
// ledger, or studio operating expenses.
//
// Personal Life is 100% optional: there are no happiness, well-being, burnout,
// or relationship meters, and no penalties for ignoring it. Optional activities
// only record what the player chooses to do. Degree enrollment is the exception
// that bills annual tuition on the weekly tick while the player is attending.
//
// Units: every internal amount is in thousands of dollars ($K).
import { check } from "./world.js";
import { initCareer } from "./career.js";
import { roundCents, personalMoney } from "./personal-wealth.js";
import {
  canFinanceTuition,
  financeTuitionWithStudentLoan,
  studentLoanCapacity,
  tuitionShortfall,
  refreshDegreeFinanceBadges,
  studentLoanOutstanding,
  syncStudentLoanStatus,
} from "./personal-credit.js";
import {
  findUniversity,
  annualTuitionK,
  CUSTOM_ANNUAL_TUITION,
  DEGREE_TYPES,
  canonicalDegreeType,
  degreeMaxYears,
  degreeShortLabel,
  isGraduateDegree,
} from "./universities.js";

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
// legacy: kept so older saves retain completed one-time degrees; hidden from the Education UI.
export const PERSONAL_LIFE_ACTIVITIES = [
  // Education — one enroll / graduate path for every degree type.
  { id: "college-tuition", category: "education", label: "Enroll", cost: CUSTOM_ANNUAL_TUITION, blurb: "Enroll in the selected degree and pay this year's tuition from personal cash. Tuition is billed each academic year until you graduate." },
  { id: "college-graduate", category: "education", label: "Graduate", cost: 2, credential: "Degree", blurb: "Walk at graduation whenever you are ready. If you stay enrolled through the program's maximum years, graduation happens automatically." },
  { id: "film-school-mfa", category: "education", label: "Film School / MFA", cost: 90, credential: "MFA, Film", legacy: true, blurb: "Enroll in a graduate film program and pay the tuition in full." },
  { id: "executive-mba", category: "education", label: "Executive MBA", cost: 180, credential: "Executive MBA", legacy: true, blurb: "Complete an executive MBA program, paid in full from personal cash." },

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

  // Legacy extra-degree shortcut, retained for save compatibility.
  { id: "additional-degree", category: "education", label: "Earn an Additional Degree", cost: 75, repeat: 26, credential: "Additional Degree", legacy: true, blurb: "Go back to school for another degree at any point in your career, with its own institution and major." },
];

export const PERSONAL_LIFE_BY_ID = Object.fromEntries(PERSONAL_LIFE_ACTIVITIES.map((a) => [a.id, a]));

const TIMELINE_LIMIT = 200;
const LEGACY_DEGREE_SHORTCUTS = ["film-school-mfa", "executive-mba", "additional-degree"];

// ---------------------------------------------------------------------------
// Education records: multiple degrees across a lifetime.
// Each degree record: { id, activity, degree, institution, major, state,
//   enrollmentYear, graduationYear, enrollmentWeek, graduationWeek, debtFree }
// institution / major are optional free text (catalog school or custom name).
// ---------------------------------------------------------------------------
export const EDUCATION_ACTIVITY_IDS = ["college-tuition", "college-graduate", "film-school-mfa", "executive-mba", "additional-degree"];

export const ADDITIONAL_DEGREE_TYPES = DEGREE_TYPES;
export { DEGREE_TYPES };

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

function enrollmentDegreeType(v) {
  return canonicalDegreeType(cleanText(v, 40) || "Bachelor's Degree");
}

function intOrNull(v) {
  return typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null;
}

function isBachelorsDegree(d) {
  if (!d) return false;
  const label = String(d.degree || "");
  if (/bachelor/i.test(label)) return true;
  return d.activity === "college-tuition" && (!label || label === "Degree" || label === "Bachelor's Degree");
}

function openDegree(pl) {
  return (pl.degrees || []).find((d) => d.graduationYear == null) || null;
}

function enrollmentMaxYears(pl) {
  if (pl?.college?.maxYears) return pl.college.maxYears;
  const rec = openDegree(pl);
  return degreeMaxYears(rec?.degree || pl?.college?.degreeType || "Bachelor's Degree");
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
        financed: !!d.financed,
        paidOff: !!d.paidOff,
        debtFree: d.financed ? d.debtFree === true : d.debtFree !== false,
      };
    });
  pl.almaMater = cleanInstitution(pl.almaMater);
  sanitizeCollege(pl);
}

function clampTuitionPaid(v) {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? roundCents(v) : 0;
}

function sanitizeCollege(pl) {
  const c = pl.college;
  if (!c || typeof c !== "object" || Array.isArray(c)) {
    pl.college = null;
    return;
  }
  const institution = cleanInstitution(c.institution);
  const degreeType = enrollmentDegreeType(c.degreeType || openDegree(pl)?.degree || "Bachelor's Degree");
  const maxYears = degreeMaxYears(degreeType);
  const storedTuition = typeof c.annualTuition === "number" && Number.isFinite(c.annualTuition) && c.annualTuition > 0 ? roundCents(c.annualTuition) : 0;
  pl.college = {
    active: !!c.active,
    institution,
    major: cleanMajor(c.major),
    degreeType,
    maxYears,
    enrollmentWeek: intOrNull(c.enrollmentWeek) ?? 0,
    enrollmentYear: intOrNull(c.enrollmentYear),
    annualTuition: storedTuition || annualTuitionK(institution || c.institution, degreeType),
    yearsBilled: Math.max(0, Math.min(maxYears, intOrNull(c.yearsBilled) ?? 0)),
    lastBillWeek: intOrNull(c.lastBillWeek),
    prepaidCredit: clampTuitionPaid(c.prepaidCredit),
    tuitionPaid: clampTuitionPaid(c.tuitionPaid),
    pendingBill: !!c.pendingBill,
    financed: !!c.financed,
  };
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
    financed: false,
    paidOff: false,
  });
  const tuition = pl.done["college-tuition"];
  const grad = pl.done["college-graduate"];
  if ((tuition || grad) && !has("college-tuition") && !pl.degrees.some((d) => isBachelorsDegree(d))) {
    const ew = tuition ? tuition.week || 0 : grad.week || 0;
    pl.degrees.unshift(mk("college-tuition", "Bachelor's Degree", ew, grad ? grad.week || 0 : null));
  } else if (grad) {
    const b = pl.degrees.find((d) => isBachelorsDegree(d) && d.graduationYear == null) || pl.degrees.find((d) => d.activity === "college-tuition");
    if (b && b.graduationYear == null && !pl.college?.active) {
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

export function collegeYearNumber(s, pl) {
  const college = pl?.college;
  const rec = openDegree(pl);
  const enrollWeek = college?.enrollmentWeek ?? rec?.enrollmentWeek ?? 0;
  const elapsed = Math.max(0, (s?.week || 0) - enrollWeek);
  return Math.min(enrollmentMaxYears(pl), Math.floor(elapsed / 52) + 1);
}

export function currentlyEnrolled(pl) {
  if (!pl) return false;
  if (pl.college?.active) return true;
  return !!(openDegree(pl) && (pl.college || pl.done?.["college-tuition"]));
}

export function earnedDegrees(pl) {
  return (pl.degrees || []).filter((d) => d.graduationYear != null);
}

export function hasBachelorsDegree(pl) {
  if (!pl) return false;
  if (earnedDegrees(pl).some((d) => isBachelorsDegree(d))) return true;
  return !!(pl.done?.["college-graduate"] && !currentlyEnrolled(pl));
}

export function graduateEnrollmentBlocked(s, pl, degreeType) {
  if (!isGraduateDegree(degreeType)) return "";
  if (s?.mode === "Sandbox") return "";
  if (hasBachelorsDegree(pl)) return "";
  return "Career Mode requires a Bachelor's Degree first";
}

export function formatEnrollment(s, pl) {
  const rec = openDegree(pl) || pl.college;
  if (!rec && !currentlyEnrolled(pl)) return "";
  const degree = rec?.degree || pl.college?.degreeType || "Bachelor's Degree";
  const institution = rec?.institution || pl.college?.institution || "";
  const major = rec?.major || pl.college?.major || "";
  const yearNum = collegeYearNumber(s, pl);
  const maxYears = enrollmentMaxYears(pl);
  const tuition = pl.college?.annualTuition ?? annualTuitionK(institution, degree);
  let text = "Currently Enrolled: " + degree;
  if (institution) text += " — " + institution;
  if (major) text += " — " + major;
  text += " · Year " + yearNum + " of max " + maxYears + " · " + personalMoney(tuition) + "/yr";
  return text;
}

export function collegeGraduateBadge(d) {
  if (d?.financed && d?.debtFree) return "College Graduate (Paid off)";
  if (d?.financed) return "College Graduate (Financed)";
  return "College Graduate (Debt-Free)";
}

export function degreeFinanceBadge(d) {
  if (!d) return "";
  if (d.financed && d.debtFree) return "Paid off";
  if (d.financed) return "Financed";
  if (d.debtFree) return "Debt-free";
  return "";
}

function credentialForDegree(d, { firstBachelor = false } = {}) {
  const bare = !d.institution && !d.major;
  if (d.activity === "film-school-mfa") return "MFA, Film" + degreeSuffix(d);
  if (d.activity === "executive-mba") return "Executive MBA" + degreeSuffix(d);
  if (firstBachelor && isBachelorsDegree(d)) return "Bachelor's Degree" + degreeSuffix(d);
  if (bare) return d.degree || "Degree";
  return formatDegree(d);
}

export function educationCredentials(pl, s) {
  const out = [];
  if (currentlyEnrolled(pl)) out.push(formatEnrollment(s || { week: 0 }, pl));
  const earned = earnedDegrees(pl);
  let sawBachelor = false;
  for (const d of earned) {
    if (isBachelorsDegree(d) && !sawBachelor) {
      out.push(collegeGraduateBadge(d) + degreeSuffix(d, false) + (d.institution || d.major ? " (enrolled " + d.enrollmentYear + ")" : ""));
      out.push(credentialForDegree(d, { firstBachelor: true }));
      sawBachelor = true;
    } else {
      out.push(credentialForDegree(d));
    }
  }
  return out;
}

export function educationCredentialSummary(pl, s) {
  const earned = earnedDegrees(pl);
  if (!earned.length) {
    if (currentlyEnrolled(pl)) {
      const rec = openDegree(pl) || pl.college;
      return "Enrolled · " + degreeShortLabel(rec?.degree || pl.college?.degreeType);
    }
    return "None yet";
  }
  if (earned.length === 1) {
    const d = earned[0];
    const short = degreeShortLabel(d.degree);
    return d.institution ? short + " · " + d.institution : short;
  }
  return earned.length + " Degrees · " + earned.map((d) => degreeShortLabel(d.degree)).join(", ");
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

function recordEnrollment(s, pl, week, details) {
  const institution = cleanInstitution(details.institution);
  const major = cleanMajor(details.major);
  const degree = enrollmentDegreeType(details.degree ?? details.degreeKind ?? details.degreeType);
  const year = simulatedYear(s, week);
  const maxYears = degreeMaxYears(degree);
  const tuition = annualTuitionK(institution, degree);
  pl.degrees.push({
    id: nextDegreeId(pl),
    activity: "college-tuition",
    degree,
    institution,
    major,
    state: (findUniversity(institution) || {}).state || "",
    enrollmentYear: year,
    graduationYear: null,
    enrollmentWeek: week,
    graduationWeek: null,
    debtFree: true,
    financed: false,
    paidOff: false,
  });
  if (institution && !pl.almaMater) pl.almaMater = institution;
  if (pl.degrees.length > MAX_DEGREES) pl.degrees.splice(0, pl.degrees.length - MAX_DEGREES);
  const at = schoolPhrase(institution, major);
  return at
    ? "Enrolled in " + degree + " at " + at + " (Year 1 of max " + maxYears + "). Year 1 tuition " + personalMoney(tuition) + "."
    : "Enrolled in " + degree + " (Year 1 of max " + maxYears + "). Year 1 tuition " + personalMoney(tuition) + ".";
}

function bachelorRecord(pl) {
  return pl.degrees.find((d) => isBachelorsDegree(d)) || null;
}

function pushTimeline(pl, entry) {
  pl.timeline.unshift(entry);
  if (pl.timeline.length > TIMELINE_LIMIT) pl.timeline.length = TIMELINE_LIMIT;
}

function startCollegeEnrollment(s, pl, week, institution, major, tuition, degreeType, prepaidCredit = 0) {
  const degree = enrollmentDegreeType(degreeType);
  pl.college = {
    active: true,
    institution,
    major,
    degreeType: degree,
    maxYears: degreeMaxYears(degree),
    enrollmentWeek: week,
    enrollmentYear: simulatedYear(s, week),
    annualTuition: tuition,
    yearsBilled: 1,
    lastBillWeek: week,
    prepaidCredit: roundCents(Math.max(0, prepaidCredit)),
    tuitionPaid: tuition,
    pendingBill: false,
    financed: false,
  };
}

function stopCollegeEnrollment(pl) {
  if (pl.college) {
    pl.college.active = false;
    pl.college.pendingBill = false;
  }
}

function chargeCollegeYear(s, pl, week, { log = true } = {}) {
  const college = pl.college;
  const maxYears = enrollmentMaxYears(pl);
  if (!college?.active || college.yearsBilled >= maxYears) return false;
  const tuition = college.annualTuition;
  const fromCredit = Math.min(college.prepaidCredit, tuition);
  const fromCash = roundCents(tuition - fromCredit);
  let cash = roundCents(s.career.personalWealth || 0);
  if (fromCash > cash + 1e-9) {
    const shortfall = roundCents(fromCash - cash);
    if (studentLoanCapacity(s) + 1e-9 >= shortfall) {
      financeTuitionWithStudentLoan(s, shortfall, {
        degreeType: college.degreeType,
        graduate: isGraduateDegree(college.degreeType),
      });
      college.financed = true;
      cash = roundCents(s.career.personalWealth || 0);
    } else {
      college.pendingBill = true;
      return false;
    }
  }
  college.prepaidCredit = roundCents(college.prepaidCredit - fromCredit);
  if (fromCash > 0) {
    s.career.personalWealth = roundCents(cash - fromCash);
    pl.spent = roundCents(pl.spent + fromCash);
  }
  college.tuitionPaid = roundCents((college.tuitionPaid || 0) + tuition);
  college.yearsBilled += 1;
  college.lastBillWeek = week;
  college.pendingBill = false;
  if (log) {
    const school = schoolPhrase(college.institution, college.major);
    pushTimeline(pl, {
      week,
      id: "college-tuition",
      category: "Education",
      label: "Tuition",
      detail:
        "Year " +
        college.yearsBilled +
        " tuition" +
        (college.degreeType ? " for " + college.degreeType : "") +
        (school ? " at " + school : "") +
        (fromCredit > 0 && fromCash <= 0 ? " covered by prepaid tuition" : fromCredit > 0 ? " (" + personalMoney(fromCredit) + " prepaid credit applied)" : ""),
      amount: -fromCash,
      balanceAfter: s.career.personalWealth,
    });
  }
  return true;
}

function finishCollegeGraduation(s, pl, week, { auto = false, fee = 0 } = {}) {
  let rec = openDegree(pl);
  const year = simulatedYear(s, week);
  if (!rec) {
    rec = {
      id: nextDegreeId(pl),
      activity: "college-tuition",
      degree: pl.college?.degreeType || "Bachelor's Degree",
      institution: pl.college?.institution || "",
      major: pl.college?.major || "",
      state: (findUniversity(pl.college?.institution) || {}).state || "",
      enrollmentYear: pl.college?.enrollmentYear ?? year,
      graduationYear: null,
      enrollmentWeek: pl.college?.enrollmentWeek ?? week,
      graduationWeek: null,
      debtFree: true,
      financed: !!pl.college?.financed,
      paidOff: false,
    };
    pl.degrees.push(rec);
  }
  rec.graduationYear = year;
  rec.graduationWeek = week;
  rec.financed = !!(rec.financed || pl.college?.financed);
  rec.debtFree = rec.financed ? studentLoanOutstanding(s) <= 1e-9 : true;
  rec.paidOff = !!(rec.financed && rec.debtFree);
  stopCollegeEnrollment(pl);
  if (isBachelorsDegree(rec)) {
    const prev = pl.done["college-graduate"];
    pl.done["college-graduate"] = { week, count: (prev?.count || 0) + 1, paid: roundCents((prev?.paid || 0) + fee) };
  }
  if (auto) {
    const school = schoolPhrase(rec.institution, rec.major);
    const maxYears = degreeMaxYears(rec.degree);
    pushTimeline(pl, {
      week,
      id: "college-graduate",
      category: "Education",
      label: "Graduate",
      detail: school
        ? "Automatically graduated with " + rec.degree + " from " + school + " after " + maxYears + " years (" + degreeYears(rec) + ")"
        : "Automatically graduated with " + rec.degree + " after " + maxYears + " years",
      amount: 0,
      balanceAfter: s.career.personalWealth,
    });
  }
  return rec;
}

function migrateCollegeEnrollment(s, pl) {
  const tuitionDone = pl.done["college-tuition"];
  const gradDone = pl.done["college-graduate"];
  const open = openDegree(pl);
  const bachelor = bachelorRecord(pl);

  if (open) {
    if (!pl.college?.active) {
      const institution = open.institution || "";
      const major = open.major || "";
      const degreeType = enrollmentDegreeType(open.degree || "Bachelor's Degree");
      const annual = annualTuitionK(institution, degreeType);
      const enrollmentWeek = open.enrollmentWeek ?? tuitionDone?.week ?? 0;
      const paid = clampTuitionPaid(tuitionDone?.paid);
      const legacyPrepaid = isBachelorsDegree(open) && paid >= 120;
      const covered = legacyPrepaid ? Math.min(annual, paid) : annual;
      startCollegeEnrollment(s, pl, enrollmentWeek, institution, major, annual, degreeType, legacyPrepaid ? Math.max(0, paid - covered) : 0);
      if (legacyPrepaid) pl.college.tuitionPaid = covered;
      pl.college.enrollmentYear = open.enrollmentYear ?? simulatedYear(s, enrollmentWeek);
    } else if (!pl.college.degreeType) {
      pl.college.degreeType = enrollmentDegreeType(open.degree);
      pl.college.maxYears = degreeMaxYears(pl.college.degreeType);
    }
    const elapsed = Math.max(0, (s.week || 0) - (pl.college.enrollmentWeek || 0));
    if (elapsed >= enrollmentMaxYears(pl) * 52) {
      finishCollegeGraduation(s, pl, s.week || 0, { auto: true, fee: 0 });
    }
    return;
  }

  if (gradDone && bachelor && bachelor.graduationYear == null) {
    bachelor.graduationYear = simulatedYear(s, gradDone.week || 0);
    bachelor.graduationWeek = gradDone.week || 0;
  }
  if (!openDegree(pl)) stopCollegeEnrollment(pl);

  if (!tuitionDone || gradDone) return;

  // Legacy $120K "Attend College" without graduation becomes active enrollment.
  if (bachelor && bachelor.graduationYear != null && !gradDone) {
    bachelor.graduationYear = null;
    bachelor.graduationWeek = null;
  }
}

export function personalCollegeWeek(s) {
  const pl = initPersonalLifeJournal(s);
  if (!currentlyEnrolled(pl) || !pl.college?.active) return;
  const week = s.week || 0;
  const maxYears = enrollmentMaxYears(pl);
  const elapsed = Math.max(0, week - (pl.college.enrollmentWeek || 0));
  const yearsDue = Math.min(maxYears, Math.floor(elapsed / 52) + 1);
  while (pl.college.yearsBilled < yearsDue) {
    if (!chargeCollegeYear(s, pl, week)) break;
  }
  if (elapsed >= maxYears * 52) {
    finishCollegeGraduation(s, pl, week, { auto: true, fee: 0 });
    syncStudentLoanStatus(s);
  }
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
  migrateCollegeEnrollment(s, pl);
  return pl;
}

function quotedEnrollmentTuition(pl, details = {}) {
  if (currentlyEnrolled(pl) && pl.college?.annualTuition) return pl.college.annualTuition;
  const institution = cleanInstitution(details.institution ?? pl.college?.institution ?? "");
  const degree = enrollmentDegreeType(details.degree ?? details.degreeType ?? pl.college?.degreeType ?? "Bachelor's Degree");
  return annualTuitionK(institution, degree);
}

export function personalLifeActivityStatus(s, id, details = {}) {
  const pl = initPersonalLifeJournal(s);
  const spec = PERSONAL_LIFE_BY_ID[id];
  if (!spec) return null;
  const rec = pl.done[id];
  const week = s.week || 0;
  const cash = roundCents(s.career.personalWealth || 0);
  const degree = enrollmentDegreeType(details.degree ?? details.degreeType ?? "Bachelor's Degree");
  const cost = id === "college-tuition" ? quotedEnrollmentTuition(pl, details) : spec.cost;
  let reason = "";
  if (spec.legacy) reason = "Use Enroll to start a degree program";
  else if (id === "college-tuition") {
    if (currentlyEnrolled(pl)) reason = "Currently enrolled";
    else {
      const blocked = graduateEnrollmentBlocked(s, pl, degree);
      if (blocked) reason = blocked;
      else if (cash + 1e-9 < cost && !canFinanceTuition(s, cost)) reason = "Needs " + personalMoney(cost) + " personal cash";
    }
  } else if (id === "college-graduate") {
    if (!currentlyEnrolled(pl)) reason = "Requires: Enroll";
    else if (cash + 1e-9 < cost) reason = "Needs " + personalMoney(cost) + " personal cash";
  } else if (spec.requires && !pl.done[spec.requires]) reason = "Requires: " + PERSONAL_LIFE_BY_ID[spec.requires].label;
  else if (!spec.repeat && rec) reason = "Completed";
  else if (spec.repeat && rec && week < rec.week + spec.repeat) {
    const left = rec.week + spec.repeat - week;
    reason = "Available again in " + left + " week" + (left === 1 ? "" : "s");
  } else if (cash + 1e-9 < cost) reason = "Needs " + personalMoney(cost) + " personal cash";
  return {
    spec: { ...spec, cost },
    count: rec ? rec.count || 1 : 0,
    lastWeek: rec ? rec.week : null,
    completed: id === "college-tuition" || id === "college-graduate" ? false : !spec.repeat && !!rec,
    available: !reason,
    reason,
    enrolled: id === "college-tuition" && currentlyEnrolled(pl),
  };
}

export function doPersonalLifeActivity(s, id, details = {}) {
  const c = initCareer(s);
  const pl = initPersonalLifeJournal(s);
  const spec = PERSONAL_LIFE_BY_ID[id];
  check(spec, "Choose a valid Personal Life activity");
  const rec = pl.done[id];
  const week = s.week || 0;
  const eduDetails = details && typeof details === "object" ? details : {};
  if (LEGACY_DEGREE_SHORTCUTS.includes(id)) {
    check(false, "Use Enroll to start a degree program");
  }
  if (spec.requires && !pl.done[spec.requires]) {
    check(false, spec.label + " requires completing " + PERSONAL_LIFE_BY_ID[spec.requires].label + " first");
  }
  if (id === "college-graduate") {
    check(currentlyEnrolled(pl), "Graduate requires completing Enroll first");
  } else if (id === "college-tuition") {
    check(!currentlyEnrolled(pl), "You are already enrolled");
    const degree = enrollmentDegreeType(eduDetails.degree ?? eduDetails.degreeKind ?? eduDetails.degreeType);
    const blocked = graduateEnrollmentBlocked(s, pl, degree);
    check(!blocked, blocked);
  } else {
    check(spec.repeat || !rec, "You already completed: " + spec.label);
  }
  if (spec.repeat && rec && week < rec.week + spec.repeat) {
    const left = rec.week + spec.repeat - week;
    check(false, spec.label + " is available again in " + left + " week" + (left === 1 ? "" : "s"));
  }
  const institution = cleanInstitution(eduDetails.institution);
  const degree = enrollmentDegreeType(eduDetails.degree ?? eduDetails.degreeKind ?? eduDetails.degreeType);
  const cost = id === "college-tuition" ? annualTuitionK(institution, degree) : spec.cost;
  let cash = roundCents(c.personalWealth || 0);
  const wantsStudentLoan = id === "college-tuition" && (eduDetails.finance === "student-loan" || eduDetails.studentLoan === true || eduDetails.studentLoan === "1");
  if (cash + 1e-9 < cost) {
    if (wantsStudentLoan && canFinanceTuition(s, cost)) {
      financeTuitionWithStudentLoan(s, tuitionShortfall(s, cost), {
        degreeType: degree,
        graduate: isGraduateDegree(degree),
      });
      cash = roundCents(c.personalWealth || 0);
    } else {
      check(
        false,
        "Insufficient personal cash for " + spec.label + ": needs " + personalMoney(cost) + ", you have " + personalMoney(cash) + " in personal cash",
      );
    }
  }
  // Strictly personal cash. s.cash (studio cash) is never read or written here.
  c.personalWealth = roundCents(cash - cost);
  const count = (rec ? rec.count || 1 : 0) + 1;
  pl.done[id] = { week, count, paid: roundCents((rec?.paid || 0) + cost) };
  pl.spent = roundCents(pl.spent + cost);
  const category = (PERSONAL_LIFE_CATEGORIES.find(([k]) => k === spec.category) || [])[1] || spec.category;
  let detail = spec.credential && count === 1 ? "Earned credential: " + spec.credential : spec.repeat ? (count > 1 ? "Experience #" + count : "Experience") : "Milestone";
  if (id === "college-tuition") {
    detail = recordEnrollment(s, pl, week, { ...eduDetails, degree });
    startCollegeEnrollment(s, pl, week, institution, cleanMajor(eduDetails.major), cost, degree, 0);
    if (wantsStudentLoan || studentLoanOutstanding(s) > 1e-9) {
      pl.college.financed = true;
      const recOpen = pl.degrees.find((d) => d.graduationYear == null);
      if (recOpen) {
        recOpen.financed = true;
        recOpen.debtFree = false;
      }
      if (wantsStudentLoan) detail += " Tuition financed with a student loan.";
    }
    refreshDegreeFinanceBadges(s);
    syncStudentLoanStatus(s);
  } else if (id === "college-graduate") {
    const graduated = finishCollegeGraduation(s, pl, week, { auto: false, fee: cost });
    const school = schoolPhrase(graduated.institution, graduated.major);
    detail = school
      ? "Graduated with " + graduated.degree + " from " + school + " (" + degreeYears(graduated) + ")"
      : "Earned credential: " + graduated.degree;
    syncStudentLoanStatus(s);
  } else if (spec.id === "support-alma-mater") {
    const alma = almaMaterOf(pl);
    detail = alma ? "Supported " + alma : "Supported your alma mater";
  }
  pushTimeline(pl, {
    week,
    id: spec.id,
    category,
    label: spec.label,
    detail,
    amount: -cost,
    balanceAfter: c.personalWealth,
  });
  return spec;
}

export function personalLifeJournalSummary(s) {
  const pl = initPersonalLifeJournal(s);
  const statuses = PERSONAL_LIFE_ACTIVITIES.map((a) => personalLifeActivityStatus(s, a.id));
  const credentials = educationCredentials(pl, s).concat(
    PERSONAL_LIFE_ACTIVITIES.filter((a) => a.credential && pl.done[a.id] && !EDUCATION_ACTIVITY_IDS.includes(a.id)).map((a) => a.credential),
  );
  const milestones = PERSONAL_LIFE_ACTIVITIES.filter((a) => !a.repeat && pl.done[a.id]).length;
  const experiences = Object.entries(pl.done).reduce((n, [id, r]) => n + (PERSONAL_LIFE_BY_ID[id].repeat ? r.count || 1 : 0), 0);
  const enrolled = currentlyEnrolled(pl);
  const earned = earnedDegrees(pl).map((d) => ({ ...d, years: degreeYears(d), text: formatDegree(d) }));
  return {
    cash: roundCents(s.career.personalWealth || 0),
    statuses,
    credentials,
    credentialSummary: educationCredentialSummary(pl, s),
    milestones,
    experiences,
    spent: roundCents(pl.spent),
    timeline: pl.timeline,
    degrees: pl.degrees.map((d) => ({ ...d, years: degreeYears(d), text: formatDegree(d) })),
    earnedDegrees: earned,
    enrolled,
    enrollmentText: enrolled ? formatEnrollment(s, pl) : "",
    college: pl.college ? { ...pl.college, yearNumber: collegeYearNumber(s, pl) } : null,
    almaMater: almaMaterOf(pl),
    careerMode: s.mode !== "Sandbox",
    hasBachelors: hasBachelorsDegree(pl),
  };
}

export function personalLifeAction(s, action, d = {}) {
  if (action === "doPersonalLifeActivity") {
    doPersonalLifeActivity(s, d.activity ?? d.id, d);
    return true;
  }
  return false;
}
