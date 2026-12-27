import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  CINEMA_CHAINS,
  DISTRIBUTORS,
  listAgreements,
  parseAgreementSpec,
  createAgreement,
  negotiateOffers,
  selfDistributionReach,
  theatricalStudioShare,
  theatricalReachModifier,
  selfFilmBooking,
  assignFilmDistribution,
  detachFilmFromAgreement,
  attachedAgreement,
  migrateDistribution,
  distributorMarketTerms,
  exhibitorMarketTerms,
} from "../work/studio-empire/distribution.js";
import { distributionPanel, filmDistributionAssignmentHtml, sandboxDistributionBuilder, setDistributionTab, setSelectedAgreement } from "../work/studio-empire/distribution-ui.js";

function career(opts = {}, seed = 2016) {
  return create(
    { studio: "Quartz", producer: "Rae", year: 2016, cash: 80000, level: 1, ...opts },
    seed,
  );
}

function sandbox(opts = {}, seed = 722) {
  return create(
    {
      studio: "Maryville Pictures",
      producer: "Austin",
      year: 2016,
      cash: 50000,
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
    title: extra.title || "Developmental Feature",
    genre: "Drama",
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

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (h, rows) =>
    "<table><thead><tr>" +
    h.split("|").map((c) => "<th>" + c + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
    "</tbody></table>",
  btn: (label, action, id = "") => "<button data-action=\"" + action + "\" data-id=\"" + id + "\">" + label + "</button>",
  form: (a, b, l) => "<form data-action=\"" + a + "\">" + b + l + "</form>",
  field: (l, k) => "<label>" + l + "<input name=\"" + k + "\"></label>",
  select: (l, k, opts) =>
    "<label>" +
    l +
    "<select name=\"" +
    k +
    "\">" +
    opts
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return "<option value=\"" + id + "\">" + t + "</option>";
      })
      .join("") +
    "</select></label>",
  esc: (x) => String(x ?? ""),
  money: (n) => String(n),
};

test("self deal type ignores stray distributor and co-distribution partners", () => {
  const s = sandbox();
  const spec = parseAgreementSpec(s, {
    kind: "self",
    exhibitor: "regal",
    distributor: "lucasfilm",
    partner: "walt-disney-pictures",
    studioShare: 45,
    distributionFee: 12,
  });
  assert.equal(spec.kind, "self");
  assert.equal(spec.counterparty.id, "self");
  assert.equal(spec.counterparty.name, "Self-distribution");
  assert.equal(spec.terms.distributionFee, 0);
  const a = createAgreement(s, spec, () => {}, { sign: true });
  assert.equal(a.counterparty.id, "self");
  assert.equal(a.terms.distributionFee, 0);
  assert.equal(a.terms.exhibitorShare, 0.55);
});

test("multi-chain exhibition deals store combined partners, screens, and territories", () => {
  let s = sandbox();
  s = command(s, "distSandboxCreate", {
    kind: "exhibition",
    title: "Regal and AMC multi-chain deal",
    chain_regal: "1",
    chain_amc: "on",
    studioShare: 44,
    exhibitorShare: 56,
    guaranteedFilms: 1,
    domestic: true,
    international: true,
    custom: true,
  });
  const a = listAgreements(s).find((x) => x.title.includes("multi-chain"));
  assert.ok(a);
  assert.equal(a.counterparty.name, "Regal Cinemas + AMC Theatres");
  assert.deepEqual(
    (a.counterparties || a.counterparty.chains).map((c) => c.id).sort(),
    ["amc", "regal"],
  );
  assert.equal(a.counterparty.screens, 15000);
  const f = marketingFilm(s, { title: "Wide Combo" });
  s = command(s, "distAssign", { filmId: f.id, agreementId: a.id });
  assert.equal(attachedAgreement(s, s.films.find((x) => x.id === f.id)).id, a.id);
});

test("available partners table and custom builder hide raw slug IDs and self-distribution contracts", () => {
  const s = sandbox();
  setDistributionTab("overview");
  const overview = distributionPanel(s, helpers);
  assert.match(overview, /Overview & Agreements/);
  assert.match(overview, /Available Partners/);
  assert.match(overview, /Negotiate Agreement/);
  assert.match(overview, /Custom Agreement/);
  assert.match(overview, /Distribution Credit/);
  assert.match(overview, /Self-Distribution/);
  assert.match(overview, /Default Self-Distribution Reach/);
  assert.doesNotMatch(overview, /Film distribution assignments/);
  assert.doesNotMatch(overview, /<h3>Release bookings<\/h3>/);
  assert.doesNotMatch(overview, /<h3>Distribution credit<\/h3>/);
  setDistributionTab("partners");
  const html = distributionPanel(s, helpers);
  const builder = sandboxDistributionBuilder(s, helpers);
  setDistributionTab("negotiate");
  const negotiate = distributionPanel(s, helpers);
  assert.match(html, /Available partners this year/);
  assert.match(html, /Network capacity/);
  assert.match(html, /Guaranteed screens/);
  assert.match(html, /Domestic reach/);
  assert.match(html, /International reach/);
  assert.match(html, /Exhibitor share/);
  assert.match(html, /Distributor fee/);
  assert.match(html, /Studio receipts/);
  assert.match(html, /partner-offer/);
  assert.doesNotMatch(html, /<th>Partner<\/th>/);
  assert.doesNotMatch(html, />walt-disney-pictures</);
  assert.doesNotMatch(html, />regal</);
  assert.doesNotMatch(html, />amc</);
  assert.doesNotMatch(html, /<td>Self-distribution<\/td>/);
  assert.doesNotMatch(html, /Self-distribution<\/option>/);
  assert.match(html, /Walt Disney Pictures distribution agreement/);
  assert.match(negotiate, /Direct Exhibition \(Cinema Chain \/ Multi-Chain\)/);
  assert.match(negotiate, /Third-Party Studio Distribution/);
  assert.match(negotiate, /Co-Distribution/);
  assert.match(negotiate, /N\/A/);
  assert.match(builder, /Custom distribution agreement/);
  assert.doesNotMatch(builder, /Self-Distribution/);
  assert.doesNotMatch(html, /streaming-license/);
  assert.doesNotMatch(builder, /streaming-license/);
  assert.doesNotMatch(negotiate, />first-release</);
  assert.doesNotMatch(builder, />first-release</);
  assert.doesNotMatch(negotiate, />per-release</);
  assert.match(negotiate, /First release only/);
  assert.match(negotiate, /Studio pays/);
  assert.match(negotiate, /Chain-Exclusive Opening Window/);
  assert.match(negotiate, /Deal & Counterparty/);
  assert.match(negotiate, /Dates, Territories & Commitments/);
  assert.match(negotiate, /Revenue Split, Fees & Financing/);
  assert.match(negotiate, /Premium Format Clauses \(Optional\)/);
  assert.match(builder, /Deal & Counterparty/);
  assert.match(builder, /Dates, Territories & Commitments/);
  assert.match(builder, /Revenue Split, Fees & Financing/);
  assert.match(builder, /Premium Format Clauses \(Optional\)/);
  assert.match(negotiate, /deal-rights-row/);
  assert.match(builder, /deal-rights-row/);
  assert.match(negotiate, /data-format-screens="IMAX" hidden/);
  assert.match(builder, /data-format-screens="IMAX" hidden/);
  const dealTypeBlock = negotiate.match(/Deal type<select name="kind">([\s\S]*?)<\/select>/);
  assert.ok(dealTypeBlock);
  const dealTypeLabels = [...dealTypeBlock[1].matchAll(/>([^<]+)</g)].map((m) => m[1]);
  assert.deepEqual(dealTypeLabels, [
    "Direct Exhibition (Cinema Chain / Multi-Chain)",
    "Third-Party Studio Distribution",
    "Co-Distribution",
  ]);
  assert.ok(!dealTypeLabels.some((label) => /streaming-license|^self$|third-party|co-distribution/.test(label)));
  assert.match(overview, /Default Self-Distribution Reach/);
  assert.match(overview, /domestic screen/);
  assert.match(overview, /worldwide screen/);
  setDistributionTab("overview");
  setSelectedAgreement(null);
});

test("partner market terms differentiate studio share and booking notice, including Regal at 12 weeks", () => {
  const s = career();
  const offers = negotiateOffers(s);
  const regal = offers.find((o) => o.title.startsWith("Regal Cinemas"));
  const amc = offers.find((o) => o.title.startsWith("AMC Theatres"));
  const disney = offers.find((o) => o.title.startsWith("Walt Disney Pictures"));
  const neon = offers.find((o) => o.title.startsWith("Neon"));
  assert.equal(regal.bookingNoticeWeeks, 12);
  assert.equal(amc.bookingNoticeWeeks, 10);
  assert.notEqual(regal.studioShare, amc.studioShare);
  assert.ok(disney.bookingNoticeWeeks >= 8 && disney.bookingNoticeWeeks <= 12);
  if (neon) assert.ok(neon.bookingNoticeWeeks >= 4 && neon.bookingNoticeWeeks <= 8);
  const shares = new Set(offers.map((o) => o.studioShare));
  const notices = new Set(offers.map((o) => o.bookingNoticeWeeks));
  assert.ok(shares.size > 3);
  assert.ok(notices.size > 3);
  assert.equal(CINEMA_CHAINS.find((c) => c.id === "regal").bookingNoticeWeeks, 12);
  const disneyTerms = distributorMarketTerms(DISTRIBUTORS.find((d) => d.id === "walt-disney-pictures"), s);
  assert.ok(disneyTerms.distributionFee >= 0.15 && disneyTerms.distributionFee <= 0.25);
  assert.ok(disneyTerms.studioShare > 0.36);
  assert.ok(disneyTerms.typicalDomesticScreens >= 3000 && disneyTerms.typicalDomesticScreens <= 4200);
  assert.ok(disneyTerms.typicalInternationalScreens > disneyTerms.typicalDomesticScreens);
  const amcTerms = exhibitorMarketTerms(CINEMA_CHAINS.find((c) => c.id === "amc"), s);
  assert.ok(amcTerms.studioShare >= 0.5 && amcTerms.studioShare <= 0.6);
  assert.ok(amcTerms.guaranteedScreens < amcTerms.networkCapacity);
  assert.equal(amcTerms.networkCapacity, 8000);
});

test("existing signed agreements keep recorded terms after market-term updates", () => {
  const s = career();
  const spec = parseAgreementSpec(s, {
    kind: "exhibition",
    exhibitor: "regal",
    studioShare: 41,
    exhibitorShare: 59,
    bookingNoticeWeeks: 9,
    guaranteedScreens: 1234,
    guaranteedFilms: 1,
    domestic: true,
    international: false,
  });
  const a = createAgreement(s, spec, () => {}, { sign: true });
  migrateDistribution(s);
  const loaded = listAgreements(s)[0];
  assert.equal(loaded.id, a.id);
  assert.equal(loaded.terms.studioShare, 0.41);
  assert.equal(loaded.terms.bookingNoticeWeeks, 9);
  assert.equal(loaded.terms.guaranteedScreens, 1234);
  const legacy = career();
  legacy.distribution = {
    version: 1,
    nextAgreementId: 2,
    agreements: [
      {
        id: 1,
        kind: "self",
        title: "Legacy self deal",
        status: "Active",
        counterparty: { type: "self", id: "self", name: "Self-distribution" },
        terms: { studioShare: 0.45, exhibitorShare: 0.55, distributionFee: 0, bookingNoticeWeeks: 1 },
        filmIds: [],
        slots: [],
      },
    ],
    bookings: [],
    settlements: [],
    facilities: [],
    rights: [],
  };
  const migrated = migrate(legacy);
  assert.equal(migrated.distribution.agreements[0].kind, "self");
  assert.equal(migrated.distribution.agreements[0].title, "Legacy self deal");
});

test("self-distribution reach scales domestic and worldwide screens and keeps exhibitor splits", () => {
  const indie = career();
  const indieReach = selfDistributionReach(indie);
  assert.ok(indieReach.domesticScreens >= 1 && indieReach.domesticScreens <= 50);
  assert.ok(indieReach.worldwideScreens >= indieReach.domesticScreens);
  assert.equal(indieReach.tier, "Unknown startup");
  assert.equal(indieReach.distributionFee, 0);
  assert.equal(indieReach.studioShare, 0.45);
  assert.equal(indieReach.exhibitorShare, 0.55);

  const major = sandbox({ cash: 2500000 });
  major.rep = 88;
  major.films = Array.from({ length: 30 }, (_, i) => ({
    id: i + 1,
    title: "Library " + i,
    stage: "Library",
    actualRelease: 10,
  }));
  major.opex = { departments: { distribution: { headcount: 120 } } };
  major.execSuite = { seats: { "Head of Distribution": { status: "Active" } } };
  major.corporate = {
    subsidiaries: [
      { kind: "Distribution Arm", active: true },
      { kind: "Distribution Arm", active: true },
      { kind: "Imprint", active: true },
    ],
  };
  const majorReach = selfDistributionReach(major);
  assert.ok(majorReach.domesticScreens >= 3000);
  assert.ok(majorReach.worldwideScreens >= 10000);
  assert.ok(majorReach.worldwideScreens > indieReach.worldwideScreens + 3000);

  const f = marketingFilm(indie, { title: "Self Release" });
  assignFilmDistribution(indie, f.id, "self");
  const booked = selfFilmBooking(indie, f);
  assert.ok(booked.domesticScreens <= indieReach.domesticScreens);
  assert.ok(booked.worldwideScreens <= indieReach.worldwideScreens);
  assert.equal(attachedAgreement(indie, f), null);
  assert.equal(theatricalStudioShare(indie, f), 0.45);
  assert.ok(theatricalReachModifier(indie, f) < 0.2);
  assert.ok(booked.worldwideScreens <= 90);
});

test("unreleased films can return to default self-distribution and guaranteed-slot detach leaves feedback", () => {
  let s = career();
  s = command(s, "distNegotiate", {
    kind: "exhibition",
    exhibitor: "regal",
    guaranteedFilms: 1,
    studioShare: 45,
    exhibitorShare: 55,
    domestic: true,
    international: true,
  });
  const a = listAgreements(s)[0];
  const f = marketingFilm(s, { title: "Slot Film" });
  s = command(s, "distAssign", { filmId: f.id, agreementId: a.id });
  setDistributionTab("overview");
  setSelectedAgreement(null);
  const overview = distributionPanel(s, helpers);
  assert.doesNotMatch(overview, /Film distribution assignments/);
  assert.doesNotMatch(overview, /Return to Self-Distribution/);
  const html = filmDistributionAssignmentHtml(s, s.films.find((x) => x.id === f.id), helpers);
  assert.match(html, /Default Self-Distribution/);
  assert.match(html, /Return to Self-Distribution/);
  const detached = detachFilmFromAgreement(s, f.id);
  assert.match(detached.warning, /guaranteed slot/);
  assert.equal(attachedAgreement(s, s.films.find((x) => x.id === f.id)), null);
});
