import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { programTuitionK, programMaxYears } from "../work/studio-empire/universities.js";
import {
  personalLifeJournalSummary,
  personalLifeActivityStatus,
  currentlyEnrolled,
} from "../work/studio-empire/personal-life.js";
import { personalLifeJournalPanel } from "../work/studio-empire/personal-life-ui.js";
import { money } from "../work/studio-empire/currency.js";

function fresh(personal = 0, year = 2016) {
  const s = create(
    { studio: "Atlas", producer: "Jo", year, level: 1, cash: 100000, mode: "Sandbox", noIncident: true, rivals: 0, accept: true },
    7,
  );
  s.career.personalWealth = personal;
  if (s.execSuite?.seats?.President) s.execSuite.seats.President.baseSalary = 0;
  return s;
}
const act = (s, id, extra = {}) => command(s, "doPersonalLifeActivity", { id, ...extra });
function advanceWeeks(s, weeks) {
  const target = (s.week || 0) + weeks;
  while ((s.week || 0) < target) {
    const before = s.week || 0;
    const step = Math.min(52, target - before);
    s = command(s, "advance", { weeks: step });
    if ((s.week || 0) <= before) s = command(s, "advance", { weeks: 1 });
  }
  return s;
}
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, (msg || "") + ` expected ${b}, got ${a}`);
const helpers = {
  esc: (x) => String(x ?? ""),
  money,
  exact: money,
  date: () => "",
  panel: (title, body) => `<section><h3>${title}</h3>${body}</section>`,
  stats: (items) => '<div class="stats">' + items.map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>").join("") + "</div>",
  table: () => "",
};

test("tuition scales by school and degree type, with no flat MFA/MBA shortcuts", () => {
  assert.equal(programTuitionK("Maryville College", "Bachelor's Degree"), 40);
  const mfa = programTuitionK("Maryville College", "Film School / MFA");
  const emba = programTuitionK("Maryville College", "Executive MBA");
  assert.ok(mfa > 40, "MFA annual tuition " + mfa);
  assert.ok(emba > mfa, "Executive MBA annual tuition " + emba);
  assert.equal(programMaxYears("Bachelor's Degree"), 5);
  assert.equal(programMaxYears("Associate's Degree"), 3);
  assert.equal(programMaxYears("Film School / MFA"), 3);
  assert.equal(programMaxYears("Executive MBA"), 3);
  assert.equal(programMaxYears("PhD / Doctorate"), 6);
  assert.equal(programMaxYears("Certificate"), 2);
});

test("Bachelor's, Film School / MFA, and Executive MBA all use enrollment, annual tuition, and graduation", () => {
  for (const degree of ["Bachelor's Degree", "Film School / MFA", "Executive MBA"]) {
    let s = fresh(2000);
    const tuition = programTuitionK("Maryville College", degree);
    s = act(s, "college-tuition", { institution: "Maryville College", major: "Marketing", degree });
    near(s.career.personalWealth, 2000 - tuition, degree + " year-1 tuition");
    let p = personalLifeJournalSummary(s);
    assert.equal(p.enrolled, true, degree);
    assert.equal(currentlyEnrolled(s.career.personalLife), true, degree);
    assert.equal(p.earnedDegrees.length, 0, degree);
    assert.equal(p.college.degree, degree);
    assert.equal(p.college.annualTuition, tuition);
    assert.match(p.enrollmentText, new RegExp("Currently Enrolled: " + degree.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + " — Maryville College"));
    assert.equal(personalLifeActivityStatus(s, "college-graduate").available, true);
    s = command(s, "advance", { weeks: 52 });
    near(s.career.personalWealth, 2000 - tuition * 2, degree + " year-2 tuition");
    s = act(s, "college-graduate");
    p = personalLifeJournalSummary(s);
    assert.equal(p.enrolled, false, degree);
    assert.equal(p.earnedDegrees.length, 1, degree);
    assert.equal(p.earnedDegrees[0].degree, degree);
    assert.equal(p.earnedDegrees[0].institution, "Maryville College");
    assert.ok(p.earnedDegrees[0].debtFree);
  }
});

