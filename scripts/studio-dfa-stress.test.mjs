import test from "node:test";
import assert from "node:assert/strict";
import { create, sum } from "../work/studio-empire/world.js";
import { command, free, quote } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { encode, serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { computeCareerStats, CREATIVE_ROLES } from "../work/studio-empire/career.js";
import { computeRivalStudioValuation } from "../work/studio-empire/ma-valuation.js";
import {
  quoteRivalStudio,
  computeBalanceSheet,
  computeAuthoritativeFinancials,
} from "../work/studio-empire/corporate.js";
import { quoteIP } from "../work/studio-empire/empire.js";
import { isPublicDomainRight } from "../work/studio-empire/ip-market.js";
import { renderIpMarketplace, renderIpMarketCatalogHtml } from "../work/studio-empire/ip-market-ui.js";
import { getAllDatabaseFilms } from "../work/studio-empire/film-database.js";

function assertFiniteNumbers(obj, path, seen = new Set()) {
  if (obj == null || typeof obj !== "object") return;
  if (seen.has(obj)) return;
  seen.add(obj);
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      const v = obj[i];
      if (typeof v === "number") {
        assert.ok(Number.isFinite(v), `Non-finite number at ${path}[${i}]: ${v}`);
      } else if (v && typeof v === "object") {
        assertFiniteNumbers(v, `${path}[${i}]`, seen);
      }
    }
    return;
  }
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === "number") {
      assert.ok(Number.isFinite(v), `Non-finite number at ${path}.${k}: ${v}`);
    } else if (v && typeof v === "object") {
      assertFiniteNumbers(v, `${path}.${k}`, seen);
    }
  }
}

function assertStateInvariants(s, label) {
  assert.ok(Number.isFinite(s.cash), `[${label}] cash is finite: ${s.cash}`);
  assert.ok(Number.isFinite(s.debt || 0), `[${label}] debt is finite`);
  assert.ok(Number.isFinite(s.rep), `[${label}] rep is finite`);
  assert.ok(Number.isFinite(s.week) && s.week >= 0, `[${label}] week is finite`);

  // Ledger reconciliation
  const ledgerSum = sum(s.ledger || [], (x) => x[2]);
  assert.equal(s.cash, ledgerSum, `[${label}] cash (${s.cash}) !== ledger sum (${ledgerSum})`);

  // People invariants
  for (let i = 0; i < s.people.length; i++) {
    const p = s.people[i];
    assert.ok(p && typeof p.name === "string", `[${label}] people[${i}] valid`);
    assert.ok(Number.isFinite(p.fee) && p.fee >= 0, `[${label}] people[${i}].fee finite`);
    assert.ok(Number.isFinite(p.pop), `[${label}] people[${i}].pop finite`);
    assert.ok(Number.isFinite(p.skill), `[${label}] people[${i}].skill finite`);
    assert.ok(Number.isFinite(p.loyalty ?? 0), `[${label}] people[${i}].loyalty finite`);
    if (p.earnedGenres) {
      assert.ok(Array.isArray(p.earnedGenres), `[${label}] people[${i}].earnedGenres is array`);
      for (const g of p.earnedGenres) {
        assert.ok(typeof g === "string" && g.length > 0, `[${label}] people[${i}].earnedGenres item valid`);
      }
    }
  }

  // Films invariants
  for (const f of s.films) {
    assert.ok(Number.isFinite(f.cost), `[${label}] film ${f.id} cost finite`);
    assert.ok(Number.isFinite(f.revenue), `[${label}] film ${f.id} revenue finite`);
    assert.ok(Number.isFinite(f.dom), `[${label}] film ${f.id} dom finite`);
    assert.ok(Number.isFinite(f.int), `[${label}] film ${f.id} int finite`);
    if (f.writer != null && f.writer !== "PLAYER") {
      assert.ok(s.people[f.writer], `[${label}] film ${f.id} writer ${f.writer} exists`);
    }
    if (Array.isArray(f.cast)) {
      for (const cid of f.cast) {
        assert.ok(cid === "PLAYER" || s.people[cid], `[${label}] film ${f.id} cast ${cid} exists`);
      }
    }
    if (Array.isArray(f.brands)) {
      for (const bid of f.brands) {
        assert.ok(s.brands[bid], `[${label}] film ${f.id} brand ${bid} exists`);
      }
    }
  }

  // Companies & M&A valuations
  for (let i = 0; i < s.companies.length; i++) {
    const c = s.companies[i];
    assert.ok(Number.isFinite(c.gross || 0), `[${label}] company[${i}].gross finite`);
    const val = computeRivalStudioValuation(s, i);
    assertFiniteNumbers(val, `${label}.maVal[${i}]`);
    const q = quoteRivalStudio(s, i);
    assertFiniteNumbers(q, `${label}.maQuote[${i}]`);
  }

  // Balance sheet, career stats, authoritative financials
  assertFiniteNumbers(computeBalanceSheet(s), `${label}.balanceSheet`);
  assertFiniteNumbers(computeCareerStats(s), `${label}.careerStats`);
  assertFiniteNumbers(computeAuthoritativeFinancials(s), `${label}.authFinancials`);

  // Startup finance / cap table
  if (s.startupFinance) {
    assertFiniteNumbers(s.startupFinance, `${label}.startupFinance`);
  }

  // Film database query (including Oldest first sort)
  const db = getAllDatabaseFilms(s);
  assert.ok(Array.isArray(db), `[${label}] filmDatabase returns array`);
}

