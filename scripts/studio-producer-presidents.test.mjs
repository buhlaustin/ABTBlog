import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, free } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  initExecSuite,
  subsidiarySeatRole,
  subsidiarySeatAcceptsProducers,
  producerPresidentCandidates,
  execSuiteWeeklyBaseSalary,
  SUBSIDIARY_PRESIDENT_ROLE,
} from "../work/studio-empire/executives-p4c.js";
import {
  FOUNDED_SUBSIDIARY_KINDS,
  subsidiaryCanBeFilmLabel,
  subsidiaryCanBeTvLabel,
  subsidiaryTypeDef,
} from "../work/studio-empire/corporate.js";
import { producerLeadershipTerms } from "../work/studio-empire/producer-presidents.js";
import { rivalBlocked } from "../work/studio-empire/agreements.js";
import { eligibleFilmProducers } from "../work/studio-empire/season.js";
import { producerCareerStats } from "../work/studio-empire/production.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { office } from "../work/studio-empire/empire-ui.js";
import { subsidiaryLeadershipPanel } from "../work/studio-empire/phase4c-ui.js";
import { money } from "../work/studio-empire/currency.js";

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (h, rows) => "<table><tr>" + rows.join("</tr><tr>") + "</tr></table>",
  btn: (label, action, id = "") => '<button data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  form: (_a, b, l) => "<form>" + b + l + "</form>",
  field: (l) => "<label>" + l + "</label>",
  select: (l) => "<label>" + l + "</label>",
  esc: (x) => String(x ?? ""),
  money,
  go: () => "",
  filmLink: () => "",
};

const picker = (s, sub, execCandidateType = "All") =>
  office(s, { ...helpers, filters: { department: subsidiarySeatRole(sub.id), executivesSubTab: "subsidiary", execCandidateType } }).views[2]();

const roundTrip = (s) => parseSaveFile(serializeSaveFile(s, 0)).state;
const seats = (s) => s.execSuite.subsidiarySeats;
const seatOf = (s, i = 0) => seats(s)[String(s.corporate.subsidiaries[i].id)];

function fresh(kinds = ["Imprint"]) {
  let s = create(
    {
      studio: "Test Studio",
      producer: "Test Player",
      year: 2026,
      level: 1,
      cash: 1000000,
      mode: "Sandbox",
      unlimited: true,
      accept: true,
      noIncident: true,
      rivals: 20,
    },
    4242,
  );
  kinds.forEach((kind, i) => {
    s = command(s, "createSubsidiary", { name: "Sample Subsidiary " + (i + 1), kind });
  });
  initExecSuite(s);
  return s;
}

function firstDedicated(s, i = 0) {
  const role = subsidiarySeatRole(s.corporate.subsidiaries[i].id);
  const c = producerPresidentCandidates(s, role).find((x) => x.producerPresident.kind === "producer");
  assert.ok(c);
  return c;
}

function hire(s, c, i = 0) {
  return command(s, "hireExecutive", {
    candidateId: c.id,
    role: subsidiarySeatRole(s.corporate.subsidiaries[i].id),
  });
}

