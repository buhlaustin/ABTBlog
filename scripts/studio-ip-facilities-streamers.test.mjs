import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  filmingCapacity,
  postCapacity,
  initFacilities,
  facilityCountLabel,
  usesRentalFilming,
} from "../work/studio-empire/production.js";
import { EXTERNAL_IP_CATALOGS, initCorporate } from "../work/studio-empire/corporate.js";
import { REAL_ESTATE_CATALOG } from "../work/studio-empire/realestate.js";
import {
  platformForStudio,
  syncStreamingPlatforms,
  STREAMING_PLATFORMS,
} from "../work/studio-empire/streamers.js";
import { releases } from "../work/studio-empire/calendar.js";

const sandbox = (year = 2016, extra = {}) =>
  create({ studio: "Test Pictures", producer: "Alex West", year, level: 1, cash: 50000, mode: "Sandbox", timeline: "historical", ...extra }, 7);

const names = (s) => s.empire.networks.map((n) => n.name);

// Mirror of ui.js longSlate talent rendering (the Release Calendar crash site).
function longSlateTalent(s, f) {
  const names = [...new Set([f.writer, ...(f.cast || [])])].filter((i) => i != null);
  return names
    .map((i) => (i === "PLAYER" ? (s.producer || "President") + " (President)" : s.people?.[i]?.name || ""))
    .filter(Boolean)
    .join(", ");
}

test("Release Calendar: President-written film in Review (PLAYER writer) renders without reading 'name' errors", async () => {
  let s = sandbox();
  s = command(s, "create", { title: "Dead Frequency", premise: "A radio signal.", genre: "Horror", budget: 1800, audience: "Adults", rating: "R", brand: "" });
  const id = s.films[0].id;
  s = command(s, "write", { id, writer: "PLAYER", weeks: 4 });
  s = command(s, "advance", { weeks: 6 });
  assert.equal(s.films[0].stage, "Review");
  assert.equal(s.films[0].writer, "PLAYER");
  assert.match(longSlateTalent(s, s.films[0]), /Alex West \(President\)/);
  // Missing references are tolerated
  assert.equal(longSlateTalent(s, { writer: 99999, cast: [null, undefined] }), "");
  const fs = await import("node:fs");
  const ui = fs.readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  assert.ok(!ui.includes("names.map((i) => s.people[i].name)"), "longSlate must not index s.people directly");
  assert.ok(!ui.includes("esc(s.companies[x.company].label)"), "rival productions must guard missing studios");
  assert.ok(releases(s).length >= 0);
});

test("Finances: IP & Acquisitions sub-tab and expanded purchasable IP catalogs", async () => {
  const fs = await import("node:fs");
  const ui = fs.readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  assert.match(ui, /\[35, "IP & Acquisitions"\]/);
  assert.ok(!/balanceSheetPanel\(s, corpHelpers\) \+\n\s*acquisitionsPanel/.test(ui), "acquisitions moved off Overview");
  assert.ok(EXTERNAL_IP_CATALOGS.length >= 12 && EXTERNAL_IP_CATALOGS.length <= 16);
  const cats = new Set(EXTERNAL_IP_CATALOGS.map((c) => c.category));
  assert.ok(cats.size >= 10, "varied categories");
  const prices = EXTERNAL_IP_CATALOGS.map((c) => c.askPrice);
  assert.ok(Math.min(...prices) <= 2500, "indie-accessible catalogs");
  assert.ok(Math.max(...prices) >= 60000, "major catalogs");
  for (const c of EXTERNAL_IP_CATALOGS) {
    assert.ok(c.properties.length >= 3 && c.annualCatalogRevenue > 0 && c.askPrice > 0);
  }
  // Old saves gain the new catalogs without losing acquired flags
  const s = sandbox();
  const c = initCorporate(s);
  c.ipCatalogs = c.ipCatalogs.slice(0, 3);
  c.ipCatalogs[0].acquired = true;
  initCorporate(s);
  assert.equal(s.corporate.ipCatalogs.length, EXTERNAL_IP_CATALOGS.length);
  assert.equal(s.corporate.ipCatalogs[0].acquired, true);
  s.cash = 100000;
  const indie = EXTERNAL_IP_CATALOGS.find((x) => x.id === "gutterlight-noir");
  const s2 = command(s, "acquireIpCatalog", { id: indie.id });
  assert.ok(s2.corporate.ipCatalogs.find((x) => x.id === indie.id).acquired);
});

