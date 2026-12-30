import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { annualTuitionK, degreeMaxYears } from "../work/studio-empire/universities.js";
import {
  personalLifeJournalSummary,
  personalLifeActivityStatus,
} from "../work/studio-empire/personal-life.js";
import { personalLifeJournalPanel } from "../work/studio-empire/personal-life-ui.js";
import { money } from "../work/studio-empire/currency.js";

function fresh(personal = 0, year = 2016, mode = "Sandbox") {
  const s = create(
    { studio: "Atlas", producer: "Jo", year, level: 1, cash: 100000, mode, noIncident: true, rivals: 0, accept: true },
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

test("bachelor's, film school MFA, and executive MBA share one enroll tuition graduate path", () => {
  const programs = [
    ["Bachelor's Degree", "Maryville College", "Business Administration"],
    ["Film School / MFA", "University of Southern California", "Film Production"],
    ["Executive MBA", "University of Tennessee, Knoxville", "Business Administration"],
  ];
  for (const [degree, institution, major] of programs) {
    let s = fresh(2000);
    const tuition = annualTuitionK(institution, degree);
    s = act(s, "college-tuition", { institution, major, degree });
    near(s.career.personalWealth, 2000 - tuition, degree + " year-1 tuition");
    let p = personalLifeJournalSummary(s);
    assert.equal(p.enrolled, true, degree);
    assert.equal(p.earnedDegrees.length, 0, degree);
    assert.equal(p.college.degreeType, degree);
    assert.equal(p.college.annualTuition, tuition);
    assert.equal(p.college.maxYears, degreeMaxYears(degree));
    assert.match(p.enrollmentText, new RegExp("Currently Enrolled: " + degree.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    s = act(s, "college-graduate");
    p = personalLifeJournalSummary(s);
    assert.equal(p.enrolled, false, degree);
    assert.equal(p.earnedDegrees.length, 1, degree);
    assert.equal(p.earnedDegrees[0].degree, degree);
    assert.equal(p.earnedDegrees[0].institution, institution);
    assert.equal(p.earnedDegrees[0].major, major);
    assert.ok(p.earnedDegrees[0].debtFree);
    assert.throws(() => act(s, "film-school-mfa"), /Use Enroll/);
    assert.throws(() => act(s, "executive-mba"), /Use Enroll/);
    assert.throws(() => act(s, "additional-degree"), /Use Enroll/);
  }
});

test("sequential bachelor's then executive MBA keeps both degrees and compact credentials", () => {
  let s = fresh(2000);
  s = act(s, "college-tuition", { institution: "Maryville College", major: "Marketing", degree: "Bachelor's Degree" });
  s.week = 4 * 52 + 10;
  s.career.personalWealth = 1960;
  s = act(s, "college-graduate");
  let p = personalLifeJournalSummary(s);
  assert.equal(p.earnedDegrees.length, 1);
  assert.equal(p.credentialSummary, "B.A. · Maryville College");
  const htmlOne = personalLifeJournalPanel(s, helpers);
  assert.match(htmlOne, /Education Credentials<\/small><b><span[^>]*>B\.A\. · Maryville College<\/span>/);
  const htmlOneEdu = personalLifeJournalPanel(s, helpers, { careerInnerTabs: { "personal-life": "education" } });
  assert.doesNotMatch(htmlOneEdu, /Earn an Additional Degree/);
  assert.doesNotMatch(htmlOneEdu, /data-personal-life-item="film-school-mfa"/);
  assert.doesNotMatch(htmlOneEdu, /data-personal-life-item="executive-mba"/);
  assert.doesNotMatch(htmlOneEdu, /data-personal-life-item="additional-degree"/);

  s.career.personalWealth = 2000;
  s = act(s, "college-tuition", { institution: "Maryville College", major: "Business Administration", degree: "Executive MBA" });
  p = personalLifeJournalSummary(s);
  assert.equal(p.enrolled, true);
  assert.equal(p.earnedDegrees.length, 1, "bachelor's stays while EMBA is in progress");
  assert.equal(p.degrees.length, 2);
  s = act(s, "college-graduate");
  p = personalLifeJournalSummary(s);
  assert.equal(p.earnedDegrees.length, 2);
  assert.equal(p.earnedDegrees[0].degree, "Bachelor's Degree");
  assert.equal(p.earnedDegrees[0].institution, "Maryville College");
  assert.equal(p.earnedDegrees[0].major, "Marketing");
  assert.equal(p.earnedDegrees[1].degree, "Executive MBA");
  assert.equal(p.earnedDegrees[1].institution, "Maryville College");
  assert.equal(p.credentialSummary, "2 Degrees · B.A., EMBA");
  const html = personalLifeJournalPanel(s, helpers, { careerInnerTabs: { "personal-life": "education" } });
  assert.match(html, /Degrees Earned \(2\)/);
  assert.match(html, /Bachelor&#39;s Degree — Maryville College — Marketing/);
  assert.match(html, /Executive MBA — Maryville College — Business Administration/);
  assert.match(html, /Debt-free/);
  const snapshot = personalLifeJournalPanel(s, helpers);
  assert.match(snapshot, /2 Degrees · B\.A\., EMBA/);
});

test("max-year auto-graduation works for certificate, associate, MBA, and PhD", () => {
  const cases = [
    ["Certificate", 2],
    ["Associate's Degree", 3],
    ["MBA", 3],
    ["PhD / Doctorate", 6],
  ];
  for (const [degree, maxYears] of cases) {
    let s = fresh(5000);
    const tuition = annualTuitionK("Maryville College", degree);
    s = act(s, "college-tuition", { institution: "Maryville College", major: "Film Production", degree });
    s = advanceWeeks(s, 52 * maxYears - 1);
    let p = personalLifeJournalSummary(s);
    assert.equal(p.enrolled, true, degree + " still enrolled the week before the cap");
    assert.equal(p.college.yearsBilled, maxYears, degree);
    s = command(s, "advance", { weeks: 1 });
    p = personalLifeJournalSummary(s);
    assert.equal(p.enrolled, false, degree);
    assert.equal(p.earnedDegrees.length, 1, degree);
    assert.equal(p.earnedDegrees[0].degree, degree);
    near(s.career.personalWealth, 5000 - tuition * maxYears, degree + " bills only max years");
  }
});

test("legacy MFA, MBA, bachelor's, and additional degrees migrate with credentials intact", () => {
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
        major: "Marketing",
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
        institution: "Novux School of Story",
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
  assert.deepEqual(p.earnedDegrees.map((d) => d.institution), [
    "Maryville College",
    "University of Southern California",
    "University of Tennessee, Knoxville",
    "Novux School of Story",
  ]);
  assert.ok(p.credentials.some((c) => /Bachelor's Degree/.test(c)));
  assert.ok(p.credentials.some((c) => /MFA, Film/.test(c)));
  assert.ok(p.credentials.some((c) => /Executive MBA/.test(c)));
  assert.ok(p.credentials.some((c) => /Screenwriting/.test(c)));
  assert.equal(p.almaMater, "Maryville College");
  near(p.spent, 467);
  near(loaded.career.personalWealth, 250);
  assert.equal(p.credentialSummary, "4 Degrees · B.A., MFA, EMBA, MFA");
});

test("career mode requires a bachelor's before graduate degrees; sandbox does not", () => {
  let career = fresh(2000, 2016, "Career");
  assert.equal(career.mode, "Career");
  assert.throws(
    () => act(career, "college-tuition", { institution: "Maryville College", major: "Film Production", degree: "Film School / MFA" }),
    /Bachelor's Degree/,
  );
  assert.equal(personalLifeActivityStatus(career, "college-tuition", { degree: "Executive MBA" }).available, false);
  career = act(career, "college-tuition", { institution: "Maryville College", major: "Marketing", degree: "Bachelor's Degree" });
  career = act(career, "college-graduate");
  career.career.personalWealth = 2000;
  career = act(career, "college-tuition", { institution: "Maryville College", major: "Film Production", degree: "Film School / MFA" });
  assert.equal(personalLifeJournalSummary(career).college.degreeType, "Film School / MFA");

  let sandbox = fresh(2000, 2016, "Sandbox");
  sandbox = act(sandbox, "college-tuition", { institution: "Maryville College", major: "Film Production", degree: "Film School / MFA" });
  assert.equal(personalLifeJournalSummary(sandbox).enrolled, true);
});

test("education UI shows one enroll card, compact none-yet credentials, and enrolled KPI", () => {
  let s = fresh(500);
  let html = personalLifeJournalPanel(s, helpers);
  assert.match(html, /Education Credentials<\/small><b><span[^>]*>None yet<\/span>/);
  html = personalLifeJournalPanel(s, helpers, { careerInnerTabs: { "personal-life": "education" } });
  assert.match(html, /data-personal-life-item="college-tuition"/);
  assert.doesNotMatch(html, /data-personal-life-item="college-graduate"/);
  assert.doesNotMatch(html, /data-personal-life-item="film-school-mfa"/);
  assert.match(html, /Degree Type/);
  assert.doesNotMatch(html, /Degree Type \(Additional Degree\)/);

  s = act(s, "college-tuition", { institution: "Maryville College", major: "Marketing", degree: "Bachelor's Degree" });
  html = personalLifeJournalPanel(s, helpers);
  assert.match(html, /Enrolled · B\.A\./);
  html = personalLifeJournalPanel(s, helpers, { careerInnerTabs: { "personal-life": "education" } });
  assert.match(html, /data-personal-life-item="college-graduate"/);
  assert.doesNotMatch(html, /data-personal-life-item="college-tuition"/);
  assert.match(html, /Currently Enrolled: Bachelor&#39;s Degree — Maryville College — Marketing/);
});