test("producers appear for every label type and not for operating divisions", () => {
  const s = fresh();
  const sub = s.corporate.subsidiaries[0];
  const original = structuredClone(sub);
  let labels = 0;
  let divisions = 0;
  for (const kind of FOUNDED_SUBSIDIARY_KINDS) {
    delete sub.canBeFilmLabel;
    delete sub.canBeTvLabel;
    sub.kind = kind;
    const def = subsidiaryTypeDef(kind);
    const label = kind !== "Distribution Arm" && (def.canBeFilmLabel || def.canBeTvLabel);
    const role = subsidiarySeatRole(sub.id);
    assert.equal(subsidiarySeatAcceptsProducers(s, role), Boolean(label), kind);
    const candidates = producerPresidentCandidates(s, role);
    const html = picker(s, sub, "Producers");
    if (label) {
      labels++;
      assert.ok(candidates.length > 0, kind);
      assert.ok(subsidiaryCanBeFilmLabel(sub) || subsidiaryCanBeTvLabel(sub));
      assert.match(html, /data-candidate-id="producer:\d+"/, kind);
      assert.match(html, /<span class="badge-gold">Producer<\/span>/, kind);
    } else {
      divisions++;
      assert.deepEqual(candidates, [], kind);
      assert.doesNotMatch(html, /data-candidate-id="(?:talent-)?producer:/, kind);
      assert.doesNotMatch(picker(s, sub), /data-candidate-id="(?:talent-)?producer:/, kind);
      assert.match(picker(s, sub), /data-action="hireExecutive"/, kind);
      assert.equal(producerPresidentCandidates(s, "CFO").length, 0);
    }
  }
  assert.ok(labels > 0 && divisions > 0);
  Object.assign(sub, original);
  for (const k of Object.keys(sub)) if (!(k in original)) delete sub[k];
});

test("operating divisions, including distribution, and core executive seats reject producer hires", () => {
  const s = fresh(["Distribution Arm", "Technology & R&D Division", "Imprint"]);
  const c = firstDedicated(s, 2);
  for (let i = 0; i < 2; i++) {
    assert.throws(() => hire(s, c, i), /film or TV labels/);
    assert.equal(seatOf(s, i), null);
  }
  assert.throws(() => command(s, "hireExecutive", { candidateId: c.id, role: "CFO" }), /film or TV labels/);
});

test("hiring a producer sets the seat, salary and leadership rating", () => {
  let s = fresh(["Television Studio", "Imprint"]);
  const [p1, p2] = s.producers;
  Object.assign(p1, { skill: 87, rep: 87 });
  Object.assign(p2, { skill: 95, rep: 96 });
  const role0 = subsidiarySeatRole(s.corporate.subsidiaries[0].id);
  const payroll = execSuiteWeeklyBaseSalary(s);
  const c = producerPresidentCandidates(s, role0).find((x) => x.id === "producer:" + p1.id);
  assert.equal(c.skill, 68);
  assert.equal(c.askSalary, 919);
  const executiveCandidates = structuredClone(s.execSuite.candidates);
  s = hire(s, c, 0);
  const seat = seatOf(s, 0);
  assert.equal(seat.name, p1.name);
  assert.equal(seat.skill, 68);
  assert.equal(seat.baseSalary, 919);
  assert.equal(seat.status, "Active");
  assert.equal(seat.payroll, "opex");
  assert.deepEqual(seat.producerPresident, { kind: "producer", id: p1.id, name: p1.name });
  assert.ok(Number.isInteger(seat.id));
  assert.equal(execSuiteWeeklyBaseSalary(s), payroll + Math.round(919 / 52));
  assert.deepEqual(s.execSuite.candidates, executiveCandidates);
  assert.match(subsidiaryLeadershipPanel(s, helpers), /badge-gold producer-president-badge">Producer/);

  const role1 = subsidiarySeatRole(s.corporate.subsidiaries[1].id);
  assert.ok(!producerPresidentCandidates(s, role1).some((x) => x.name === p1.name));
  assert.throws(() => hire(s, c, 1), /no longer available/);

  const low = producerLeadershipTerms(84, 84);
  const mid = producerLeadershipTerms(91, 91);
  const high = producerLeadershipTerms(97, 97);
  assert.ok(low.rating < mid.rating && mid.rating < high.rating);
  assert.ok(low.salary < mid.salary && mid.salary < high.salary);
  assert.ok(low.rating >= 56 && high.rating <= 97);
  assert.ok(low.salary >= 713 && high.salary <= 1840);
  assert.ok(producerLeadershipTerms(91, 97).rating > producerLeadershipTerms(91, 80).rating);

  // Talent records whose primary role is Producer are supported as well.
  const person = s.people.find((p) => p.role === "Writer" && !p.retired && p.age >= 18 && p.age < 65);
  Object.assign(person, { role: "Producer", roles: ["Producer"], roleSkills: { Producer: 90 }, pop: 90, rep: 92 });
  const talent = producerPresidentCandidates(s, role1).find((x) => x.id === "talent-producer:" + person.id);
  assert.ok(talent);
  assert.deepEqual(
    { skill: talent.skill, salary: talent.askSalary },
    (({ rating, salary }) => ({ skill: rating, salary }))(producerLeadershipTerms(90, 92, 90)),
  );
  s = hire(s, talent, 1);
  assert.equal(seatOf(s, 1).producerPresident.kind, "talent");
});

function toCasting(s0) {
  let s = command(s0, "create", {
    title: "Harbor Lights",
    premise: "A crew races the tide.",
    genre: "Drama",
    budget: 1800,
    audience: "Adults",
    rating: "PG-13",
    brand: "",
  });
  const id = s.films.at(-1).id;
  const writer = s.people.find((p) => p.role === "Writer" && free(s, p));
  s = command(s, "write", { id, writer: writer.id, price: 400, weeks: 2 });
  for (let i = 0; i < 8 && s.films.find((x) => x.id === id).stage === "Writing"; i++)
    s = command(s, "advance", { weeks: 1 });
  if (s.films.find((x) => x.id === id).stage === "Review") s = command(s, "approve", { id });
  assert.equal(s.films.find((x) => x.id === id).stage, "Casting");
  return { s, id };
}

test("a seated producer produces the player's film and earns credits while rivals skip them over many weeks", () => {
  let s = fresh();
  const role = subsidiarySeatRole(s.corporate.subsidiaries[0].id);
  const c = producerPresidentCandidates(s, role).find((x) => {
    if (x.producerPresident.kind !== "producer") return false;
    const linked = s.people.find((p) => p.name === x.name);
    return linked && linked.age < 65 && linked.role !== "Actor";
  });
  assert.ok(c, "producer with a linked talent record");
  const pid = c.producerPresident.id;
  const personId = s.people.find((p) => p.name === c.name).id;
  const rivalIndex = s.companies.findIndex((co) => !co.acquired && !co.acquisitionOnly);
  assert.ok(rivalIndex >= 0);
  s.producers.find((p) => p.id === pid).studioAffiliation = s.companies[rivalIndex].label;

  s = hire(s, c);
  const startWeek = s.week;
  const initialCount = s.competition.length;
  const ready = toCasting(s);
  s = ready.s;
  const id = ready.id;
  const director = s.people.find((p) => p.role === "Director" && p.id !== personId && free(s, p));
  const actors = s.people.filter((p) => p.role === "Actor" && free(s, p));
  s = command(s, "shoot", {
    id,
    director: director.id,
    actor_1: actors[0].id,
    role_1: "Lead",
    actor_2: actors[1].id,
    role_2: "Supporting",
    budget: 1800,
    weeks: 4,
    producer: pid,
  });
  assert.equal(s.films.find((f) => f.id === id).producer, pid);
  assert.equal(s.producers.find((p) => p.id === pid).job, id);

  while (s.week < startWeek + 40) {
    const f = s.films.find((x) => x.id === id);
    if (f.event) s = command(s, "resolve", { id, choice: "pay" });
    else s = command(s, "advance", { weeks: 1 });
    const p = s.people[personId];
    assert.equal(rivalBlocked(s, p), true);
    for (const rival of s.competition.slice(initialCount)) {
      assert.ok(!(rival.crew || []).includes(personId), "rival crew attached a seated producer");
      const credited = eligibleFilmProducers(s, rival);
      assert.ok(!credited.some((x) => x.name === c.name), "rival film credited a seated producer");
    }
  }
  assert.ok(s.competition.length > initialCount, "rivals scheduled new films");
  assert.ok(seatOf(s)?.producerPresident);
  const prod = s.producers.find((p) => p.id === pid);
  assert.ok(prod.credits.includes("Harbor Lights"));

  const film = s.films.find((f) => f.id === id);
  film.release ??= s.week;
  film.release = s.week;
  prod.awards.push({ category: "Best Picture", title: film.title, win: true, week: s.week });
  const stats = producerCareerStats(s, prod);
  assert.ok(stats.filmography.some((f) => f.title === "Harbor Lights"));
  assert.ok(stats.awards.some((a) => a.title === "Harbor Lights"));
  assert.ok(eligibleFilmProducers(s, film).some((p) => p.id === pid));

  // A rival film released before the appointment keeps its earlier credit.
  const earlier = { company: rivalIndex, release: startWeek - 1, crew: [] };
  assert.ok(eligibleFilmProducers(s, earlier).some((p) => p.id === pid));
});

test("vacating the seat returns the producer to the talent pool and rivals can use them again", () => {
  let s = fresh();
  const role = subsidiarySeatRole(s.corporate.subsidiaries[0].id);
  const c = producerPresidentCandidates(s, role).find(
    (x) => x.producerPresident.kind === "producer" && s.people.some((p) => p.name === x.name),
  );
  const pid = c.producerPresident.id;
  const personId = s.people.find((p) => p.name === c.name).id;
  s.producers.find((p) => p.id === pid).studioAffiliation = s.companies[0].label;
  const before = structuredClone(s.producers.find((p) => p.id === pid));

  s = hire(s, c);
  assert.ok(!producerPresidentCandidates(s, role).some((x) => x.id === c.id));
  assert.ok(!eligibleFilmProducers(s, { company: 0, release: s.week + 4, crew: [] }).some((p) => p.id === pid));

  s = command(s, "terminateExecutive", { role });
  assert.equal(seatOf(s), null);
  assert.deepEqual(s.producers.find((p) => p.id === pid), before);
  assert.ok(producerPresidentCandidates(s, role).some((x) => x.id === c.id));
  assert.equal(rivalBlocked(s, s.people[personId]), false);
  assert.ok(eligibleFilmProducers(s, { company: 0, release: s.week + 4, crew: [] }).some((p) => p.id === pid));
  assert.ok(s.execSuite.history.some((h) => h.type === "Departed" && h.name === c.name));

  s = hire(s, c);
  assert.equal(seatOf(s).name, c.name);
  s = command(s, "foldSubsidiary", { subsidiaryId: s.corporate.subsidiaries[0].id });
  initExecSuite(s);
  assert.equal(rivalBlocked(s, s.people[personId]), false);
});

test("a producer president survives a save and load round trip", () => {
  let s = fresh();
  const c = firstDedicated(s);
  s = hire(s, c);
  s = migrate(s);
  const expected = structuredClone(seatOf(s));
  let loaded = roundTrip(s);
  assert.deepEqual(seatOf(loaded), expected);
  const rival = loaded.companies.findIndex((co) => !co.acquired);
  loaded.producers.find((p) => p.id === c.producerPresident.id).studioAffiliation = loaded.companies[rival].label;
  assert.ok(!eligibleFilmProducers(loaded, { company: rival, release: loaded.week + 3, crew: [] }).some((p) => p.id === c.producerPresident.id));
  loaded = command(loaded, "terminateExecutive", { role: subsidiarySeatRole(loaded.corporate.subsidiaries[0].id) });
  assert.equal(seatOf(loaded), null);
  assert.ok(producerPresidentCandidates(loaded, subsidiarySeatRole(loaded.corporate.subsidiaries[0].id)).some((x) => x.id === c.id));
});

test("existing saves load without changing executive seats, candidates or producers", () => {
  let s = fresh(["Imprint", "Television Studio"]);
  const exec = s.execSuite.candidates.find((c) => c.role === SUBSIDIARY_PRESIDENT_ROLE);
  s = command(s, "hireExecutive", { candidateId: exec.id, role: subsidiarySeatRole(s.corporate.subsidiaries[0].id), signingBonus: 0 });
  s = migrate(s);
  const executiveSeat = structuredClone(seatOf(s, 0));
  const candidates = structuredClone(s.execSuite.candidates);
  const producers = structuredClone(s.producers);

  const loaded = roundTrip(s);
  assert.deepEqual(seatOf(loaded, 0), executiveSeat);
  assert.equal(seatOf(loaded, 1), null);
  assert.deepEqual(loaded.execSuite.candidates, candidates);
  assert.deepEqual(loaded.producers, producers);
  assert.equal(seatOf(loaded, 0).producerPresident, undefined);

  const snapshot = structuredClone(loaded);
  picker(loaded, loaded.corporate.subsidiaries[1]);
  initExecSuite(loaded);
  migrate(loaded);
  assert.deepEqual(seats(loaded), seats(snapshot));
  assert.deepEqual(loaded.execSuite.candidates, snapshot.execSuite.candidates);
  assert.deepEqual(loaded.producers, snapshot.producers);

  const advanced = command(loaded, "advance", { weeks: 2 });
  assert.equal(seatOf(advanced, 0).name, executiveSeat.name);
  assert.equal(seatOf(advanced, 0).id, executiveSeat.id);
  assert.equal(seatOf(advanced, 0).baseSalary, executiveSeat.baseSalary);
});

test("rival producer credits stay excluded for past tenures after vacating and reloading", () => {
  let s = fresh(["Imprint", "Television Studio"]);
  const role = subsidiarySeatRole(s.corporate.subsidiaries[0].id);
  const c = firstDedicated(s);
  const pid = c.producerPresident.id;
  const rivalIndex = s.companies.findIndex((co) => !co.acquired && !co.acquisitionOnly);
  assert.ok(rivalIndex >= 0);

  const advance = (weeks) => {
    const target = s.week + weeks;
    while (s.week < target) {
      const f = s.films.find((x) => x.event);
      if (f) s = command(s, "resolve", { id: f.id, choice: "pay" });
      else s = command(s, "advance", { weeks: 1 });
    }
  };
  const credited = (state, f) => eligibleFilmProducers(state, f).some((p) => p.id === pid);

  // Put this producer first among those affiliated with the rival company.
  const producer = s.producers.find((p) => p.id === pid);
  producer.studioAffiliation = s.companies[rivalIndex].label;
  s.producers = [producer, ...s.producers.filter((p) => p !== producer)];

  advance(3);
  const initiallyFinished = s.competition.filter((f) => f.release < s.week).map((f) => f.id);
  s = hire(s, c);
  const start = s.week;
  const startIndex = s.competition.length;

  advance(8);
  s = command(s, "terminateExecutive", { role });
  const end = s.week;
  const endIndex = s.competition.length;
  assert.ok(endIndex > startIndex, "rivals scheduled films during the tenure");
  assert.deepEqual(
    s.execSuite.producerPresidentTenures.map((t) => [t.name, t.startWeek, t.endWeek]),
    [[c.name, start, end]],
  );

  advance(60);
  assert.equal(seatOf(s), null);
  const during = s.competition.filter(
    (f, i) =>
      (i >= startIndex && i < endIndex) ||
      (i < startIndex && f.release >= start && f.release - 52 < end),
  );
  assert.ok(during.length > 0);
  const asRival = (f) => ({ ...f, company: rivalIndex });
  for (const f of during) {
    assert.equal(credited(s, f), false, "tenure film credited former president: " + f.title);
    assert.equal(credited(s, asRival(f)), false, "tenure film credited former president: " + f.title);
  }

  const after = s.competition.slice(endIndex);
  assert.ok(after.length > 0, "rivals scheduled films after the tenure");
  for (const f of after) assert.equal(credited(s, asRival(f)), true, "later film should credit the producer");

  // A film already in production before the appointment is also excluded if
  // its release falls within the tenure. Earlier completed films keep credits.
  for (const id of initiallyFinished) {
    const f = s.competition[-1 - id];
    assert.equal(credited(s, asRival(f)), true);
  }
  assert.equal(credited(s, { company: rivalIndex, release: start, crew: [] }), false);
  assert.equal(credited(s, { company: rivalIndex, release: end + 10, crew: [] }), false);
  assert.equal(credited(s, { company: rivalIndex, release: end + 52, crew: [] }), true);

  s = migrate(s);
  const expected = s.competition.map((f) => credited(s, asRival(f)));
  const loaded = roundTrip(s);
  assert.deepEqual(loaded.execSuite.producerPresidentTenures, s.execSuite.producerPresidentTenures);
  assert.deepEqual(loaded.competition.map((f) => credited(loaded, asRival(f))), expected);

  // Saves without tenure history retain the previous inference.
  const legacy = structuredClone(s);
  delete legacy.execSuite.producerPresidentTenures;
  const legacyLoaded = roundTrip(legacy);
  assert.equal(legacyLoaded.execSuite.producerPresidentTenures, undefined);
  const legacyFilm = legacyLoaded.competition[startIndex];
  assert.equal(credited(legacyLoaded, asRival(legacyFilm)), true);

  // Folding and hiring again record additional, separate tenures.
  s = hire(loaded, c, 1);
  const secondStart = s.week;
  advance(2);
  s = command(s, "foldSubsidiary", { subsidiaryId: s.corporate.subsidiaries[1].id });
  assert.deepEqual(
    s.execSuite.producerPresidentTenures.map((t) => [t.startWeek, t.endWeek]),
    [[start, end], [secondStart, s.week]],
  );
});

for (const keepProducer of [true, false]) {
  test(
    "merging a label run by a producer preserves rival-credit exclusions when the producer " +
      (keepProducer ? "stays" : "departs"),
    () => {
      let s = fresh(["Imprint", "Television Studio"]);
      const sourceId = s.corporate.subsidiaries[0].id;
      const targetId = s.corporate.subsidiaries[1].id;
      const targetRole = subsidiarySeatRole(targetId);
      const p = producerPresidentCandidates(s, subsidiarySeatRole(sourceId)).find(
        (x) => x.producerPresident.kind === "producer" && s.people.some((person) => person.name === x.name),
      );
      assert.ok(p);
      const pid = p.producerPresident.id;
      const rivalIndex = s.companies.findIndex((co) => !co.acquired && !co.acquisitionOnly);
      assert.ok(rivalIndex >= 0);
      const producer = s.producers.find((x) => x.id === pid);
      producer.studioAffiliation = s.companies[rivalIndex].label;
      s.producers = [producer, ...s.producers.filter((x) => x !== producer)];

      const executive = s.execSuite.candidates.find((x) => x.role === SUBSIDIARY_PRESIDENT_ROLE);
      assert.ok(executive);
      s = command(s, "hireExecutive", { candidateId: executive.id, role: targetRole, signingBonus: 0 });
      const executiveSeat = structuredClone(seatOf(s, 1));

      const advance = (weeks) => {
        const target = s.week + weeks;
        while (s.week < target) {
          const f = s.films.find((x) => x.event);
          if (f) s = command(s, "resolve", { id: f.id, choice: "pay" });
          else s = command(s, "advance", { weeks: 1 });
        }
      };
      const credited = (state, f) => eligibleFilmProducers(state, f).some((x) => x.id === pid);
      const rivalFilm = (release, productionStart = release) => ({
        company: rivalIndex,
        release,
        productionStart,
        crew: [],
      });
      const person = (state) => state.people.find((x) => x.name === p.name);
      const tenures = (state) => state.execSuite.producerPresidentTenures.filter((t) => t.name === p.name);

      advance(3);
      const beforeProducer = structuredClone(s.producers.find((x) => x.id === pid));
      s = hire(s, p, 0);
      const start = s.week;
      const originalSeat = structuredClone(seatOf(s, 0));
      const originalTenure = structuredClone(tenures(s)[0]);
      assert.ok(originalTenure);
      advance(6);
      const during = s.competition
        .slice(originalTenure.startFilmIndex)
        .map((f) => ({ ...f, company: rivalIndex }));

      const mergeWeek = s.week;
      const mergeIndex = s.competition.length;
      s = command(s, "mergeSubsidiary", {
        subsidiaryId: sourceId,
        targetId,
        keepPresident: String(keepProducer ? sourceId : targetId),
      });
      const source = s.corporate.subsidiaries.find((x) => String(x.id) === String(sourceId));
      assert.equal(source.active, false);
      assert.equal(String(source.mergedInto), String(targetId));
      assert.equal(seats(s)[String(sourceId)] ?? null, null);
      assert.equal(tenures(s).length, 1);

      if (keepProducer) {
        const moved = seatOf(s, 1);
        assert.equal(moved.id, originalSeat.id);
        assert.equal(moved.name, p.name);
        assert.deepEqual(moved.producerPresident, originalSeat.producerPresident);
        assert.equal(moved.role, targetRole);
        assert.equal(String(moved.subsidiaryId), String(targetId));
        assert.equal(moved.contractStart, originalSeat.contractStart);
        assert.deepEqual(tenures(s), [{ ...originalTenure, subsidiaryId: String(targetId) }]);
        assert.ok(s.execSuite.history.some((h) => h.type === "Departed" && h.name === executiveSeat.name));
        assert.equal(rivalBlocked(s, person(s)), true);
        assert.ok(!producerPresidentCandidates(s, targetRole).some((x) => x.id === p.id));
      } else {
        assert.equal(seatOf(s, 1).id, executiveSeat.id);
        assert.equal(seatOf(s, 1).name, executiveSeat.name);
        assert.deepEqual(tenures(s), [{ ...originalTenure, endWeek: mergeWeek, endFilmIndex: mergeIndex }]);
        assert.ok(
          s.execSuite.history.some(
            (h) => h.type === "Departed" && h.name === p.name && h.week === mergeWeek,
          ),
        );
        assert.deepEqual(
          s.producers.find((x) => x.id === pid),
          beforeProducer,
        );
        assert.ok(!Object.values(seats(s)).some((x) => x?.producerPresident?.name === p.name));
        assert.ok(producerPresidentCandidates(s, targetRole).some((x) => x.id === p.id));
        assert.equal(rivalBlocked(s, person(s)), false);
      }

      const assertCredits = (state) => {
        assert.equal(credited(state, rivalFilm(start - 1)), true, "film before the tenure keeps its credit");
        assert.equal(credited(state, rivalFilm(start + 1, start)), false, "film during the original tenure");
        assert.equal(
          credited(state, rivalFilm(mergeWeek - 1, mergeWeek - 1)),
          false,
          "film just before the merger",
        );
        for (const f of during) assert.equal(credited(state, f), false);
        const later = rivalFilm(state.week + 60, state.week + 1);
        if (keepProducer) assert.equal(credited(state, later), false, "continuing tenure still excludes the producer");
        else assert.equal(credited(state, later), true, "film produced after departure can credit the producer");
      };
      assertCredits(s);

      const expectedTenures = structuredClone(tenures(s));
      advance(2);
      assert.deepEqual(tenures(s), expectedTenures);
      s = roundTrip(migrate(s));
      assert.deepEqual(tenures(s), expectedTenures);
      assertCredits(s);
      assert.equal(rivalBlocked(s, person(s)), keepProducer);

      if (keepProducer) {
        assert.equal(seatOf(s, 1).id, originalSeat.id);
        // Leaving the surviving subsidiary later closes the same continuous tenure.
        const laterEnd = s.week;
        s = command(s, "terminateExecutive", { role: targetRole });
        assert.deepEqual(
          tenures(s).map((t) => [t.subsidiaryId, t.startWeek, t.endWeek]),
          [[String(targetId), start, laterEnd]],
        );
        assert.equal(credited(s, rivalFilm(start + 1, start)), false);
        assert.equal(credited(s, rivalFilm(mergeWeek + 1, mergeWeek)), false);
        assert.equal(credited(s, rivalFilm(laterEnd + 60, laterEnd)), true);
        assert.equal(rivalBlocked(s, person(s)), false);
      } else {
        assert.ok(producerPresidentCandidates(s, targetRole).some((x) => x.id === p.id));
      }
    },
  );
}

test("merging records the departure of a producer from a save without tenure history", () => {
  for (const legacySide of [0, 1]) {
    let s = fresh(["Imprint", "Television Studio"]);
    const p = firstDedicated(s, legacySide);
    const pid = p.producerPresident.id;
    const rivalIndex = s.companies.findIndex((co) => !co.acquired && !co.acquisitionOnly);
    const producer = s.producers.find((x) => x.id === pid);
    producer.studioAffiliation = s.companies[rivalIndex].label;
    s.producers = [producer, ...s.producers.filter((x) => x !== producer)];
    s = hire(s, p, legacySide);
    const start = s.week;
    s = command(s, "advance", { weeks: 4 });
    delete s.execSuite.producerPresidentTenures;
    s = command(s, "mergeSubsidiary", {
      subsidiaryId: s.corporate.subsidiaries[0].id,
      targetId: s.corporate.subsidiaries[1].id,
      keepPresident: "none",
    });
    assert.deepEqual(
      s.execSuite.producerPresidentTenures.map((t) => [t.name, t.subsidiaryId, t.startWeek, t.endWeek]),
      [[p.name, String(s.corporate.subsidiaries[legacySide].id), start, s.week]],
    );
    const film = { company: rivalIndex, productionStart: start, release: start + 1, crew: [] };
    assert.ok(!eligibleFilmProducers(s, film).some((x) => x.id === pid));
  }
});