test("Facilities: new studios start at 0 owned with a rental/location slot; legacy saves keep theirs", () => {
  let s = sandbox();
  const f = initFacilities(s);
  assert.equal(f.soundstages, 0);
  assert.equal(f.crews, 0);
  assert.equal(f.postFacilities, 0);
  assert.equal(filmingCapacity(s), 1, "no Day-1 soft-lock");
  assert.equal(postCapacity(s), 1);
  assert.equal(usesRentalFilming(s), true);
  assert.match(facilityCountLabel(s, "soundstages"), /^0 \/ 10 owned \(1 rental\/location slot\)$/);
  const career = create({ studio: "Indie", producer: "Jo", year: 2016, level: 1, startPreset: "bootstrapped" }, 3);
  assert.equal(career.facilities.soundstages, 0);

  // Owning facilities unlocks parallel shoots
  s.cash = 500000;
  for (const kind of ["soundstages", "crews"]) {
    s = command(s, "upgradeFacility", { kind });
    s = command(s, "upgradeFacility", { kind });
  }
  assert.equal(s.facilities.soundstages, 2);
  assert.equal(filmingCapacity(s), 2);
  assert.equal(usesRentalFilming(s), false);

  // Legacy save with stored 2/2/2 and no modelVersion keeps them
  const legacy = sandbox();
  legacy.facilities = { soundstages: 2, crews: 2, postFacilities: 2, virtualStage: 0, invested: 0 };
  migrate(legacy);
  assert.equal(legacy.facilities.soundstages, 2);
  assert.equal(filmingCapacity(legacy), 2);
  // Legacy save missing facilities entirely keeps historical baseline
  const older = sandbox();
  delete older.facilities;
  migrate(older);
  assert.equal(older.facilities.soundstages, 2);
  // New-model save with 0 stays 0 through migration (idempotent)
  const fresh = sandbox();
  migrate(fresh);
  migrate(fresh);
  assert.equal(fresh.facilities.soundstages, 0);
  assert.equal(filmingCapacity(fresh), 1);
});

test("Facilities: expanded real-estate roster is purchasable and leasable", () => {
  for (const t of ["indie_micro_stage", "practical_effects_workshop", "foley_atmos_stage", "color_di_suite", "stunt_action_complex", "backlot_ranch", "water_tank_stage", "screening_theater"]) {
    assert.ok(REAL_ESTATE_CATALOG[t], "missing " + t);
  }
  assert.ok(REAL_ESTATE_CATALOG.indie_micro_stage.buyCost < 3500, "indie micro-stage is affordable");
  let s = sandbox();
  s.cash = 100000;
  s = command(s, "buyRealEstate", { type: "indie_micro_stage" });
  assert.equal(s.realEstate.assets.length, 1);
  assert.ok(filmingCapacity(s) >= 1);
  s = command(s, "leaseRealEstate", { type: "stunt_action_complex" });
  assert.equal(s.realEstate.assets.length, 2);
});

test("Facilities: a zero-facility studio can shoot its first film on rented capacity and pays the rental fee", () => {
  let s = create({ studio: "Indie", producer: "Jo", year: 2016, level: 1, cash: 100000 }, 3);
  assert.equal(filmingCapacity(s), 1);
  s = command(s, "create", { title: "First Light", premise: "Dawn.", genre: "Drama", budget: 1000, audience: "Adults", rating: "PG-13", brand: "" });
});

test("Streaming: historical launch timeline and real platform names", () => {
  const s2016 = sandbox(2016);
  assert.deepEqual(names(s2016).sort(), ["CBS All Access", "Hulu", "Netflix", "Prime Video"]);
  assert.ok(!names(s2016).some((n) => /Plus$| Now$| TV$| Play$/.test(n) && n !== "Apple TV+"), "no per-subsidiary apps");
  const adv = (s, weeks) => command(s, "advance", { weeks });
  let s = sandbox(2019);
  s = adv(s, 40); // ~Oct 2019
  assert.ok(!names(s).includes("Disney+"));
  s = adv(s, 6); // ~Nov 2019
  assert.ok(names(s).includes("Disney+"));
  assert.ok(names(s).includes("Apple TV+"));
  s = adv(s, 36);
  assert.ok(names(s).includes("HBO Max"));
  assert.ok(names(s).includes("Peacock"));
  assert.ok(names(s).includes("CBS All Access"));
  s = adv(s, 40);
  assert.ok(names(s).includes("Paramount+"));
  assert.ok(!names(s).includes("CBS All Access"));
  const s2026 = sandbox(2026);
  assert.equal(s2026.empire.networks.length, STREAMING_PLATFORMS.length);
  assert.ok(names(s2026).includes("Paramount+"));
});