test("Bachelor's then Executive MBA lists both degrees and never offers a cheaper shortcut", () => {
  let s = fresh(3000);
  s = act(s, "college-tuition", { institution: "Maryville College", major: "Business Administration", degree: "Bachelor's Degree" });
  s = act(s, "college-graduate");
  let p = personalLifeJournalSummary(s);
  assert.equal(p.earnedDegrees.length, 1);
  assert.equal(personalLifeActivityStatus(s, "college-tuition").available, true);
  const htmlAfterBachelor = personalLifeJournalPanel(s, helpers);
  assert.match(htmlAfterBachelor, /Degrees Earned \(1\)/);
  assert.doesNotMatch(htmlAfterBachelor, /data-personal-life-item="executive-mba"/);
  assert.doesNotMatch(htmlAfterBachelor, /Needs \$180,000 personal cash/);
  assert.doesNotMatch(htmlAfterBachelor, /Needs \$75,000 personal cash/);

  const embaTuition = programTuitionK("University of Tennessee, Knoxville", "Executive MBA");
  const before = s.career.personalWealth;
  s = act(s, "college-tuition", { institution: "University of Tennessee, Knoxville", major: "Business Administration", degree: "Executive MBA" });
  near(s.career.personalWealth, before - embaTuition);
  p = personalLifeJournalSummary(s);
  assert.equal(p.enrolled, true);
  assert.match(p.enrollmentText, /Currently Enrolled: Executive MBA — University of Tennessee, Knoxville/);
  s = act(s, "college-graduate");
  p = personalLifeJournalSummary(s);
  assert.equal(p.earnedDegrees.length, 2);
  assert.deepEqual(p.earnedDegrees.map((d) => d.degree), ["Bachelor's Degree", "Executive MBA"]);
  assert.ok(p.credentials.some((c) => /Bachelor's Degree — Maryville College/.test(c)), p.credentials.join(" | "));
  assert.ok(p.credentials.some((c) => /Executive MBA — University of Tennessee, Knoxville/.test(c)), p.credentials.join(" | "));
  const html = personalLifeJournalPanel(s, helpers);
  assert.match(html, /Degrees Earned \(2\)/);
  assert.match(html, /Debt-free/);
});

test("max-year auto-graduation works for certificate, associate, MFA, and PhD programs", () => {
  const cases = [
    ["Certificate", 2],
    ["Associate's Degree", 3],
    ["Film School / MFA", 3],
    ["PhD / Doctorate", 6],
  ];
  for (const [degree, maxYears] of cases) {
    let s = fresh(5000);
    const tuition = programTuitionK("Maryville College", degree);
    s = act(s, "college-tuition", { institution: "Maryville College", major: "Film Production", degree });
    s = advanceWeeks(s, 52 * maxYears - 1);
    let p = personalLifeJournalSummary(s);
    assert.equal(p.enrolled, true, degree + " still enrolled the week before the cap");
    assert.equal(p.college.yearsBilled, maxYears, degree);
    near(s.career.personalWealth, 5000 - tuition * maxYears, degree + " billed max years");
    s = command(s, "advance", { weeks: 1 });
    p = personalLifeJournalSummary(s);
    assert.equal(p.enrolled, false, degree + " auto-graduated");
    assert.equal(p.earnedDegrees.length, 1, degree);
    assert.equal(p.earnedDegrees[0].degree, degree);
    near(s.career.personalWealth, 5000 - tuition * maxYears, degree + " no extra year of tuition");
    assert.ok(p.timeline.some((e) => /Automatically graduated/.test(e.detail || "")), degree);
  }
});

test("legacy MFA, MBA, bachelor's, and additional-degree saves keep credentials, alma mater, and spending", () => {
  const old = fresh(250);
  old.week = 320;
  old.career.personalLife = {
    done: {
      "college-tuition": { week: 5, count: 1, paid: 120 },
      "college-graduate": { week: 180, count: 1, paid: 2 },
      "film-school-mfa": { week: 220, count: 1, paid: 90 },
      "executive-mba": { week: 260, count: 1, paid: 180 },
      "additional-degree": { week: 300, count: 1, paid: 75 },
    },
    timeline: [],
    spent: 467,
    degrees: [
      {
        id: "deg-1",
        activity: "college-tuition",
        degree: "Bachelor's Degree",
        institution: "Maryville College",
        major: "Business Administration",
        enrollmentYear: 2016,
        graduationYear: 2019,
        enrollmentWeek: 5,
        graduationWeek: 180,
        debtFree: true,
      },
      {
        id: "deg-2",
        activity: "film-school-mfa",
        degree: "MFA",
        institution: "University of Southern California",
        major: "Film Production",
        enrollmentYear: 2020,
        graduationYear: 2020,
        enrollmentWeek: 220,
        graduationWeek: 220,
        debtFree: true,
      },
      {
        id: "deg-3",
        activity: "executive-mba",
        degree: "Executive MBA",
        institution: "University of Tennessee, Knoxville",
        major: "Business Administration",
        enrollmentYear: 2021,
        graduationYear: 2021,
        enrollmentWeek: 260,
        graduationWeek: 260,
        debtFree: true,
      },
      {
        id: "deg-4",
        activity: "additional-degree",
        degree: "MFA",
        institution: "Maryville College",
        major: "Screenwriting",
        enrollmentYear: 2021,
        graduationYear: 2021,
        enrollmentWeek: 300,
        graduationWeek: 300,
        debtFree: true,
      },
    ],
    almaMater: "Maryville College",
  };
  const loaded = migrate(parseSaveFile(serializeSaveFile(old, 4), 4).state);
  const p = personalLifeJournalSummary(loaded);
  assert.equal(p.enrolled, false);
  assert.equal(p.earnedDegrees.length, 4);
  assert.equal(p.almaMater, "Maryville College");
  near(p.spent, 467);
  near(loaded.career.personalWealth, 250);
  assert.ok(p.credentials.some((c) => /Bachelor's Degree — Maryville College/.test(c)), p.credentials.join(" | "));
  assert.ok(p.credentials.some((c) => /MFA, Film — University of Southern California/.test(c)), p.credentials.join(" | "));
  assert.ok(p.credentials.some((c) => /Executive MBA — University of Tennessee, Knoxville/.test(c)), p.credentials.join(" | "));
  assert.ok(p.credentials.some((c) => /MFA — Maryville College — Screenwriting/.test(c)), p.credentials.join(" | "));
  assert.equal(personalLifeActivityStatus(loaded, "college-tuition").available, true);
  const html = personalLifeJournalPanel(loaded, helpers);
  assert.match(html, /Degrees Earned \(4\)/);
  assert.doesNotMatch(html, /data-personal-life-item="film-school-mfa"/);
});

test("a save that re-enrolls after graduating stays enrolled on load", () => {
  let s = fresh(3000);
  s = act(s, "college-tuition", { institution: "Maryville College", major: "Marketing", degree: "Bachelor's Degree" });
  s = act(s, "college-graduate");
  s = act(s, "college-tuition", { institution: "Maryville College", major: "Business Administration", degree: "Executive MBA" });
  const loaded = migrate(parseSaveFile(serializeSaveFile(s, 4), 4).state);
  const p = personalLifeJournalSummary(loaded);
  assert.equal(p.enrolled, true);
  assert.equal(p.earnedDegrees.length, 1);
  assert.match(p.enrollmentText, /Currently Enrolled: Executive MBA — Maryville College/);
});
