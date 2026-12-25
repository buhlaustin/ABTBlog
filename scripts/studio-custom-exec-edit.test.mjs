import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { chief } from "../work/studio-empire/empire.js";
import { initExecSuite } from "../work/studio-empire/executives-p4c.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";

const sandbox = () =>
  create({ studio: "Edit Pictures", producer: "Austin Buhl", year: 2026, level: 1, cash: 50000, mode: "Sandbox" }, 777);

const edit = {
  title: "Edited Casey",
  age: "52",
  experience: "23",
  skill: "77",
  rep: "64",
  salary: "1875",
};

function roundTrip(s) {
  return parseSaveFile(serializeSaveFile(s, 4)).state;
}

test("Direct executive edit saves a custom appointed executive onto its seat", () => {
  let s = sandbox();
  initExecSuite(s);
  s = command(s, "sbCreateCustomExecutive", {
    mode: "appoint",
    name: "Custom Casey",
    role: "CFO",
    skill: 90,
    experience: 15,
    baseSalary: 1500,
    equityPct: 0.5,
    specialty: "Finance",
    formerStudio: "Universal",
  });
  const staffBefore = s.empire.staff.length;
  s = command(s, "directExec", { id: "seat:CFO", role: "Finance", ...edit });
  const seat = s.execSuite.seats.CFO;
  assert.equal(seat.name, "Edited Casey");
  assert.equal(seat.age, 52);
  assert.equal(seat.experience, 23);
  assert.equal(seat.skill, 77);
  assert.equal(seat.rep, 64);
  assert.equal(seat.baseSalary, 1875);
  assert.equal(seat.role, "CFO");
  assert.equal(s.empire.staff.length, staffBefore, "edit must not spawn a stray staff recruit");
  const holder = chief(s, "Finance");
  assert.equal(holder.name, "Edited Casey");
  assert.equal(holder.skill, 77);
  assert.equal(holder.baseSalary, 1875);

  const loaded = roundTrip(s);
  const saved = loaded.execSuite.seats.CFO;
  assert.equal(saved.name, "Edited Casey");
  assert.equal(saved.age, 52);
  assert.equal(saved.experience, 23);
  assert.equal(saved.skill, 77);
  assert.equal(saved.rep, 64);
  assert.equal(saved.baseSalary, 1875);
});

test("Direct executive edit saves a custom executive hired from the recruiting pool", () => {
  let s = sandbox();
  initExecSuite(s);
  s = command(s, "sbCreateCustomExecutive", {
    mode: "pool",
    name: "Pool Pat",
    role: "CMO",
    skill: 84,
    experience: 11,
    baseSalary: 900,
    equityPct: 0.25,
    specialty: "Marketing",
    formerStudio: "Sony",
  });
  const cand = s.execSuite.candidates.find((c) => c.name === "Pool Pat");
  assert.ok(cand);
  s = command(s, "hireExecutive", { candidateId: String(cand.id), role: "CMO" });
  assert.equal(s.execSuite.seats.CMO.name, "Pool Pat");
  s = command(s, "directExec", {
    id: "seat:CMO",
    role: "Marketing",
    title: "Pool Patricia",
    age: "48",
    experience: "19",
    skill: "81",
    rep: "70",
    salary: "1320",
  });
  const seat = s.execSuite.seats.CMO;
  assert.equal(seat.name, "Pool Patricia");
  assert.equal(seat.skill, 81);
  assert.equal(seat.baseSalary, 1320);
  assert.equal(seat.age, 48);
  assert.equal(seat.rep, 70);
  assert.equal(seat.experience, 19);
  const loaded = roundTrip(s).execSuite.seats.CMO;
  assert.equal(loaded.name, "Pool Patricia");
  assert.equal(loaded.baseSalary, 1320);
  assert.equal(loaded.rep, 70);
});

test("Direct executive edit still updates a standard department head", () => {
  let s = sandbox();
  const cand = s.empire.staff.find((x) => x.role === "Finance" && !x.hired);
  s = command(s, "appoint", { id: String(cand.id) });
  s = command(s, "directExec", { id: String(cand.id), role: "Finance", ...edit });
  const head = chief(s, "Finance");
  assert.equal(head.name, "Edited Casey");
  assert.equal(head.skill, 77);
  assert.equal(head.salary, 1875);
  assert.equal(head.rep, 64);
  const loaded = roundTrip(s);
  const saved = loaded.empire.staff.find((x) => x.id === cand.id);
  assert.equal(saved.name, "Edited Casey");
  assert.equal(saved.salary, 1875);
});

test("Direct executive edit rejects moving a seat-backed executive to another position", () => {
  let s = sandbox();
  s = command(s, "sbCreateCustomExecutive", {
    mode: "appoint",
    name: "Custom Casey",
    role: "CFO",
    skill: 90,
    experience: 15,
    baseSalary: 1500,
  });
  assert.throws(() => command(s, "directExec", { id: "seat:CFO", role: "Marketing", ...edit }));
  assert.equal(s.execSuite.seats.CFO.name, "Custom Casey");
});