function makeAndReleaseFilm(s, opts = {}) {
  const {
    title = "DFA Film " + (s.films.length + 1),
    genre = "Action",
    budget = 2500,
    presidentRoles = [],
    presidentAsActorRole = null,
    presidentAsDirector = false,
    presidentAsWriter = false,
    brand = "",
  } = opts;

  s = command(s, "create", {
    title,
    premise: "Audit stress-test feature.",
    genre,
    budget,
    audience: "Adults",
    rating: "PG-13",
    brand,
  });
  const fId = s.films.at(-1).id;
  if (presidentRoles.length) {
    const d = { id: fId };
    presidentRoles.forEach((r) => (d["role_" + CREATIVE_ROLES.indexOf(r)] = "1"));
    s = command(s, "setFounderRoles", d);
  }

  const writerObj = presidentAsWriter ? null : s.people.find((p) => p.role === "Writer" && free(s, p));
  const writer = writerObj ? writerObj.id : "PLAYER";
  s = command(s, "write", { id: fId, writer, weeks: 3, price: writerObj ? Math.max(50, Math.ceil((writerObj.fee || 100) * 1.25)) : 0 });

  for (let i = 0; i < 12; i++) {
    const f = s.films.find((x) => x.id === fId);
    if (!f || f.stage !== "Writing") break;
    s = command(s, "advance", { weeks: 1 });
  }
  if (s.films.find((x) => x.id === fId)?.stage === "Review") {
    s = command(s, "approve", { id: fId });
  }

  const fCast = s.films.find((x) => x.id === fId);
  if (fCast && fCast.stage === "Casting") {
    const dir = presidentAsDirector
      ? "PLAYER"
      : s.people.find((p) => p.role === "Director" && free(s, p))?.id ?? "PLAYER";
    const actors = s.people.filter((p) => p.role === "Actor" && free(s, p)).slice(0, 3);
    const shootData = {
      id: fId,
      director: String(dir),
      weeks: 4,
      budget,
    };
    if (presidentAsActorRole) {
      shootData.actor_0 = "PLAYER";
      shootData.role_0 = presidentAsActorRole;
      if (actors[0]) {
        shootData.actor_1 = String(actors[0].id);
        shootData.role_1 = "Supporting";
      }
    } else {
      actors.slice(0, 2).forEach((a, idx) => {
        shootData["actor_" + idx] = String(a.id);
        shootData["role_" + idx] = idx === 0 ? "Lead" : "Supporting";
      });
    }
    s = command(s, "shoot", shootData);
  }

  for (let i = 0; i < 80; i++) {
    const f = s.films.find((x) => x.id === fId);
    if (!f || f.stage === "Library" || f.stage === "Cancelled") break;
    if (f.event) {
      try {
        s = command(s, "resolve", { id: fId, choice: f.event.price <= s.cash ? "pay" : "cut" });
      } catch {
        s = command(s, "resolve", { id: fId, choice: "pay" });
      }
    } else if (f.stage === "Post") {
      s = command(s, "post", { id: fId, editing: 100, effects: 100, sound: 100, reshoots: 0, testing: 0 });
    } else if (f.stage === "Marketing") {
      if (!s.distribution?.agreements?.some((a) => a.status === "Active" && a.kind === "third-party" && s.week + 12 <= a.endWeek)) {
        s = command(s, "distNegotiate", {
          kind: "third-party",
          distributor: "universal-pictures",
          guaranteedFilms: 8,
          optionFilms: 12,
          domestic: true,
          international: true,
        });
      }
      const agreement = s.distribution?.agreements?.find((a) => a.status === "Active" && a.kind === "third-party" && s.week + 12 <= a.endWeek);
      s = command(s, "market", {
        id: fId,
        wait: 12,
        strategy: "Wide",
        ads: 500,
        trailers: 1,
        press: 1,
        billboards: 0,
        digital: 1,
        premiere: 0,
        agreementId: agreement ? String(agreement.id) : "",
      });
    } else {
      s = command(s, "advance", { weeks: 1 });
    }
  }
  return { s, filmId: fId };
}

