import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate, festivalCatalog, festivals } from "../work/studio-empire/calendar.js";
import { encode } from "../work/studio-empire/saves.js";
import {
  INVENTORY_RANGES,
  askingPriceFor,
  migrateFestival,
  filmHasIpRights,
} from "../work/studio-empire/festival.js";
import {
  isTalentEligibleForNewWork,
  isDeceasedInYear,
} from "../work/studio-empire/talent-eligibility.js";
import { TALENT_LIFESPAN } from "../work/studio-empire/talent-lifespan.js";
import { recordFestivalAcquisitionRights } from "../work/studio-empire/distribution.js";

function career(opts = {}, seed = 2016) {
  return create(
    { studio: "Quartz", producer: "Rae", year: 2016, cash: 250000, level: 1, timeline: "historical", ...opts },
    seed,
  );
}

function advanceToFestival(s, weekOfYear) {
  const target = s.week + ((weekOfYear - (s.week % 52) + 52) % 52 || 52);
  return command(s, "advance", { weeks: Math.max(1, target - s.week) });
}

test("major, mid-sized, and smaller festivals open expanded indie acquisition slates", () => {
  let s = career();
  const seen = { major: [], mid: [], small: [] };
  for (let i = 0; i < 52; i++) {
    s = command(s, "advance", { weeks: 1 });
    const year = 2016 + Math.floor((s.week - 1) / 52);
    for (const meta of festivalCatalog) {
      if ((s.week - 1) % 52 !== meta.week) continue;
      if (year < meta.founded) continue;
      const listings = s.markets.filter((m) => m.label === meta.label && m.windowYear === year);
      const [lo, hi] = INVENTORY_RANGES[meta.tier];
      assert.ok(
        listings.length >= lo && listings.length <= hi,
        meta.label + " opened " + listings.length + " titles, expected " + lo + "–" + hi,
      );
      seen[meta.tier].push(listings.length);
      for (const film of listings) {
        assert.equal(film.indie, true);
        assert.notEqual(film.seller, "Marvel Studios");
        assert.ok(!s.companies.some((c) => c.label === film.seller), film.seller + " should not be a rival studio seller");
        for (const id of [...(film.cast || []), film.writer]) {
          const p = s.people[id];
          assert.ok(p, "missing credit " + id);
          assert.equal(isDeceasedInYear(p, year), false, p.name + " was deceased in " + year);
          assert.equal(isTalentEligibleForNewWork(s, p, { year, budget: film.budget }), true, p.name + " ineligible for " + film.title);
        }
      }
    }
  }
  assert.ok(seen.major.length, "expected major festival markets");
  assert.ok(seen.mid.length, "expected mid-sized festival markets");
  assert.ok(seen.small.length, "expected smaller festival markets");
});

test("festival inventory stays stable across save, reload, and later navigation", () => {
  let s = career({}, 77);
  s = advanceToFestival(s, 3);
  const before = s.markets.filter((m) => m.label === "Sundance Film Festival").map((m) => m.id + ":" + m.title);
  assert.ok(before.length >= 25);
  const packed = encode(s, false);
  assert.ok(packed.includes("Sundance Film Festival"));
  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  const afterLoad = loaded.markets.filter((m) => m.label === "Sundance Film Festival").map((m) => m.id + ":" + m.title);
  assert.deepEqual(afterLoad, before);
  const again = migrate(JSON.parse(JSON.stringify(loaded)));
  const afterNav = again.markets.filter((m) => m.label === "Sundance Film Festival").map((m) => m.id + ":" + m.title);
  assert.deepEqual(afterNav, before);
});

test("Marilyn Monroe is never cast on a 2016 festival or rival production", () => {
  assert.equal(TALENT_LIFESPAN["Marilyn Monroe"].d, 1962);
  let s = career({ year: 2016 }, 2016);
  const monroe = s.people.find((p) => p.name === "Marilyn Monroe");
  assert.ok(monroe);
  assert.equal(isTalentEligibleForNewWork(s, monroe, { year: 2016 }), false);
  s = advanceToFestival(s, 3);
  const ids = new Set(s.markets.flatMap((m) => [...(m.cast || []), m.writer]));
  assert.equal(ids.has(monroe.id), false);
  for (const film of s.competition) {
    assert.equal((film.crew || []).includes(monroe.id), false, film.title + " cast Monroe");
  }
});

test("minimum working age, retirement, career window, and festival compensation stay realistic", () => {
  const s = career({ year: 2016 }, 33);
  const child = { name: "Generic Child", role: "Actor", age: 6, fee: 40, retired: false };
  assert.equal(isTalentEligibleForNewWork(s, child, { year: 2016 }), false);
  const retired = s.people.find((p) => p.role === "Actor" && !p.retired);
  retired.retired = true;
  assert.equal(isTalentEligibleForNewWork(s, retired, { year: 2016 }), false);
  retired.retired = false;
  const debut = s.people.find((p) => p.debutWeek > s.week);
  if (debut) assert.equal(isTalentEligibleForNewWork(s, debut, { year: 2016 }), false);
  const star = s.people.find((p) => p.role === "Actor" && p.fee > 4000);
  if (star) assert.equal(isTalentEligibleForNewWork(s, star, { year: 2016, budget: 400 }), false);
  let t = career({ year: 2016 }, 33);
  t = advanceToFestival(t, 3);
  for (const film of t.markets.filter((m) => m.label === "Sundance Film Festival")) {
    for (const id of film.cast || []) {
      const p = t.people[id];
      if (film.budget < 1200) assert.ok((p.fee || 0) <= 800 || p.role !== "Actor" || film.budget >= 1200);
    }
  }
});

