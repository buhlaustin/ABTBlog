import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, forecast, gross } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  listAgreements,
  getAgreement,
  parseAgreementSpec,
  attachFilmToAgreement,
  theatricalStudioShare,
  theatricalFormatEconomics,
  theatricalReachModifier,
  settleTheatricalWeek,
  formatCommitmentSummary,
  getBookingForFilm,
} from "../work/studio-empire/distribution.js";
import {
  calculateMultiFormatLift,
  isFormatAvailable,
  initNovux,
} from "../work/studio-empire/novux.js";

function career(opts = {}, seed = 2016) {
  return create(
    { studio: "Quartz", producer: "Rae", year: 2016, cash: 200000, level: 1, ...opts },
    seed,
  );
}

function sandbox(opts = {}, seed = 722) {
  return create(
    {
      studio: "Maryville Pictures",
      producer: "Austin",
      year: 2016,
      cash: 200000,
      level: 1,
      mode: "Sandbox",
      rivals: 5,
      ...opts,
    },
    seed,
  );
}

function marketingFilm(s, extra = {}) {
  const f = {
    id: ++s.seq,
    title: extra.title || "Format Feature",
    genre: extra.genre || "Action",
    stage: "Marketing",
    budget: 4000,
    ads: 500,
    quality: 70,
    script: 68,
    weekly: [],
    history: [],
    contracts: [],
    brands: [],
    spots: [],
    deals: [],
    offers: [],
    cast: [],
    crew: [],
    dom: 0,
    int: 0,
    cost: 0,
    revenue: 0,
    buzz: 20,
    awareness: 20,
    chemistry: 0,
    rating: "PG-13",
    audience: "Adults",
    kind: "Original",
    ...extra,
  };
  s.films.push(f);
  return f;
}

function payLedger(s, f, type, n) {
  s.cash += n;
  s.ledger.push([s.week, type, n, f?.id || 0]);
}

test("fresh studios can use IMAX, Dolby Cinema, 3D, and 4DX without NovuxVision", () => {
  const s = career({ year: 2016 });
  initNovux(s);
  assert.equal(s.novux.techs.novux_vision.unlocked, false);
  assert.equal(isFormatAvailable(s, "IMAX"), true);
  assert.equal(isFormatAvailable(s, "Dolby Cinema"), true);
  assert.equal(isFormatAvailable(s, "3D"), true);
  assert.equal(isFormatAvailable(s, "4DX"), true);
  assert.equal(isFormatAvailable(s, "NovuxVision"), false);

  const imax = calculateMultiFormatLift(s, "Wide", ["IMAX"], "Action");
  assert.deepEqual(imax.formats, ["IMAX"]);
  assert.ok(imax.multiplier > 1 && imax.multiplier < 1.2);
  assert.ok(imax.masteringCost >= 380);

  const stacked = calculateMultiFormatLift(s, "Wide", ["IMAX", "3D"], "Action");
  const naive = 1 + (imax.multiplier - 1) + (calculateMultiFormatLift(s, "Wide", ["3D"], "Action").multiplier - 1);
  assert.ok(stacked.multiplier < naive, "stacked third-party formats must cannibalize rather than add linearly");
  assert.ok(stacked.multiplier <= 1.36);

  const blocked = calculateMultiFormatLift(s, "Wide", ["NovuxVision"], "Action");
  assert.equal(blocked.multiplier, 1);
  assert.deepEqual(blocked.formats, []);
});

test("historical era gates third-party formats while modern starts stay flexible", () => {
  const early = career({ year: 1998 });
  assert.equal(isFormatAvailable(early, "IMAX"), false);
  assert.equal(isFormatAvailable(early, "3D"), false);
  const imaxYear = career({ year: 2002 });
  assert.equal(isFormatAvailable(imaxYear, "IMAX"), true);
  assert.equal(isFormatAvailable(imaxYear, "Dolby Cinema"), false);
  const modern = sandbox({ year: 2026 });
  assert.equal(isFormatAvailable(modern, "IMAX"), true);
  assert.equal(isFormatAvailable(modern, "Dolby Cinema"), true);
});