test("DFA edge cases: President in f.cast during insolvency, event cut, queued shoot, replaceActor/replaceDirector", () => {
  let s = create(
    { studio: "DFA Studios", producer: "Austin Buhl", year: 2026, level: 1, cash: 50000, mode: "Normal" },
    42,
  );

  // 1. Create a film with President as Director + Lead Actor
  s = command(s, "create", { title: "Solo President", premise: "Edge test", genre: "Drama", budget: 2000, audience: "Adults", rating: "PG-13", brand: "" });
  const fId = s.films.at(-1).id;
  s = command(s, "write", { id: fId, writer: "PLAYER", weeks: 2 });
  for (let i = 0; i < 5 && s.films.find((x) => x.id === fId).stage === "Writing"; i++) s = command(s, "advance", { weeks: 1 });
  if (s.films.find((x) => x.id === fId).stage === "Review") s = command(s, "approve", { id: fId });

  const actor = s.people.filter((p) => p.role === "Actor" && free(s, p)).sort((a, b) => a.fee - b.fee)[0];
  s = command(s, "shoot", {
    id: fId,
    director: "PLAYER",
    actor_0: "PLAYER",
    role_0: "Lead",
    actor_1: String(actor.id),
    role_1: "Supporting",
    weeks: 6,
    budget: 2000,
  });

  // 2. Trigger production event and choose "cut" while PLAYER is in f.cast
  const f = s.films.find((x) => x.id === fId);
  f.event = { text: "Storm damages the set", price: 500 };
  s = command(s, "resolve", { id: fId, choice: "cut" });

  // 3. Trigger insolvency tick while PLAYER is in f.cast (filming)
  const cloneInsolvent = structuredClone(s);
  const fIns = cloneInsolvent.films.find((x) => x.id === fId);
  // Set cash just above committed so advance() starts, then weekly opex + photography drops available(s) < 0
  const targetCash = (fIns.remaining || 0) + 1;
  cloneInsolvent.ledger.push([cloneInsolvent.week, "Test drain", targetCash - cloneInsolvent.cash, null]);
  cloneInsolvent.cash = targetCash;
  if (cloneInsolvent.startup) cloneInsolvent.startup.stage = "established";
  if (cloneInsolvent.startupFinance) cloneInsolvent.startupFinance.stage = "established";
  const afterInsolventTick = command(cloneInsolvent, "advance", { weeks: 1 });
  assert.ok(afterInsolventTick.week === cloneInsolvent.week + 1);

  // 4. Replace actor when PLAYER is at slot 1
  const replacementActor = s.people.filter((p) => p.role === "Actor" && free(s, p) && !s.films.find((x) => x.id === fId).cast.includes(p.id)).sort((a, b) => a.fee - b.fee)[0];
  const afterReplaceActor = command(structuredClone(s), "replaceActor", { id: fId, slot: 1, actor: String(replacementActor.id) });
  assert.equal(afterReplaceActor.films.find((x) => x.id === fId).cast[1], replacementActor.id);

  // 5. Replace director when PLAYER is at slot 0
  const replacementDir = s.people.find((p) => p.role === "Director" && free(s, p));
  const afterReplaceDir = command(structuredClone(s), "replaceDirector", { id: fId, director: String(replacementDir.id) });
  assert.equal(afterReplaceDir.films.find((x) => x.id === fId).cast[0], replacementDir.id);

  // 6. Queue shoot with President in cast and advance
  let sQ = create({ studio: "Queue Test", producer: "Austin Buhl", year: 2026, level: 1, cash: 50000, mode: "Normal" }, 77);
  sQ = command(sQ, "create", { title: "Queued Pres", premise: "Q", genre: "Sci-Fi", budget: 2000, audience: "Adults", rating: "PG-13", brand: "" });
  const qId = sQ.films.at(-1).id;
  sQ = command(sQ, "write", { id: qId, writer: "PLAYER", weeks: 2 });
  for (let i = 0; i < 5 && sQ.films.find((x) => x.id === qId).stage === "Writing"; i++) sQ = command(sQ, "advance", { weeks: 1 });
  if (sQ.films.find((x) => x.id === qId).stage === "Review") sQ = command(sQ, "approve", { id: qId });
  const qActor = sQ.people.filter((p) => p.role === "Actor" && free(sQ, p)).sort((a, b) => a.fee - b.fee)[0];
  sQ = command(sQ, "queueShoot", {
    id: qId,
    director: "PLAYER",
    actor_0: "PLAYER",
    role_0: "Cameo",
    actor_1: String(qActor.id),
    role_1: "Lead",
    weeks: 4,
    budget: 2000,
    startWeek: sQ.week + 2,
  });
  sQ = command(sQ, "advance", { weeks: 4 });
  assert.ok(["Filming", "Post"].includes(sQ.films.find((x) => x.id === qId).stage));
});

