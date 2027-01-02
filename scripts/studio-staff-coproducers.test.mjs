import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, free } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { CREATIVE_ROLES, filmFounderRoles } from "../work/studio-empire/career.js";
import { initExecSuite } from "../work/studio-empire/executives-p4c.js";
import { initProducers } from "../work/studio-empire/production.js";
import { filmCreditsHtml } from "../work/studio-empire/film-detail-ui.js";
import {
  filmStaffProducers,
  staffFieldKey,
  staffProducerAssist,
  staffProducerPickerHtml,
  staffProducersFilmPanel,
} from "../work/studio-empire/staff-producers.js";
import {
  settlePresidentFilmComp,
  compensationSummary,
} from "../work/studio-empire/president-comp.js";

const helpers = {
  esc: (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;"),
  person: (id) => "Person " + id,
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  form: (a, b, l, id = "") => "<form data-action=\"" + a + "\" data-id=\"" + id + "\">" + b + l + "</form>",
};

function sandbox(seed = 77) {
  const s = create(
    {
      studio: "Staff Producer Pictures",
      producer: "Austin Buhl",
      year: 2026,
      level: 1,
      cash: 500000,
      mode: "Sandbox",
      unlimited: true,
      accept: true,
      noIncident: true,
    },
    seed,
  );
  s.cash = 500000;
  return s;
}

function hireRole(s, roleId) {
  initExecSuite(s);
  const cand = s.execSuite.candidates.find((c) => c.role === roleId);
  assert.ok(cand, "candidate for " + roleId);
  return command(s, "hireExecutive", { candidateId: cand.id, role: roleId, signingBonus: 0 });
}

function setRoles(s, id, roles) {
  const d = { id };
  roles.forEach((r) => {
    d["role_" + CREATIVE_ROLES.indexOf(r)] = "1";
  });
  return command(s, "setFounderRoles", d);
}

function toCasting(s0, { title = "Harbor Lights", roles = ["Producer"] } = {}) {
  let s = command(s0, "create", {
    title,
    premise: "A crew races the tide.",
    genre: "Drama",
    budget: 1800,
    audience: "Adults",
    rating: "PG-13",
    brand: "",
  });
  const id = s.films.at(-1).id;
  s = setRoles(s, id, roles);
  const writer = s.people.find((p) => p.role === "Writer" && free(s, p));
  s = command(s, "write", { id, writer: writer.id, price: 400, weeks: 2 });
  for (let i = 0; i < 8 && s.films.find((x) => x.id === id).stage === "Writing"; i++) {
    s = command(s, "advance", { weeks: 1 });
  }
  if (s.films.find((x) => x.id === id).stage === "Review") s = command(s, "approve", { id });
  assert.equal(s.films.find((x) => x.id === id).stage, "Casting");
  return { s, id };
}

function crew(s) {
  const director = s.people.find((p) => p.role === "Director" && free(s, p));
  const actors = s.people.filter((p) => p.role === "Actor" && free(s, p));
  assert.ok(director && actors.length >= 2);
  return { director: director.id, actor_1: actors[0].id, role_1: "Lead", actor_2: actors[1].id, role_2: "Supporting", budget: 1800, weeks: 4 };
}

function wrapFilm(s, id) {
  const f = () => s.films.find((x) => x.id === id);
  for (let i = 0; i < 40 && f().stage === "Filming"; i++) {
    if (f().event) s = command(s, "resolve", { id, choice: "pay" });
    else s = command(s, "advance", { weeks: 1 });
  }
  assert.equal(f().stage, "Post");
  return s;
}

function releaseFilm(s, id) {
  const f = () => s.films.find((x) => x.id === id);
  s = wrapFilm(s, id);
  s = command(s, "post", { id, editing: 80, effects: 40, sound: 40, testing: 20, reshoots: 0 });
  while (f().stage === "Finishing") s = command(s, "advance", { weeks: 1 });
  s = command(s, "market", { id, strategy: "Wide", ads: 400, wait: 1 });
  for (let i = 0; i < 80 && f().stage !== "Library"; i++) {
    if (f().event) s = command(s, "resolve", { id, choice: "pay" });
    else s = command(s, "advance", { weeks: 1 });
  }
  assert.equal(f().stage, "Library");
  return s;
}

function staffShootFields(roleId, credit) {
  const key = staffFieldKey(roleId);
  return {
    staffProducersForm: "1",
    ["staff_" + key]: "1",
    ["staffCredit_" + key]: credit,
  };
}

test("legacy films default staffProducers to an empty list", () => {
  const s = migrate(sandbox());
  const film = { id: 9, title: "Old Cut", stage: "Casting", company: null };
  s.films.push(film);
  migrate(s);
  assert.deepEqual(s.films.find((f) => f.id === 9).staffProducers, []);
});

test("presidentProdBonus still applies when an external producer is attached", () => {
  const producing = 90;
  const expectedBonus = Math.max(0, Math.round((producing - 65) * 0.2));
  assert.ok(expectedBonus > 0);

  const run = (roles, withProducer) => {
    let s = sandbox(91);
    s = command(s, "setPresidentTalents", { producing });
    const { s: ready, id } = toCasting(s, { title: "Bonus Cut", roles });
    s = ready;
    initProducers(s);
    const prod = s.producers[0];
    s = command(s, "shoot", {
      id,
      ...crew(s),
      ...(withProducer ? { producer: prod.id } : {}),
    });
    s = wrapFilm(s, id);
    return s.films.find((x) => x.id === id);
  };

  const withCredit = run(["Producer"], true);
  const withoutCredit = run([], true);
  assert.equal(withCredit.producer, withoutCredit.producer);
  assert.equal(
    Math.round(withCredit.cut - withoutCredit.cut),
    expectedBonus,
    "President producing craft still counts when a freelance producer is attached",
  );
});

test("presidentProdBonus still applies when staff co-producers are attached", () => {
  const producing = 90;
  const expectedBonus = Math.max(0, Math.round((producing - 65) * 0.2));

  const run = (roles) => {
    let s = sandbox(92);
    s = command(s, "setPresidentTalents", { producing });
    s = hireRole(s, "CCO");
    const { s: ready, id } = toCasting(s, { title: "Staff Bonus", roles });
    s = ready;
    s = command(s, "shoot", {
      id,
      ...crew(s),
      ...staffShootFields("CCO", "Executive Producer"),
    });
    s = wrapFilm(s, id);
    return s.films.find((x) => x.id === id);
  };

  const withCredit = run(["Producer"]);
  const withoutCredit = run([]);
  assert.equal(filmStaffProducers(withCredit).length, 1);
  assert.equal(
    Math.round(withCredit.cut - withoutCredit.cut),
    expectedBonus,
    "President producing craft still counts when staff co-producers are attached",
  );
});

test("Casting and Creative tab attach hired executives without overwriting Founder credit", () => {
  let s = sandbox(93);
  s = hireRole(s, "CCO");
  s = hireRole(s, "Head of Production");
  const cco = s.execSuite.seats.CCO;
  const hop = s.execSuite.seats["Head of Production"];

  let { s: ready, id } = toCasting(s, { title: "Company Credit", roles: ["Producer", "Writer"] });
  s = ready;
  const castingHtml = staffProducerPickerHtml(s, s.films.find((f) => f.id === id), helpers);
  assert.match(castingHtml, /Staff Co-Producers \/ Executive Producers/);
  assert.match(castingHtml, new RegExp(cco.name));
  assert.match(castingHtml, /Head of Production/);

  s = command(s, "shoot", {
    id,
    ...crew(s),
    ...staffShootFields("CCO", "Executive Producer"),
  });
  let film = s.films.find((f) => f.id === id);
  assert.deepEqual(
    filmStaffProducers(film).map((r) => [r.roleId, r.credit, r.name]),
    [["CCO", "Executive Producer", cco.name]],
  );
  assert.deepEqual(filmFounderRoles(film), ["Producer", "Writer"]);

  const key = staffFieldKey("Head of Production");
  s = command(s, "setStaffProducers", {
    id,
    staffProducersForm: "1",
    ["staff_" + staffFieldKey("CCO")]: "1",
    ["staffCredit_" + staffFieldKey("CCO")]: "Executive Producer",
    ["staff_" + key]: "1",
    ["staffCredit_" + key]: "Co-Producer",
  });
  film = s.films.find((f) => f.id === id);
  assert.equal(filmStaffProducers(film).length, 2);
  assert.equal(filmStaffProducers(film)[1].credit, "Co-Producer");
  assert.deepEqual(filmFounderRoles(film), ["Producer", "Writer"]);
  assert.equal(film.producer, undefined);

  const credits = filmCreditsHtml(s, film, helpers);
  assert.match(credits, /President credits/);
  assert.match(credits, /Producer, Writer/);
  assert.match(credits, new RegExp(cco.name));
  assert.match(credits, /CCO/);
  assert.match(credits, /Executive Producer/);
  assert.match(credits, new RegExp(hop.name));
  assert.match(credits, /Co-Producer/);

  const panel = staffProducersFilmPanel(s, film, helpers);
  assert.match(panel, /setStaffProducers/);
  assert.match(panel, /checked/);

  const cutBeforeWrapAssist = staffProducerAssist(s, film);
  assert.ok(cutBeforeWrapAssist >= 1 && cutBeforeWrapAssist <= 4);

  s = wrapFilm(s, id);
  film = s.films.find((f) => f.id === id);
  assert.equal(film.staffProdBonus, cutBeforeWrapAssist);
  assert.ok(film.staffProdBonus <= 4);
  assert.ok(s.execSuite.seats.CCO.filmCredits.some((c) => c.title === "Company Credit" && c.credit === "Executive Producer"));
  assert.ok(s.execSuite.seats["Head of Production"].filmCredits.some((c) => c.title === "Company Credit" && c.credit === "Co-Producer"));

  let baseline = sandbox(93);
  baseline = hireRole(baseline, "CCO");
  baseline = hireRole(baseline, "Head of Production");
  const baseReady = toCasting(baseline, { title: "Company Credit", roles: ["Producer", "Writer"] });
  baseline = command(baseReady.s, "shoot", { id: baseReady.id, ...crew(baseReady.s) });
  baseline = wrapFilm(baseline, baseReady.id);
  const baseCut = baseline.films.find((f) => f.id === baseReady.id).cut;
  assert.equal(Math.round(film.cut - baseCut), film.staffProdBonus);
});

test("President producing fees split with co-producers while Writer, Director, and Backend stay intact", () => {
  let s = sandbox(94);
  s = hireRole(s, "CCO");
  s = command(s, "setPresidentCreativePay", {
    feeProducer: 100,
    feeExecutiveProducer: 80,
    feeWriter: 40,
    feeDirector: 50,
    backendPct: 10,
  });

  const { s: ready, id } = toCasting(s, {
    title: "Split Fee",
    roles: ["Producer", "Executive Producer", "Writer", "Director"],
  });
  s = ready;
  initProducers(s);
  s = command(s, "shoot", {
    id,
    director: "PLAYER",
    actor_1: crew(s).actor_1,
    role_1: "Lead",
    actor_2: crew(s).actor_2,
    role_2: "Supporting",
    budget: 1800,
    weeks: 4,
    producer: s.producers[0].id,
    ...staffShootFields("CCO", "Co-Producer"),
  });
  s = releaseFilm(s, id);
  const film = s.films.find((f) => f.id === id);
  assert.equal(film.producer != null, true);
  assert.equal(filmStaffProducers(film).length, 1);
  assert.deepEqual(filmFounderRoles(film).sort(), ["Director", "Executive Producer", "Producer", "Writer"].sort());

  const cs = compensationSummary(s);
  const producerRow = cs.rows.find((r) => r.role === "Producer" && r.projectTitle === "Split Fee");
  const epRow = cs.rows.find((r) => r.role === "Executive Producer" && r.projectTitle === "Split Fee");
  const writerRow = cs.rows.find((r) => r.role === "Writer" && r.projectTitle === "Split Fee");
  const directorRow = cs.rows.find((r) => r.role === "Director" && r.projectTitle === "Split Fee");

  // 1 President + freelance producer + 1 staff co-producer = 1/3 split
  assert.equal(producerRow.amount, Math.max(1, Math.round(100 / 3)));
  assert.match(producerRow.source, /Producer fee \(1\/3 split\)/);
  assert.equal(epRow.amount, Math.max(1, Math.round(80 / 3)));
  assert.match(epRow.source, /Executive Producer fee \(1\/3 split\)/);
  assert.equal(writerRow.amount, 40);
  assert.equal(writerRow.source, "Split Fee · Writer fee");
  assert.equal(directorRow.amount, 50);
  assert.equal(directorRow.source, "Split Fee · Director fee");

  const profitable = {
    id: 880,
    title: "Backend Intact",
    genre: "Drama",
    stage: "Library",
    company: null,
    founderRoles: ["Producer", "Writer", "Director"],
    producer: 0,
    staffProducers: [{ roleId: "CCO", name: "Casey", title: "CCO", credit: "Co-Producer" }],
    revenue: 40000,
    cost: 10000,
  };
  s.films.push(profitable);
  settlePresidentFilmComp(s, profitable);
  const after = compensationSummary(s);
  const backendRow = after.rows.find((r) => r.bucket === "backend" && r.projectTitle === "Backend Intact");
  assert.ok(backendRow);
  assert.equal(backendRow.amount, 3000);
  assert.match(backendRow.source, /10% backend/);
  assert.equal(after.rows.find((r) => r.role === "Writer" && r.projectTitle === "Backend Intact").amount, 40);
  assert.equal(after.rows.find((r) => r.role === "Director" && r.projectTitle === "Backend Intact").amount, 50);
  assert.equal(after.rows.find((r) => r.role === "Producer" && r.projectTitle === "Backend Intact").amount, Math.max(1, Math.round(100 / 3)));
});

test("President Producer fee stays whole when nobody else is producing", () => {
  let s = sandbox(95);
  s = command(s, "setPresidentCreativePay", { feeProducer: 60, feeWriter: 25, backendPct: 5 });
  const f = {
    id: 701,
    title: "Solo Credit",
    genre: "Drama",
    stage: "Library",
    company: null,
    founderRoles: ["Producer", "Writer"],
    staffProducers: [],
    revenue: 20000,
    cost: 10000,
  };
  s.films.push(f);
  settlePresidentFilmComp(s, f);
  const cs = compensationSummary(s);
  assert.equal(cs.rows.find((r) => r.role === "Producer").amount, 60);
  assert.equal(cs.rows.find((r) => r.role === "Writer").amount, 25);
  assert.equal(cs.lifetime.backend, 500);
});

test("Pre-production omits the staff producer picker and starting a shoot preserves Creative Team attachments", async () => {
  const { readFileSync } = await import("node:fs");
  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  assert.doesNotMatch(ui, /staffProducerPickerHtml/);
  assert.ok(ui.includes('staffProducersFilmPanel(s, f, { panel, form, esc })'));

  let s = sandbox(94);
  s = hireRole(s, "CCO");
  const ready = toCasting(s, { title: "Preserved Producers" });
  s = ready.s;
  const id = ready.id;
  s = command(s, "setStaffProducers", {
    id,
    staffProducersForm: "1",
    ["staff_" + staffFieldKey("CCO")]: "1",
    ["staffCredit_" + staffFieldKey("CCO")]: "Executive Producer",
  });
  const before = structuredClone(s.films.find((f) => f.id === id).staffProducers);
  assert.equal(before.length, 1);
  assert.match(
    staffProducersFilmPanel(s, s.films.find((f) => f.id === id), helpers),
    /Staff Co-Producers \/ Executive Producers/,
  );
  const shoot = { ...crew(s), id };
  assert.equal(shoot.staffProducersForm, undefined);
  s = command(s, "shoot", shoot);
  assert.equal(s.films.find((f) => f.id === id).stage, "Filming");
  assert.deepEqual(s.films.find((f) => f.id === id).staffProducers, before);
});