test("negotiating exhibition deals can include IMAX and NovuxVision clauses", () => {
  let s = career();
  s = command(s, "distNegotiate", {
    kind: "exhibition",
    exhibitor: "amc",
    studioShare: 45,
    exhibitorShare: 55,
    guaranteedScreens: 4000,
    guaranteedFilms: 1,
    domestic: true,
    international: true,
    format_standard: "on",
    format_imax: "on",
    guaranteedImaxScreens: 120,
    premiumStudioShare: 52,
    formatExclusivity: "opening",
    formatExclusivityWeeks: 2,
  });
  const a = listAgreements(s, { status: "Active" })[0];
  assert.ok(a.terms.formatTerms?.active);
  assert.ok(a.terms.formatTerms.formats.includes("IMAX"));
  assert.equal(a.terms.formatTerms.guaranteedScreens.IMAX, 120);
  assert.equal(a.terms.formatTerms.premiumStudioShare, 0.52);
  assert.equal(a.terms.formatTerms.exclusivity, "opening");
  assert.match(formatCommitmentSummary(a), /IMAX/);

  initNovux(s);
  s.novux.techs.novux_vision.unlocked = true;
  s.novux.techs.novux_vr.unlocked = true;
  s = command(s, "distNegotiate", {
    kind: "third-party",
    distributor: "universal-pictures",
    studioShare: 38,
    exhibitorShare: 55,
    distributionFee: 12,
    guaranteedScreens: 3200,
    guaranteedFilms: 1,
    domestic: true,
    international: true,
    formats: ["Standard 2D", "NovuxVision", "Novux VR", "IMAX"],
    guaranteedNovuxVisionScreens: 40,
    guaranteedNovuxVrScreens: 18,
    premiumStudioShare: 58,
    formatExclusivity: "run",
  });
  const multi = listAgreements(s, { status: "Active" }).find((x) => x.kind === "third-party");
  assert.ok(multi.terms.formatTerms.formats.includes("NovuxVision"));
  assert.ok(multi.terms.formatTerms.formats.includes("Novux VR"));
  assert.ok(multi.terms.formatTerms.formats.includes("IMAX"));
});

test("standard negotiation rejects locked Novux formats and sandbox notes unlock state", () => {
  let s = career();
  initNovux(s);
  assert.throws(
    () =>
      command(s, "distNegotiate", {
        kind: "exhibition",
        exhibitor: "regal",
        studioShare: 45,
        guaranteedFilms: 1,
        domestic: true,
        international: true,
        format_novux_vision: "on",
      }),
    /NovuxVision/,
  );

  s = sandbox();
  s = command(s, "distSandboxCreate", {
    kind: "exhibition",
    title: "Sandbox Immersion Pact",
    exhibitor: "regal",
    studioShare: 45,
    exhibitorShare: 55,
    guaranteedScreens: 3000,
    guaranteedFilms: 1,
    domestic: true,
    international: true,
    custom: true,
    formats: ["Standard 2D", "IMAX", "NovuxVision", "Novux Immersion"],
    guaranteedImaxScreens: 80,
    guaranteedNovuxVisionScreens: 24,
    guaranteedNovuxImmersionScreens: 6,
    premiumStudioShare: 55,
    formatExclusivity: "opening",
    formatExclusivityWeeks: 3,
  });
  const a = listAgreements(s).find((x) => x.title.includes("Sandbox Immersion"));
  assert.ok(a.terms.formatTerms.formats.includes("IMAX"));
  assert.ok(a.terms.formatTerms.formats.includes("NovuxVision"));
  assert.ok(a.terms.formatTerms.formats.includes("Novux Immersion"));
  assert.ok(a.terms.formatTerms.notes.some((n) => /NovuxVision/.test(n)));
});

test("sandbox builder stores multi-format IMAX, Dolby Cinema, and Novux VR clauses", () => {
  let s = sandbox();
  initNovux(s);
  s.novux.techs.novux_vr.unlocked = true;
  s = command(s, "distSandboxCreate", {
    kind: "exhibition",
    title: "Premium Chain Weekend",
    exhibitor: "cinemark",
    studioShare: 44,
    exhibitorShare: 56,
    guaranteedScreens: 2800,
    guaranteedFilms: 1,
    domestic: true,
    international: false,
    custom: true,
    format_imax: "on",
    format_dolby: "on",
    format_novux_vr: "on",
    guaranteedImaxScreens: 90,
    guaranteedDolbyScreens: 40,
    guaranteedNovuxVrScreens: 12,
    premiumStudioShare: 50,
  });
  const a = listAgreements(s)[0];
  assert.equal(a.custom, true);
  assert.deepEqual(
    a.terms.formatTerms.formats.filter((fmt) => fmt !== "Standard 2D").sort(),
    ["Dolby Cinema", "IMAX", "Novux VR"].sort(),
  );
});