test("DFA multi-decade stress: historical 2006 (20 years) + full subsystems + save/load", () => {
  let s = create(
    { studio: "DFA Historical 2006", producer: "Austin Buhl", year: 2006, timeline: "historical", level: 1, cash: 500000, mode: "Normal" },
    101,
  );
  assertStateInvariants(s, "hist2006-start");

  // Exercise startup funding, corporate credit card, credit line
  try { s = command(s, "drawCorporateCard", { amount: 500 }); } catch {}
  try { s = command(s, "payCorporateCard", { amount: 500 }); } catch {}
  try { s = command(s, "drawCredit", { amount: 1000 }); } catch {}
  try { s = command(s, "payCredit", { amount: 1000 }); } catch {}

  // Exercise IP Marketplace: claim a free Public Domain IP + buy a paid IP
  const pdIp = s.empire.ips.find((x) => !x.retired && !x.deal && isPublicDomainRight(x));
  if (pdIp) {
    s = command(s, "secure", { id: pdIp.id, term: "Purchase" });
    assert.equal(s.empire.ips.find((x) => x.id === pdIp.id).paid, 0);
  }
  const paidIp = s.empire.ips.find((x) => !x.retired && !x.deal && !isPublicDomainRight(x) && quoteIP(s, x, "Option") < 50000);
  if (paidIp) {
    s = command(s, "secure", { id: paidIp.id, term: "Option" });
  }

  // Release films across 20 years (1,040 weeks), exercising President roles, re-releases, licensing, M&A
  let firstReleasedId = null;
  for (let yr = 0; yr < 20; yr++) {
    if (yr % 4 === 0) {
      const res = makeAndReleaseFilm(s, {
        title: `Epic ${2006 + yr}`,
        genre: ["Action", "Sci-Fi", "Drama", "Horror", "Comedy"][yr % 5],
        budget: 3000,
        presidentRoles: yr === 0 ? ["Producer", "Director", "Writer"] : ["Producer"],
        presidentAsDirector: yr === 0,
        presidentAsWriter: yr === 0,
        presidentAsActorRole: yr === 4 ? "Cameo" : yr === 8 ? "Lead" : null,
      });
      s = res.s;
      if (!firstReleasedId) firstReleasedId = res.filmId;
    }

    // Re-release first film in year 6
    if (yr === 6 && firstReleasedId) {
      const f = s.films.find((x) => x.id === firstReleasedId);
      if (f && f.stage === "Library") {
        try {
          s = command(s, "reReleaseFilm", { id: firstReleasedId, edition: "Anniversary", marketing: 400 });
        } catch {}
      }
    }

    // License any library film with offers
    for (const f of s.films) {
      if (f.stage === "Library" && f.offers?.length) {
        try {
          s = command(s, "license", { id: f.id, offer: 0 });
        } catch {}
      }
    }

    // Try credit review / personal guarantee release periodically
    if (yr === 5) {
      try { s = command(s, "requestCreditIncrease", {}); } catch {}
      try { s = command(s, "releasePersonalGuarantee", {}); } catch {}
    }

    // Advance remaining weeks in the year
    s = command(s, "advance", { weeks: 40 });
    if (yr % 5 === 4) {
      assertStateInvariants(s, `hist2006-yr${yr + 1}`);
    }
  }

  // Try M&A acquisition of an eligible rival studio
  s.cash += 50000000;
  s.ledger.push([s.week, "DFA M&A test capital", 50000000, null]);
  for (let i = 0; i < s.companies.length; i++) {
    const q = quoteRivalStudio(s, i);
    if (q.eligible && q.price <= s.cash) {
      s = command(s, "acquireRivalStudio", { id: i });
      break;
    }
  }
  s = command(s, "advance", { weeks: 26 });
  assertStateInvariants(s, "hist2006-end");

  // Save/load round-trip via serializeSaveFile / parseSaveFile + migrate
  const serialized = serializeSaveFile(s, 0);
  const parsed = parseSaveFile(serialized, 0);
  const reloaded = migrate(parsed.state);
  assertStateInvariants(reloaded, "hist2006-reloaded");
});