test("historical credits remain intact when a performer is later ineligible", () => {
  const s = career({ year: 2016, timeline: "historical" }, 9);
  const monroe = s.people.find((p) => p.name === "Marilyn Monroe");
  s.competition.push({
    id: -999,
    title: "The Misfits",
    company: 0,
    crew: [monroe.id],
    release: -20,
    weekly: [],
    historical: true,
  });
  const migrated = migrate(JSON.parse(JSON.stringify(s)));
  const kept = migrated.competition.find((f) => f.title === "The Misfits");
  assert.ok(kept.crew.includes(monroe.id));
});

test("rights tiers keep theatrical distribution separate from IP ownership", () => {
  let s = career({ cash: 500000 }, 44);
  s = advanceToFestival(s, 3);
  const listing = s.markets.find((m) => !m.sold && (m.availableRights || []).includes("Worldwide theatrical"));
  assert.ok(listing);
  const cash = s.cash;
  s = command(s, "acquire", { id: listing.id, rights: "Worldwide theatrical" });
  const film = s.films.at(-1);
  assert.equal(film.distributionOnly, true);
  assert.equal(film.ipRights.ownership, false);
  assert.equal(film.ipRights.sequel, false);
  assert.equal(film.ipRights.remake, false);
  assert.equal(film.ipRights.television, false);
  assert.equal(film.ipRights.merchandise, false);
  assert.equal(filmHasIpRights(film), false);
  const rights = s.distribution.rights.find((r) => r.filmId === film.id);
  assert.equal(rights.source, "festival-acquisition");
  assert.equal(rights.package, "Worldwide theatrical");
  assert.equal(rights.ipRights.ownership, false);
  const paid = cash - s.cash;
  assert.equal(paid, askingPriceFor(listing, "Worldwide theatrical"));
  const ledgerHits = s.ledger.filter((r) => r[3] === film.id && r[2] < 0 && /theatrical|Worldwide|Distribution/i.test(r[1]));
  assert.equal(ledgerHits.length, 1);
  recordFestivalAcquisitionRights(s, film);
  assert.equal(s.distribution.rights.filter((r) => r.filmId === film.id).length, 1);
});

test("full ownership grants IP rights and legacy Distribution/Ownership commands still work", () => {
  let s = career({ cash: 500000 }, 45);
  s = advanceToFestival(s, 3);
  const owned = s.markets.find((m) => !m.sold && (m.availableRights || []).includes("Full film ownership"));
  const leased = s.markets.find((m) => !m.sold && m.id !== owned?.id);
  assert.ok(leased);
  s = command(s, "acquire", { id: leased.id, rights: "Distribution" });
  assert.equal(s.films.at(-1).distributionOnly, true);
  if (owned) {
    s = command(s, "acquire", { id: owned.id, rights: "Ownership" });
    const film = s.films.at(-1);
    assert.equal(film.distributionOnly, false);
    assert.equal(film.ipRights.ownership, true);
    assert.equal(film.ipRights.sequel, true);
  }
});

test("older festival acquisitions migrate without changing film IDs or cash history", () => {
  let s = career({ cash: 400000 }, 12);
  s = advanceToFestival(s, 3);
  const listing = s.markets.find((m) => !m.sold);
  s = command(s, "acquire", { id: listing.id, rights: "Distribution" });
  const film = s.films.at(-1);
  const filmId = film.id;
  const cash = s.cash;
  delete film.rightsPackage;
  delete film.ipRights;
  delete film.producerShare;
  film.distributionOnly = true;
  for (const m of s.markets) {
    delete m.availableRights;
    delete m.indie;
    delete m.windowYear;
  }
  delete s.festivalWindows;
  const migrated = migrateFestival(migrate(JSON.parse(JSON.stringify(s))));
  const restored = migrated.films.find((f) => f.id === filmId);
  assert.ok(restored);
  assert.equal(restored.rightsPackage, "Worldwide theatrical");
  assert.equal(restored.ipRights.ownership, false);
  assert.equal(migrated.cash, cash);
  assert.ok(migrated.markets.every((m) => Array.isArray(m.availableRights)));
});

test("rival studios still purchase festival titles", () => {
  let s = career({}, 88);
  s = advanceToFestival(s, 3);
  assert.ok(s.markets.some((m) => m.sold && m.sold !== s.studio));
  assert.ok(s.competition.some((f) => f.premiere === "Sundance Film Festival" || f.festival));
});

test("existing festival index order is unchanged for the original five events", () => {
  assert.deepEqual(
    festivals.slice(0, 5).map((f) => f[0]),
    [
      "Sundance Film Festival",
      "SXSW Film Festival",
      "Cannes Film Festival",
      "Venice International Film Festival",
      "Toronto International Film Festival",
    ],
  );
});
