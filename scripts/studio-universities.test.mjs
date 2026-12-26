import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { US_UNIVERSITIES, US_STATES, findUniversity, EDUCATION_MAJORS } from "../work/studio-empire/universities.js";
import { personalLifeJournalSummary, personalLifeActivityStatus } from "../work/studio-empire/personal-life.js";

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
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, (msg || "") + ` expected ${b}, got ${a}`);

test("catalog has 500+ unique real US universities across all 50 states + DC, incl. Maryville College and UT Knoxville", () => {
  assert.ok(US_UNIVERSITIES.length >= 500, "count " + US_UNIVERSITIES.length);
  const names = US_UNIVERSITIES.map(([n]) => n.toLowerCase());
  assert.equal(new Set(names).size, US_UNIVERSITIES.length, "no duplicate names");
  for (const [n, st] of US_UNIVERSITIES) {
    assert.equal(typeof n, "string");
    assert.ok(n.trim().length > 2, n);
    assert.match(st, /^[A-Z]{2}$/, n);
  }
  const states = new Set(US_UNIVERSITIES.map(([, st]) => st));
  const ALL = "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ");
  for (const st of ALL) assert.ok(states.has(st), "missing state " + st);
  assert.equal(states.size, 51);
  assert.equal(US_STATES.length, 51);
  assert.deepEqual(findUniversity("Maryville College"), { name: "Maryville College", state: "TN" });
  assert.deepEqual(findUniversity("university of tennessee, knoxville"), { name: "University of Tennessee, Knoxville", state: "TN" });
  for (const n of ["University of Southern California", "New York University", "University of California, Los Angeles", "American Film Institute Conservatory", "Chapman University", "Emerson College", "California Institute of the Arts", "Savannah College of Art and Design", "Rhode Island School of Design", "Howard University", "Spelman College", "Morehouse College", "Harvard University", "Yale University", "Sewanee: The University of the South", "Rhodes College"]) {
    assert.ok(findUniversity(n), n);
  }
  assert.equal(findUniversity("My Custom Academy"), null);
  assert.ok(EDUCATION_MAJORS.includes("Marketing"));
});