test("DFA multi-decade stress: historical 2026 (20 years), foundation (25 years), fictional (20 years)", () => {
  const configs = [
    { name: "hist2026", opts: { studio: "Modern DFA", producer: "Austin Buhl", year: 2026, timeline: "historical", level: 2, cash: 500000, mode: "Normal" }, years: 20, seed: 202 },
    { name: "foundation1970", opts: { studio: "Classic DFA", producer: "Austin Buhl", year: 1970, timeline: "foundation", level: 1, cash: 150000, mode: "Normal" }, years: 25, seed: 303 },
    { name: "fictional2026", opts: { studio: "Fictional DFA", producer: "Austin Buhl", year: 2026, timeline: "fictional", level: 1, cash: 250000, mode: "Normal" }, years: 20, seed: 404 },
  ];

  for (const cfg of configs) {
    let s = create(cfg.opts, cfg.seed);
    assertStateInvariants(s, cfg.name + "-start");

    const { s: s1, filmId } = makeAndReleaseFilm(s, {
      title: cfg.name + " Launch",
      genre: "Sci-Fi",
      budget: 2500,
      presidentRoles: ["Producer", "Actor"],
      presidentAsActorRole: "Cameo",
    });
    s = s1;

    // Advance in 52-week chunks
    for (let y = 0; y < cfg.years; y++) {
      s = command(s, "advance", { weeks: 52 });
      if (y === 5) {
        const f = s.films.find((x) => x.id === filmId);
        if (f && f.stage === "Library") {
          try {
            s = command(s, "reReleaseFilm", { id: filmId, edition: "Director's Cut", marketing: 400 });
          } catch {}
        }
      }
      if (y % 10 === 9) {
        assertStateInvariants(s, `${cfg.name}-yr${y + 1}`);
      }
    }

    assertStateInvariants(s, cfg.name + "-end");

    // Save/load round-trip
    const raw = encode(s);
    assert.ok(typeof raw === "string" && raw.length > 0);
    const serialized = serializeSaveFile(s, 1);
    const parsed = parseSaveFile(serialized, 1);
    assertStateInvariants(migrate(parsed.state), cfg.name + "-reloaded");
  }
});