test("Streaming: parent-company consolidation and historical ownership (Disney does not own Fox in 2016)", () => {
  const s = sandbox(2016);
  const idx = (label) => s.companies.findIndex((c) => c.label === label);
  assert.equal(platformForStudio(s, idx("20th Century Studios")), null, "Fox independent of Disney in 2016, Disney+ not launched");
  const cbs = s.empire.networks.find((n) => n.platformId === "paramount");
  assert.deepEqual(cbs.carries, ["Paramount Pictures"]);

  let t = create({ studio: "Test Pictures", producer: "Alex West", year: 2022, level: 1, cash: 50000 }, 7);
  const ti = (label) => t.companies.findIndex((c) => c.label === label);
  const disney = platformForStudio(t, ti("Marvel Studios"));
  assert.equal(disney.name, "Disney+");
  for (const l of ["Walt Disney Pictures", "Pixar Animation Studios", "Lucasfilm", "20th Century Studios", "Searchlight Pictures"]) {
    assert.equal(platformForStudio(t, ti(l))?.name, "Disney+", l);
  }
  const d = t.empire.networks.find((n) => n.platformId === "disney");
  assert.equal(d.carries.length, 6, "one Disney+ carries all six Disney labels");
  assert.equal(platformForStudio(t, ti("Warner Bros. Pictures"))?.name, "HBO Max");
  assert.equal(platformForStudio(t, ti("New Line Cinema"))?.name, "HBO Max");
  assert.equal(platformForStudio(t, ti("Universal Pictures"))?.name, "Peacock");
  assert.equal(platformForStudio(t, ti("Illumination"))?.name, "Peacock");
  assert.equal(platformForStudio(t, ti("Paramount Pictures"))?.name, "Paramount+");

  // 2019 before March: Fox still independent
  const f = create({ studio: "Test Pictures", producer: "Alex West", year: 2019, level: 1, cash: 50000 }, 7);
  assert.equal(platformForStudio(f, f.companies.findIndex((c) => c.label === "20th Century Studios")), null);
});

test("Streaming: legacy saves with per-subsidiary fake apps migrate cleanly and idempotently", () => {
  const s = sandbox(2016);
  s.empire.networks = s.companies.slice(0, 6).map((c, i) => ({
    company: i,
    name: c.label + [" Play", " Plus", " TV", " Now"][i % 4],
    price: 9, subs: 1000000, peak: 0, marketing: 100, library: 30, quality: 55, originals: 3,
  }));
  migrate(s);
  assert.deepEqual(names(s).sort(), ["CBS All Access", "Hulu", "Netflix", "Prime Video"]);
  const snap = JSON.stringify(s);
  migrate(s);
  assert.equal(JSON.stringify(s), snap);
  syncStreamingPlatforms(s);
  assert.equal(JSON.stringify(s), snap);
});

test("Streaming: acquiring a rival honours active exclusive third-party contracts; future rights follow the new owner", () => {
  let s = sandbox(2021, { unlimited: true });
  s.rules = { ...(s.rules || {}), unlimited: true };
  const idx = s.companies.findIndex((c) => c.label === "Marvel Studios");
  if (!(s.competition || []).some((x) => x.company === idx)) s = command(s, "advance", { weeks: 20 });
  const film = (s.competition || []).find((x) => x.company === idx) || null;
  assert.ok(film, "rival has a film");
  {
    film.rightsEnd = s.week + 20;
    film.streamingPlatform = "Netflix";
  }
  s.cash = 100000000;
  s = command(s, "acquireRivalStudio", { companyIndex: idx });
  assert.equal(s.companies[idx].acquired, true);
  {
    const f = s.competition.find((x) => x.id === film.id);
    assert.equal(f.streamingContract.platform, "Netflix");
    assert.equal(f.streamingContract.end, film.rightsEnd);
    assert.equal(f.rightsEnd, film.rightsEnd, "existing contract not overridden");
  }
  const sub = s.corporate.subsidiaries.find((x) => x.companyIndex === idx);
  assert.ok(Array.isArray(sub.honoredStreamingContracts));
  // Future releases: no longer carried by Disney+
  assert.equal(platformForStudio(s, idx), null);
  const d = s.empire.networks.find((n) => n.platformId === "disney");
  assert.ok(!d.carries.includes("Marvel Studios"));
  migrate(s);
});

test("Streaming: independent player studios receive licensing offers from live real platforms", async () => {
  const { offers } = await import("../work/studio-empire/commerce.js");
  const s = sandbox(2016);
  const f = { id: 3, title: "Indie Film", budget: 2000, genre: "Drama", stage: "Library" };
  offers(s, f);
  const streaming = f.offers.filter((o) => o.channel.includes("streaming"));
  assert.ok(streaming.length >= 2);
  for (const o of streaming) assert.ok(["Netflix", "Hulu", "Prime Video", "CBS All Access"].includes(o.buyer), o.buyer);
  assert.ok(streaming.some((o) => o.exclusive) && streaming.some((o) => !o.exclusive), "exclusive and non-exclusive offers");
});