test("institution + major are recorded on degrees, credentials, timeline, and alma mater support", () => {
  let s = fresh(5000);
  const studioCash = s.cash;
  s = act(s, "college-tuition", { institution: "maryville college", major: "Marketing" });
  near(s.career.personalWealth, 5000 - 40);
  let p = personalLifeJournalSummary(s);
  assert.equal(p.degrees.length, 1);
  assert.equal(p.degrees[0].institution, "Maryville College");
  assert.equal(p.degrees[0].state, "TN");
  assert.equal(p.degrees[0].major, "Marketing");
  assert.equal(p.degrees[0].enrollmentYear, 2016);
  assert.equal(p.degrees[0].graduationYear, null);
  assert.equal(p.enrolled, true);
  assert.equal(p.earnedDegrees.length, 0);
  assert.match(p.enrollmentText, /Currently Enrolled: Bachelor's Degree — Maryville College — Marketing · Year 1 of max 5/);
  assert.match(p.timeline[0].detail, /Enrolled in Bachelor's Degree at Maryville College — Marketing/);

  // Graduate four simulated years later.
  s.week = 4 * 52 + 10;
  s = act(s, "college-graduate");
  p = personalLifeJournalSummary(s);
  assert.equal(p.degrees.length, 1, "graduation updates the same bachelor's record");
  assert.equal(p.degrees[0].graduationYear, 2020);
  assert.equal(p.degrees[0].institution, "Maryville College");
  assert.equal(p.timeline[0].detail, "Graduated from Maryville College — Marketing (2016–2020)");
  assert.ok(p.credentials.includes("Bachelor's Degree — Maryville College — Marketing (2016–2020)"), p.credentials.join(" | "));

  // Later degrees are separate records, not overwrites, and use the same enrollment path.
  s = act(s, "college-tuition", { institution: "University of Southern California", major: "Film Production", degree: "Film School / MFA" });
  s = act(s, "college-graduate");
  s = act(s, "college-tuition", { institution: "University of Tennessee, Knoxville", major: "Business Administration", degree: "Executive MBA" });
  s = act(s, "college-graduate");
  s.week += 30;
  s = act(s, "college-tuition", { institution: "Novux School of Story <b>", major: "Screenwriting", degree: "Film School / MFA" });
  s = act(s, "college-graduate");
  p = personalLifeJournalSummary(s);
  assert.equal(p.degrees.length, 4);
  assert.deepEqual(p.degrees.map((d) => d.institution), ["Maryville College", "University of Southern California", "University of Tennessee, Knoxville", "Novux School of Story b"]);
  assert.equal(p.degrees[3].degree, "Film School / MFA");
  assert.equal(p.degrees[3].major, "Screenwriting");
  assert.ok(p.credentials.some((c) => c.startsWith("Film School / MFA — University of Southern California — Film Production")), p.credentials.join(" | "));
  assert.ok(p.credentials.some((c) => c.startsWith("Executive MBA — University of Tennessee, Knoxville")), p.credentials.join(" | "));
  assert.ok(p.credentials.some((c) => c.startsWith("Film School / MFA — Novux School of Story b — Screenwriting")), p.credentials.join(" | "));
  assert.equal(p.almaMater, "Maryville College");

  s.week += 60;
  s = act(s, "support-alma-mater");
  p = personalLifeJournalSummary(s);
  assert.equal(p.timeline[0].detail, "Supported Maryville College");
  assert.equal(s.cash, studioCash, "studio cash untouched");

  const loaded = migrate(parseSaveFile(serializeSaveFile(s, 4), 4).state);
  const lp = personalLifeJournalSummary(loaded);
  assert.equal(lp.degrees.length, 4);
  assert.deepEqual(lp.degrees.map((d) => d.text), p.degrees.map((d) => d.text));
  assert.equal(lp.almaMater, "Maryville College");
});

test("blank institution/major keeps generic education, and older saves backfill degree records", () => {
  let s = fresh(5000);
  s = act(s, "college-tuition");
  s = act(s, "college-graduate");
  s = act(s, "college-tuition", { degree: "Film School / MFA" });
  s = act(s, "college-graduate");
  s = act(s, "college-tuition", { degree: "Executive MBA" });
  s = act(s, "college-graduate");
  let p = personalLifeJournalSummary(s);
  assert.ok(p.credentials.includes("College Graduate (Debt-Free)"));
  assert.ok(p.credentials.includes("Bachelor's Degree"));
  assert.ok(p.credentials.some((c) => c.startsWith("Film School / MFA")), p.credentials.join(" | "));
  assert.ok(p.credentials.some((c) => c.startsWith("Executive MBA")), p.credentials.join(" | "));
  assert.equal(p.degrees.length, 3);
  assert.ok(p.timeline.some((e) => e.id === "college-graduate" && e.detail === "Earned credential: Bachelor's Degree"));
  s = act(s, "support-alma-mater");
  assert.equal(personalLifeJournalSummary(s).timeline[0].detail, "Supported your alma mater");

  // Simulate a save created before degree records existed.
  const old = fresh(100);
  old.career.personalLife = {
    done: { "college-tuition": { week: 5, count: 1, paid: 120 }, "college-graduate": { week: 120, count: 1, paid: 2 }, "executive-mba": { week: 300, count: 1, paid: 180 } },
    timeline: [],
    spent: 302,
  };
  const op = personalLifeJournalSummary(migrate(parseSaveFile(serializeSaveFile(old, 4), 4).state));
  assert.equal(op.degrees.length, 2);
  const b = op.degrees.find((d) => d.activity === "college-tuition");
  assert.equal(b.enrollmentYear, 2016);
  assert.equal(b.graduationYear, 2018);
  assert.equal(b.institution, "");
  assert.deepEqual(op.credentials, ["College Graduate (Debt-Free)", "Bachelor's Degree", "Executive MBA"]);
  assert.equal(personalLifeActivityStatus(old, "film-school-mfa").available, false);
  assert.equal(personalLifeActivityStatus(old, "college-tuition").available, true);

  const corrupt = fresh(5);
  corrupt.career.personalLife = { done: {}, timeline: [], spent: 0, degrees: "nope", almaMater: 42 };
  assert.equal(personalLifeJournalSummary(corrupt).degrees.length, 0);
  const corrupt2 = fresh(5);
  corrupt2.career.personalLife = { done: {}, timeline: [], spent: 0, degrees: [null, 3, { degree: "MBA", institution: "X", enrollmentYear: "a" }] };
  assert.equal(personalLifeJournalSummary(corrupt2).degrees.length, 1);
});