test("DFA IP Marketplace Genre filter dropdown markup & secondary genre support", () => {
  const s = create(
    { studio: "Genre Test", producer: "Austin Buhl", year: 2026, timeline: "historical", level: 1, cash: 100000, mode: "Normal" },
    505,
  );
  // Inject a secondaryGenre on one IP to verify multi-genre matching attribute
  s.empire.ips[0].secondaryGenre = "Sci-Fi";
  const h = {
    btn: (l, a, id) => `<button data-action="${a}" data-id="${id}">${l}</button>`,
    field: (l, n, v) => `<input name="${n}" value="${v ?? ""}">`,
    form: (a, b) => `<form data-action="${a}">${b}</form>`,
    select: (l, n) => `<select name="${n}"></select>`,
    panel: (t, b) => `<section><h2>${t}</h2>${b}</section>`,
    esc: (x) => String(x ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"),
    money: (n) => "$" + n,
    types: ["Novel"],
    genres: ["Action", "Drama", "Sci-Fi"],
  };
  const html = renderIpMarketplace(s, h) + renderIpMarketCatalogHtml();
  assert.ok(html.includes("data-ipm-genre"), "renders dedicated Genre filter dropdown");
  assert.ok(html.includes("<option value=\"\">All genres</option>"), "includes All genres default option");
  assert.ok(html.includes("<option value=\"Superhero\">Superhero</option>"), "includes Superhero genre option");
  assert.ok(html.includes("<option value=\"Sci-Fi\">Sci-Fi</option>"), "includes Sci-Fi genre option");
  assert.ok(html.includes(`|${s.empire.ips[0].genre.toLowerCase()}|sci-fi|`), "encodes primary + secondary genres in data-genres");
  assert.ok(!html.includes("</small></p>"), "no stray </small> closing tag in intro paragraph");
});

test("DFA legacy save migration strips modern fields and recovers cleanly", () => {
  const s = create(
    { studio: "Legacy Studio", producer: "Austin Buhl", year: 2016, timeline: "historical", level: 1, cash: 50000, mode: "Normal" },
    606,
  );
  const legacy = structuredClone(s);
  delete legacy.startupFinance;
  delete legacy.corporate;
  delete legacy.filmRatings;
  for (const p of legacy.people) {
    delete p.earnedGenres;
    delete p.genreCredits;
  }
  const migrated = migrate(legacy);
  assertStateInvariants(migrated, "legacy-migrated");
  const advanced = command(migrated, "advance", { weeks: 12 });
  assertStateInvariants(advanced, "legacy-migrated-advanced");
});
