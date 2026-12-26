import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { annualTuitionK, CUSTOM_ANNUAL_TUITION } from "../work/studio-empire/universities.js";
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

test("annual tuition scales by institution and stays within $10K–$50K", () => {
  assert.equal(annualTuitionK("Maryville College"), 40);
  assert.equal(annualTuitionK("maryville college"), 40);
  const utk = annualTuitionK("University of Tennessee, Knoxville");
  assert.ok(utk >= 10 && utk <= 20, "public tuition " + utk);
  const harvard = annualTuitionK("Harvard University");
  assert.ok(harvard >= 45 && harvard <= 50, "top private tuition " + harvard);
  assert.equal(annualTuitionK("My Custom Academy"), CUSTOM_ANNUAL_TUITION);
  assert.ok(CUSTOM_ANNUAL_TUITION >= 25 && CUSTOM_ANNUAL_TUITION <= 30);
  for (const name of ["Maryville College", "University of Tennessee, Knoxville", "Harvard University", "University of California, Los Angeles", ""]) {
    const t = annualTuitionK(name);
    assert.ok(t >= 10 && t <= 50, name + " tuition " + t);
  }
});

test("enrolling in Maryville College charges year-1 tuition and does not award a degree", () => {
  let s = fresh(500);
  const studioCash = s.cash;
  s = act(s, "college-tuition", { institution: "Maryville College", major: "Business Administration" });
  near(s.career.personalWealth, 460);
  assert.equal(s.cash, studioCash, "studio cash untouched");
  const p = personalLifeJournalSummary(s);
  assert.equal(p.enrolled, true);
  assert.equal(currentlyEnrolled(s.career.personalLife), true);
  assert.equal(p.earnedDegrees.length, 0);
  assert.equal(p.degrees[0].graduationYear, null);
  assert.match(p.enrollmentText, /Currently Enrolled: Bachelor's Degree — Maryville College — Business Administration · Year 1 of max 5/);
  assert.ok(p.credentials.some((c) => /Currently Enrolled: Bachelor's Degree — Maryville College/.test(c)), p.credentials.join(" | "));
  assert.ok(!p.credentials.some((c) => /College Graduate \(Debt-Free\)|^Bachelor's Degree/.test(c)), p.credentials.join(" | "));
  assert.equal(p.college.annualTuition, 40);
  assert.equal(p.college.yearsBilled, 1);
  assert.equal(personalLifeActivityStatus(s, "college-graduate").available, true);
  const html = personalLifeJournalPanel(s, helpers);
  assert.match(html, /Currently Enrolled: Bachelor(?:'|&#39;)s Degree — Maryville College/);
  assert.doesNotMatch(html, /Earn an Additional Degree/);
  assert.doesNotMatch(html, /data-personal-life-item="executive-mba"/);
  assert.doesNotMatch(html, /data-personal-life-item="film-school-mfa"/);
  assert.doesNotMatch(html, /data-personal-life-item="additional-degree"/);
  assert.match(html, /Degrees Earned \(0\)/);
  assert.doesNotMatch(html, /College Graduate/);
});

test("subsequent academic years bill tuition once per 52 weeks until graduation", () => {
  let s = fresh(500);
  s = act(s, "college-tuition", { institution: "Maryville College", major: "Business Administration" });
  near(s.career.personalWealth, 460);
  s = command(s, "advance", { weeks: 51 });
  near(s.career.personalWealth, 460, "no second bill before week 52");
  s = command(s, "advance", { weeks: 1 });
  near(s.career.personalWealth, 420, "year 2 tuition");
  let p = personalLifeJournalSummary(s);
  assert.equal(p.college.yearsBilled, 2);
  assert.match(p.enrollmentText, /Year 2 of max 5/);
  s = command(s, "advance", { weeks: 52 });
  near(s.career.personalWealth, 380, "year 3 tuition");
  p = personalLifeJournalSummary(s);
  assert.equal(p.college.yearsBilled, 3);
  const tuitionRows = p.timeline.filter((e) => e.label === "Tuition");
  assert.equal(tuitionRows.length, 2);
});

test("manual graduation stops tuition, records enrollment and graduation years, and updates credentials", () => {
  let s = fresh(500);
  s = act(s, "college-tuition", { institution: "Maryville College", major: "Business Administration" });
  s = command(s, "advance", { weeks: 52 });
  near(s.career.personalWealth, 420);
  s.week = 4 * 52 + 10;
  s.career.personalWealth = 420;
  s = act(s, "college-graduate");
  near(s.career.personalWealth, 418);
  let p = personalLifeJournalSummary(s);
  assert.equal(p.enrolled, false);
  assert.equal(p.earnedDegrees.length, 1);
  assert.equal(p.degrees[0].enrollmentYear, 2016);
  assert.equal(p.degrees[0].graduationYear, 2020);
  assert.match(p.degrees[0].text, /2016–2020/);
  assert.ok(p.degrees[0].debtFree);
  assert.ok(p.credentials.includes("Bachelor's Degree — Maryville College — Business Administration (2016–2020)"), p.credentials.join(" | "));
  assert.ok(p.credentials.some((c) => c.startsWith("College Graduate (Debt-Free)")));
  const cashAfterGrad = s.career.personalWealth;
  s = command(s, "advance", { weeks: 52 });
  near(s.career.personalWealth, cashAfterGrad, "no tuition after graduation");
  const html = personalLifeJournalPanel(s, helpers);
  assert.match(html, /Degrees Earned \(1\)/);
  assert.match(html, /2016–2020/);
  assert.match(html, /Debt-free/);
});

test("staying enrolled hits the 5-year cap and auto-graduates with no 6th-year tuition", () => {
  let s = fresh(500);
  s = act(s, "college-tuition", { institution: "Maryville College", major: "Business Administration" });
  s = advanceWeeks(s, 52 * 5 - 1);
  let p = personalLifeJournalSummary(s);
  assert.equal(p.enrolled, true, "still enrolled the week before the cap");
  assert.equal(p.college.yearsBilled, 5);
  near(s.career.personalWealth, 500 - 40 * 5);
  s = command(s, "advance", { weeks: 1 });
  p = personalLifeJournalSummary(s);
  assert.equal(p.enrolled, false);
  assert.equal(p.earnedDegrees.length, 1);
  assert.equal(p.degrees[0].graduationYear, 2021);
  near(s.career.personalWealth, 500 - 40 * 5, "no 6th-year tuition");
  assert.ok(p.timeline.some((e) => /Automatically graduated/.test(e.detail || "")));
  s = command(s, "advance", { weeks: 52 });
  near(s.career.personalWealth, 500 - 40 * 5, "tuition stays stopped after auto-graduation");
});

test("legacy graduated saves stay graduated with no extra tuition charges", () => {
  const old = fresh(250);
  old.week = 200;
  old.career.personalLife = {
    done: {
      "college-tuition": { week: 5, count: 1, paid: 120 },
      "college-graduate": { week: 180, count: 1, paid: 2 },
    },
    timeline: [],
    spent: 122,
    degrees: [{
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
    }],
    almaMater: "Maryville College",
  };
  const loaded = migrate(parseSaveFile(serializeSaveFile(old, 4), 4).state);
  const cash = loaded.career.personalWealth;
  const spent = loaded.career.personalLife.spent;
  const p = personalLifeJournalSummary(loaded);
  assert.equal(p.enrolled, false);
  assert.equal(p.earnedDegrees.length, 1);
  assert.equal(p.almaMater, "Maryville College");
  assert.ok(p.credentials.some((c) => /Bachelor's Degree/.test(c)));
  near(loaded.career.personalWealth, cash);
  near(p.spent, spent);
  const advanced = command(loaded, "advance", { weeks: 52 });
  near(advanced.career.personalWealth, cash, "graduated saves are not billed again");
});

test("legacy $120K attend-college saves migrate to enrollment and credit prepaid tuition", () => {
  const old = fresh(80);
  old.week = 10;
  old.career.personalLife = {
    done: { "college-tuition": { week: 4, count: 1, paid: 120 } },
    timeline: [{ week: 4, id: "college-tuition", category: "Education", label: "Attend College · Pay Tuition Debt-Free", detail: "Earned credential: College Graduate (Debt-Free)", amount: -120, balanceAfter: 80 }],
    spent: 120,
    degrees: [{
      id: "deg-1",
      activity: "college-tuition",
      degree: "Bachelor's Degree",
      institution: "Maryville College",
      major: "Business Administration",
      enrollmentYear: 2016,
      graduationYear: null,
      enrollmentWeek: 4,
      graduationWeek: null,
      debtFree: true,
    }],
    almaMater: "Maryville College",
  };
  const loaded = migrate(parseSaveFile(serializeSaveFile(old, 4), 4).state);
  near(loaded.career.personalWealth, 80, "migration does not charge again");
  let p = personalLifeJournalSummary(loaded);
  assert.equal(p.enrolled, true);
  assert.equal(p.earnedDegrees.length, 0);
  assert.ok(!p.credentials.some((c) => /College Graduate \(Debt-Free\)|^Bachelor's Degree/.test(c)), p.credentials.join(" | "));
  assert.match(p.enrollmentText, /Currently Enrolled: Bachelor's Degree — Maryville College/);
  assert.equal(p.college.annualTuition, 40);
  near(p.college.prepaidCredit, 80, "remaining $80K of the original $120K covers later years");
  assert.equal(p.almaMater, "Maryville College");
  near(p.spent, 120);

  // Year 2 and year 3 are covered by the prepaid $120K credit.
  let s = command(loaded, "advance", { weeks: 52 });
  p = personalLifeJournalSummary(s);
  near(s.career.personalWealth, 80, "year 2 uses prepaid credit");
  assert.equal(p.college.yearsBilled, 2);
  s = command(s, "advance", { weeks: 52 });
  near(s.career.personalWealth, 80, "year 3 uses prepaid credit");
  p = personalLifeJournalSummary(s);
  near(p.college.prepaidCredit, 0);

  // Year 4 bills personal cash now that the legacy payment is exhausted.
  s.career.personalWealth = 80;
  s = command(s, "advance", { weeks: 52 });
  near(s.career.personalWealth, 40, "year 4 charges annual tuition after prepaid credit is used");
});

test("legacy one-time degree shortcuts are rejected so every degree uses enrollment", () => {
  let s = fresh(2000);
  assert.throws(() => act(s, "film-school-mfa", { institution: "University of Southern California", major: "Film Production" }), /Enroll in this degree/);
  assert.throws(() => act(s, "executive-mba", { institution: "University of Tennessee, Knoxville", major: "Business Administration" }), /Enroll in this degree/);
  assert.throws(() => act(s, "additional-degree", { institution: "Maryville College", major: "Screenwriting", degree: "MFA" }), /Enroll in this degree/);
  const html = personalLifeJournalPanel(s, helpers);
  assert.doesNotMatch(html, /data-personal-life-item="film-school-mfa"/);
  assert.doesNotMatch(html, /data-personal-life-item="executive-mba"/);
  assert.doesNotMatch(html, /data-personal-life-item="additional-degree"/);
  assert.match(html, /Degree Type/);
  assert.match(html, /Bachelor&#39;s Degree/);
  assert.match(html, /Film School \/ MFA/);
  assert.match(html, /Executive MBA/);
});
