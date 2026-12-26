import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { encode, serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  PERSONAL_LIFE_ACTIVITIES,
  PERSONAL_LIFE_CATEGORIES,
  PERSONAL_LIFE_BY_ID,
  personalLifeJournalSummary,
  personalLifeActivityStatus,
} from "../work/studio-empire/personal-life.js";

function fresh(personal = 0) {
  const s = create(
    { studio: "Atlas", producer: "Jo", year: 2026, level: 1, cash: 100000, mode: "Sandbox", noIncident: true, rivals: 0, accept: true },
    7,
  );
  s.career.personalWealth = personal;
  if (s.execSuite?.seats?.President) s.execSuite.seats.President.baseSalary = 0;
  return s;
}
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, (msg || "") + ` expected ${b}, got ${a}`);
const act = (s, id) => command(s, "doPersonalLifeActivity", { id });

test("Personal Life covers the seven approved categories", () => {
  assert.deepEqual(
    PERSONAL_LIFE_CATEGORIES.map(([id]) => id),
    ["education", "travel", "relationships", "family", "social", "development", "community"],
  );
  for (const [cat] of PERSONAL_LIFE_CATEGORIES) assert.ok(PERSONAL_LIFE_ACTIVITIES.some((a) => a.category === cat), cat);
  for (const id of ["college-tuition", "college-graduate", "film-school-mfa", "executive-mba", "cruise", "weekend-getaway", "international-vacation", "ski-trip", "start-dating", "engagement", "marriage", "anniversary-trip", "start-family", "fund-kids-college", "family-vacation", "reunion", "private-party", "vip-sporting-event", "acting-classes", "screenwriting-workshop", "executive-coaching", "volunteer", "sponsor-local-event", "support-alma-mater"]) {
    assert.ok(PERSONAL_LIFE_BY_ID[id], id);
  }
});

test("cruise deducts strictly from personal cash, logs the timeline, and has a cooldown", () => {
  let s = fresh(100);
  const studioCash = s.cash;
  s = act(s, "cruise");
  near(s.career.personalWealth, 100 - PERSONAL_LIFE_BY_ID.cruise.cost, "cruise cost");
  assert.equal(s.cash, studioCash, "studio cash untouched");
  const p = personalLifeJournalSummary(s);
  assert.equal(p.timeline.length, 1);
  assert.equal(p.timeline[0].label, "Go on a Cruise");
  assert.equal(p.timeline[0].category, "Travel");
  assert.equal(p.experiences, 1);
  assert.throws(() => act(s, "cruise"), /available again/);
  s = command(s, "advance", { weeks: PERSONAL_LIFE_BY_ID.cruise.repeat });
  const before = s.career.personalWealth;
  s = act(s, "cruise");
  near(s.career.personalWealth, before - PERSONAL_LIFE_BY_ID.cruise.cost);
  assert.equal(personalLifeJournalSummary(s).experiences, 2);
});

test("other repeatable experiences work and respect cooldowns", () => {
  let s = fresh(1000);
  const studioCash = s.cash;
  for (const id of ["weekend-getaway", "international-vacation", "ski-trip", "private-party", "vip-sporting-event", "volunteer"]) {
    const before = s.career.personalWealth;
    s = act(s, id);
    near(s.career.personalWealth, before - PERSONAL_LIFE_BY_ID[id].cost, id);
    assert.throws(() => act(s, id), /available again/, id);
  }
  assert.equal(s.cash, studioCash);
});