test("a film can book IMAX without Novux R&D and settlement uses lift once", () => {
  let s = sandbox({ cash: 250000 });
  s.rules = { ...(s.rules || {}), freeAds: true, theaters: true };
  initNovux(s);
  assert.equal(s.novux.techs.novux_vision.unlocked, false);
  s = command(s, "distNegotiate", {
    kind: "exhibition",
    exhibitor: "amc",
    studioShare: 45,
    exhibitorShare: 55,
    guaranteedScreens: 4000,
    bookingNoticeWeeks: 2,
    guaranteedFilms: 1,
    domestic: true,
    international: true,
    format_imax: "on",
    format_3d: "on",
    guaranteedImaxScreens: 100,
    premiumStudioShare: 54,
    formatExclusivity: "opening",
    formatExclusivityWeeks: 2,
  });
  const a = listAgreements(s)[0];
  const f = marketingFilm(s, { title: "Wide IMAX Weekend" });
  attachFilmToAgreement(s, a.id, f.id);
  const q = forecast(s, f, {
    ads: 500,
    wait: 4,
    strategy: "Wide",
    format_imax: "1",
    format_3d: "1",
  });
  assert.ok(q.releaseFormats.includes("IMAX"));
  assert.ok(q.releaseFormats.includes("3D"));
  assert.ok(!q.releaseFormats.includes("NovuxVision"));
  const multi = calculateMultiFormatLift(s, "Wide", q.releaseFormats, f.genre);
  assert.equal(q.multiFormatMultiplier, multi.multiplier);
  s = command(s, "market", {
    id: f.id,
    strategy: "Wide",
    wait: 4,
    ads: 500,
    format_imax: "1",
    format_3d: "1",
  });
  const booked = s.films.find((x) => x.id === f.id);
  assert.deepEqual(booked.releaseFormats, q.releaseFormats);
  const booking = getBookingForFilm(s, f.id);
  assert.ok(booking.formats.includes("IMAX"));
  assert.match(booking.formatSummary, /IMAX/);
  const reach = theatricalReachModifier(s, booked);
  const plainReach = theatricalReachModifier(s, { ...booked, releaseFormats: [] });
  assert.ok(reach > plainReach, "premium format screens should lift theatrical reach");

  s = command(s, "advance", { weeks: 8 });
  const released = s.films.find((x) => x.id === f.id);
  assert.ok(released.weekly?.length);
  const week = released.weekly[0];
  const economics = theatricalFormatEconomics(s, released, week.total, 0.45);
  const naiveDouble = Math.round(week.total * multi.multiplier * 0.45);
  assert.ok(economics.studioReceipts < naiveDouble, "settlement must not apply format lift a second time");
  assert.ok(economics.license > 0, "IMAX/3D should carry a third-party license share");
  const rental = s.ledger.find((r) => r[3] === released.id && r[1] === "Theatrical rentals");
  if (rental) assert.equal(rental[2], economics.studioReceipts);
  const settlement = s.distribution.settlements.find((x) => x.filmId === released.id);
  assert.ok(settlement);
  assert.ok(settlement.formats.includes("IMAX"));
  assert.equal(settlement.formatMultiplier, multi.multiplier);
});

test("NovuxVision settlement keeps proprietary margin above a matching IMAX license cut", () => {
  const s = career();
  initNovux(s);
  s.novux.techs.novux_vision.unlocked = true;
  const film = marketingFilm(s, { title: "Proprietary PLF", strategy: "Wide", releaseFormats: ["NovuxVision"] });
  const imaxFilm = marketingFilm(s, { title: "Licensed PLF", strategy: "Wide", releaseFormats: ["IMAX"] });
  const grossWeek = 10000;
  const novux = theatricalFormatEconomics(s, film, grossWeek, 0.45);
  const imax = theatricalFormatEconomics(s, imaxFilm, grossWeek, 0.45);
  assert.equal(novux.license, 0);
  assert.ok(imax.license > 0);
  assert.ok(novux.studioReceipts > imax.studioReceipts);
});

test("existing agreements without format clauses keep 45% economics and ignore missing terms", () => {
  let s = career();
  s = command(s, "distNegotiate", {
    kind: "exhibition",
    exhibitor: "regal",
    studioShare: 45,
    exhibitorShare: 55,
    guaranteedScreens: 3500,
    guaranteedFilms: 1,
    domestic: true,
    international: true,
  });
  const a = listAgreements(s)[0];
  assert.equal(a.terms.formatTerms ?? null, null);
  const f = marketingFilm(s, { title: "Legacy Wide" });
  attachFilmToAgreement(s, a.id, f.id);
  assert.equal(theatricalStudioShare(s, f), 0.45);
  const economics = theatricalFormatEconomics(s, f, 1000, 0.45);
  assert.equal(economics.studioReceipts, 450);
  assert.equal(economics.license, 0);

  const receipts = settleTheatricalWeek(
    s,
    f,
    1000,
    payLedger,
    (st, film, channel, amount) => payLedger(st, film, channel, amount),
  );
  assert.equal(receipts, 450);

  delete s.distribution.agreements[0].terms.formatTerms;
  const migrated = migrate(s);
  const again = getAgreement(migrated, a.id);
  assert.equal(again.terms.formatTerms ?? null, null);
  assert.equal(theatricalStudioShare(migrated, migrated.films.find((x) => x.id === f.id)), 0.45);
  assert.equal(gross(migrated.films.find((x) => x.id === f.id) || { weekly: [] }), 0);
});

test("parseAgreementSpec leaves format terms empty unless premium clauses are set", () => {
  const s = career();
  const spec = parseAgreementSpec(s, {
    kind: "exhibition",
    exhibitor: "amc",
    studioShare: 45,
    exhibitorShare: 55,
    guaranteedFilms: 1,
    domestic: true,
    international: true,
  });
  assert.equal(spec.terms.formatTerms, null);
});