test("paying for college with no student loans records a credential and allows later degrees", () => {
  let s = fresh(1000);
  const studioCash = s.cash;
  assert.equal(personalLifeActivityStatus(s, "college-graduate").available, false);
  assert.throws(() => act(s, "college-graduate"), /requires completing/);
  s = act(s, "college-tuition");
  near(s.career.personalWealth, 1000 - 28);
  let enrolled = personalLifeJournalSummary(s);
  assert.equal(enrolled.enrolled, true);
  assert.equal(enrolled.earnedDegrees.length, 0);
  assert.ok(enrolled.credentials.some((c) => /Currently Enrolled/.test(c)));
  assert.ok(!enrolled.credentials.some((c) => /College Graduate/.test(c) || c === "Bachelor's Degree"));
  s = act(s, "college-graduate");
  near(s.career.personalWealth, 1000 - 30);
  s = command(s, "doPersonalLifeActivity", { id: "college-tuition", degree: "Film School / MFA" });
  s = act(s, "college-graduate");
  s = command(s, "doPersonalLifeActivity", { id: "college-tuition", degree: "Executive MBA" });
  s = act(s, "college-graduate");
  const p = personalLifeJournalSummary(s);
  assert.ok(p.credentials.includes("College Graduate (Debt-Free)"));
  assert.ok(p.credentials.includes("Bachelor's Degree"));
  assert.ok(p.credentials.some((c) => /Film School \/ MFA/.test(c)));
  assert.ok(p.credentials.some((c) => /Executive MBA/.test(c)));
  assert.equal(p.earnedDegrees.length, 3);
  assert.equal(p.credentialSummary, "3 Degrees · B.A., MFA, EMBA");
  s = act(s, "college-tuition");
  assert.equal(personalLifeJournalSummary(s).enrolled, true);
  assert.equal(personalLifeJournalSummary(s).earnedDegrees.length, 3);
  assert.equal(s.cash, studioCash);
});

test("relationship and family milestones follow prerequisites", () => {
  let s = fresh(5000);
  assert.throws(() => act(s, "engagement"), /requires/);
  assert.throws(() => act(s, "fund-kids-college"), /requires/);
  for (const id of ["start-dating", "engagement", "marriage", "anniversary-trip", "start-family", "fund-kids-college", "family-vacation"]) s = act(s, id);
  assert.equal(personalLifeJournalSummary(s).timeline.length, 7);
});

test("insufficient personal cash is rejected cleanly without touching either balance", () => {
  const s = fresh(1);
  const studioCash = s.cash;
  assert.throws(() => act(s, "cruise"), /Insufficient personal cash/);
  assert.throws(() => act(s, "college-tuition"), /Insufficient personal cash/);
  assert.throws(() => act(s, "not-a-thing"), /valid Personal Life activity/);
  assert.equal(s.career.personalWealth, 1);
  assert.equal(s.cash, studioCash);
  assert.equal(personalLifeActivityStatus(s, "cruise").reason.startsWith("Needs"), true);
});

test("ignoring Personal Life changes nothing over time", () => {
  const a = command(fresh(50), "advance", { weeks: 52 });
  const b0 = fresh(50);
  personalLifeJournalSummary(b0);
  const b = command(b0, "advance", { weeks: 52 });
  near(a.career.personalWealth, b.career.personalWealth);
  assert.equal(a.cash, b.cash);
  assert.equal(personalLifeJournalSummary(b).timeline.length, 0);
});

test("save/load round trip keeps Personal Life; older saves load with defaults", () => {
  let s = fresh(2000);
  s = act(s, "cruise");
  s = act(s, "college-tuition");
  const loaded = migrate(parseSaveFile(serializeSaveFile(s, 4), 4).state);
  const p = personalLifeJournalSummary(loaded);
  assert.equal(p.timeline.length, 2);
  assert.equal(p.enrolled, true);
  assert.ok(p.credentials.some((c) => /Currently Enrolled/.test(c)));
  assert.ok(!p.credentials.some((c) => /College Graduate/.test(c)));
  near(loaded.career.personalWealth, s.career.personalWealth);
  assert.throws(() => act(loaded, "cruise"), /available again/);
  assert.ok(encode(s).length > 0);

  const old = fresh(5);
  delete old.career.personalLife;
  const oldLoaded = migrate(parseSaveFile(serializeSaveFile(old, 4), 4).state);
  const op = personalLifeJournalSummary(oldLoaded);
  assert.equal(op.timeline.length, 0);
  assert.equal(op.milestones, 0);
  assert.equal(personalLifeActivityStatus(oldLoaded, "weekend-getaway").available, true);

  const corrupt = fresh(5);
  corrupt.career.personalLife = { done: { bogus: { week: 1 }, cruise: null }, timeline: "x", spent: "y" };
  const cp = personalLifeJournalSummary(corrupt);
  assert.equal(cp.timeline.length, 0);
  assert.equal(cp.spent, 0);
});
