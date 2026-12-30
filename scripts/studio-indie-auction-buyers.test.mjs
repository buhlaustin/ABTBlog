import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate, festivals } from "../work/studio-empire/calendar.js";
import { initCareer } from "../work/studio-empire/career.js";
import {
  EXCLUDED_FESTIVAL_BUYERS,
  CORE_INDIE_BUYERS,
  GENRE_INDIE_BUYERS,
  COMMERCIAL_INDIE_BUYERS,
  SPECIALTY_ACQUISITION_BUYERS,
  buildIndieAuctionBids,
  interestedAuctionStudios,
  highRatedPriceFactor,
  isEligibleFestivalBuyer,
  isExcludedFestivalBuyer,
  openIndieAuction,
  pickRivalFestivalBuyer,
  resolveBuyer,
} from "../work/studio-empire/indie-auction.js";

function indieStudio(opts = {}, seed = 2026) {
  const s = migrate(
    create(
      {
        studio: "Harbor Indie",
        producer: "Rae Cole",
        year: 2026,
        cash: 250000,
        level: 1,
        startPreset: "indie",
        ...opts,
      },
      seed,
    ),
  );
  s.cash = Math.max(s.cash, 250000);
  s.rules = { ...(s.rules || {}), festivals: true };
  initCareer(s);
  return s;
}

function film(extra = {}) {
  return {
    id: extra.id ?? 7,
    title: extra.title || "Night Harbor",
    genre: extra.genre || "Drama",
    quality: extra.quality ?? 70,
    festivalReview: extra.review ?? extra.quality ?? 70,
    honors: extra.honors ?? 0,
    buzz: extra.buzz ?? 12,
    premiere: extra.premiere || "Sundance Film Festival",
    budget: extra.budget ?? 1800,
    ...extra,
  };
}

function bidsFor(s, extra, details) {
  const f = film(extra);
  return buildIndieAuctionBids(s, f, details);
}

function labels(bids) {
  return bids.map((b) => b.studio);
}

test("franchise and animation studios never bid on festival or indie films", () => {
  const s = indieStudio();
  const samples = [
    { quality: 100, review: 100, honors: 1, award: true, prestige: 98, genre: "Drama" },
    { quality: 100, review: 100, honors: 1, award: true, prestige: 75, genre: "Horror" },
    { quality: 70, review: 70, honors: 0, award: false, prestige: 75, genre: "Animation" },
    { quality: 88, review: 86, honors: 0, award: false, prestige: 91, genre: "Sci-Fi" },
  ];
  for (const sample of samples) {
    const bids = bidsFor(s, sample, sample);
    assert.ok(bids.length >= 2, sample.genre + " still draws a real auction");
    for (const bid of bids) {
      assert.equal(EXCLUDED_FESTIVAL_BUYERS.includes(bid.studio), false, bid.studio + " should not bid");
    }
  }
  for (const label of EXCLUDED_FESTIVAL_BUYERS) {
    const company = s.companies.find((c) => c.label === label);
    assert.equal(
      isEligibleFestivalBuyer(company, film({ genre: "Horror", quality: 100, honors: 1 }), 100, true, 98),
      false,
    );
  }
});

test("A24, Neon, Searchlight, and Focus do most ordinary buying; majors wait for hot films", () => {
  const s = indieStudio();
  const ordinary = bidsFor(s, { quality: 70, review: 70 }, { review: 70, award: false, prestige: 75 });
  assert.equal(ordinary.length, 3);
  assert.ok(ordinary.every((b) => CORE_INDIE_BUYERS.includes(b.studio)));
  assert.ok(ordinary.every((b) => !COMMERCIAL_INDIE_BUYERS.includes(b.studio)));

  const hot = bidsFor(
    s,
    { quality: 100, review: 100, honors: 1, premiere: "Cannes Film Festival" },
    { review: 100, award: true, prestige: 98 },
  );
  assert.ok(hot.length >= 6 && hot.length <= 8);
  assert.ok(CORE_INDIE_BUYERS.every((name) => hot.some((b) => b.studio === name)));
  assert.ok(hot.some((b) => COMMERCIAL_INDIE_BUYERS.includes(b.studio)));
});

test("Blumhouse and New Line bid only on horror and thrillers", () => {
  const s = indieStudio();
  for (const genre of ["Drama", "Comedy", "Romance", "Documentary"]) {
    const bids = bidsFor(
      s,
      { genre, quality: 100, review: 100, honors: 1 },
      { review: 100, award: true, prestige: 98 },
    );
    assert.ok(bids.every((b) => !GENRE_INDIE_BUYERS.includes(b.studio)), genre + " should not draw Blumhouse or New Line");
  }
  let horrorHits = 0;
  for (let id = 1; id <= 20; id++) {
    const bids = bidsFor(
      s,
      { id, title: "Haunt " + id, genre: "Horror", quality: 78, review: 76 },
      { review: 76, award: false, prestige: 75 },
    );
    if (bids.some((b) => GENRE_INDIE_BUYERS.includes(b.studio))) horrorHits++;
    assert.ok(bids.every((b) => !EXCLUDED_FESTIVAL_BUYERS.includes(b.studio)));
  }
  assert.ok(horrorHits >= 10, "horror titles should regularly draw Blumhouse or New Line");
});

test("bidder counts scale with quality, prizes, and festival prestige", () => {
  const s = indieStudio();
  const modest = interestedAuctionStudios(s, film({ id: 4, quality: 55, festivalReview: 52, buzz: 6 }), 52, false, 55);
  assert.equal(modest.length, 2);
  const mid = interestedAuctionStudios(s, film({ id: 11, quality: 76, festivalReview: 74 }), 74, false, 58);
  assert.equal(mid.length, 3);
  const strong = interestedAuctionStudios(s, film({ quality: 85, festivalReview: 85 }), 85, false, 75);
  assert.equal(strong.length, 4);
  const prize = interestedAuctionStudios(
    s,
    film({ quality: 100, festivalReview: 100, honors: 1, premiere: "Venice International Film Festival" }),
    100,
    true,
    91,
  );
  assert.ok(prize.length >= 6 && prize.length <= 8);
  const topRated = interestedAuctionStudios(s, film({ quality: 90, festivalReview: 90 }), 90, false, 75);
  assert.ok(topRated.length >= 6 && topRated.length <= 8);
});

test("bidder mix is deterministic per film and varies across films", () => {
  const s = indieStudio();
  const mixes = new Set();
  for (const id of [1, 2, 3, 7, 11, 42, 99]) {
    const f = film({
      id,
      title: "Prize Film " + id,
      quality: 100,
      festivalReview: 100,
      honors: 1,
      premiere: "Venice International Film Festival",
    });
    const a = labels(buildIndieAuctionBids(s, f, { review: 100, award: true, prestige: 91 }));
    const b = labels(buildIndieAuctionBids(s, f, { review: 100, award: true, prestige: 91 }));
    assert.deepEqual(a, b);
    mixes.add(a.join("|"));
  }
  assert.ok(mixes.size >= 3, "different films should not all draw the same slate");
});

test("acquired core buyers do not leave a top film with Marvel or Lucasfilm", () => {
  const s = indieStudio();
  for (const company of s.companies) {
    if (!["Marvel Studios", "Lucasfilm"].includes(company.label)) company.acquired = true;
  }
  const bids = bidsFor(
    s,
    { quality: 100, review: 100, honors: 1, genre: "Horror" },
    { review: 100, award: true, prestige: 98 },
  );
  assert.ok(bids.length >= 4, "specialty buyers fill a depleted pool");
  assert.ok(bids.every((b) => !EXCLUDED_FESTIVAL_BUYERS.includes(b.studio)));
  assert.ok(bids.every((b) => SPECIALTY_ACQUISITION_BUYERS.some((row) => row.label === b.studio)));
  assert.equal(s.companies.length, 20);
  assert.ok(bids.every((b) => b.company < 0));
});

test("high-rated films get a modest price lift and ordinary films stay put", () => {
  const s = indieStudio();
  assert.equal(highRatedPriceFactor({ quality: 70 }, 70), 1);
  assert.ok(highRatedPriceFactor({ quality: 85 }, 85) > 1.08 && highRatedPriceFactor({ quality: 85 }, 85) < 1.10);
  assert.equal(highRatedPriceFactor({ quality: 100 }, 100), 1.18);

  const ordinary = bidsFor(s, { id: 7, quality: 70, review: 70 }, { review: 70, award: false, prestige: 75 });
  const searchlight70 = ordinary.find((b) => b.studio === "Searchlight Pictures");
  assert.ok(searchlight70);
  assert.equal(searchlight70.upfront, 10487);

  const mid = bidsFor(s, { id: 7, quality: 85, review: 85 }, { review: 85, award: false, prestige: 75 });
  const searchlight85 = mid.find((b) => b.studio === "Searchlight Pictures");
  assert.ok(searchlight85);
  assert.ok(searchlight85.upfront > 11866, "85-rated ceiling should rise above the old Searchlight offer");
  assert.ok(searchlight85.upfront < 11866 * 1.12);

  const top = bidsFor(
    s,
    { id: 7, quality: 100, review: 100, honors: 1, premiere: "Cannes Film Festival" },
    { review: 100, award: true, prestige: 98 },
  );
  const searchlight100 = top.find((b) => b.studio === "Searchlight Pictures");
  const neon100 = top.find((b) => b.studio === "Neon");
  assert.ok(searchlight100);
  assert.equal(searchlight100.upfront, 16992);
  assert.ok(neon100.upfront > 7200, "Neon capital cap must not cancel the high-rated increase");
  assert.equal(neon100.upfront, 8496);
});

test("a first 100/100 Sundance film draws 6-8 bidders without adding studios", () => {
  let s = indieStudio({}, 2026);
  assert.equal(s.companies.length, 20);
  assert.equal(s.companies.some((c) => c.acquired), false);
  const film = {
    id: ++s.seq,
    title: "First Light",
    genre: "Horror",
    stage: "Marketing",
    budget: 1800,
    quality: 100,
    script: 90,
    series: false,
    founderRoles: ["Producer", "Director", "Writer"],
    writer: "PLAYER",
    cast: ["PLAYER"],
    reviews: [],
    history: [],
    contracts: [],
    weekly: [],
    cost: 1800,
    revenue: 0,
    buzz: 20,
    override: { prize: true, selection: "Accept" },
  };
  s.films.push(film);
  assert.equal(s.films.filter((f) => f.company == null).length, 1);

  const direct = buildIndieAuctionBids(
    s,
    { ...film, premiere: "Sundance Film Festival", festivalReview: 100, honors: 1 },
    { review: 100, award: true, prestige: 75 },
  );
  assert.ok(direct.length >= 6 && direct.length <= 8, "first 100/100 Sundance film should draw 6-8 bidders, got " + direct.length);
  assert.ok(direct.every((b) => !EXCLUDED_FESTIVAL_BUYERS.includes(b.studio)));
  assert.equal(s.companies.length, 20, "a normal first-film auction should not add specialty buyers");

  const fest = festivals.findIndex((row) => row[0] === "Sundance Film Festival");
  s = command(s, "submit", { id: film.id, fest });
  const target = s.week + ((3 - (s.week % 52) + 52) % 52 || 52);
  s = command(s, "advance", { weeks: Math.max(1, target - s.week) });
  const premiered = s.films.find((f) => f.id === film.id);
  assert.equal(premiered.premiere, "Sundance Film Festival");
  assert.ok(premiered.honors >= 1);
  assert.ok(premiered.indieAuction?.bids?.length >= 6 && premiered.indieAuction.bids.length <= 8);
  assert.ok(premiered.indieAuction.bids.every((b) => !EXCLUDED_FESTIVAL_BUYERS.includes(b.studio)));
  assert.equal(s.companies.length, 20);
  assert.equal(s.companies.some((c) => c.acquired), false);
});

test("sandbox rival counts of 2, 5, and 8 still draw a full elite slate without changing rival count", () => {
  for (const rivals of [2, 5, 8]) {
    const s = migrate(
      create(
        { studio: "Sandbox House", producer: "Rae Cole", year: 2026, cash: 150000, level: 1, mode: "Sandbox", rivals },
        11,
      ),
    );
    assert.equal(s.companies.length, rivals);
    const bids = bidsFor(
      s,
      { quality: 100, review: 100, honors: 1, genre: "Drama" },
      { review: 100, award: true, prestige: 75 },
    );
    const minimum = rivals === 8 ? 6 : 6;
    assert.ok(bids.length >= minimum && bids.length <= 8, "sandbox " + rivals + " drew " + bids.length);
    assert.ok(bids.every((b) => !EXCLUDED_FESTIVAL_BUYERS.includes(b.studio)));
    assert.equal(s.companies.length, rivals, "fallback buyers must not change the rival count");
    if (rivals <= 5) {
      assert.ok(bids.some((b) => SPECIALTY_ACQUISITION_BUYERS.some((row) => row.label === b.studio)));
    }
    const pick = pickRivalFestivalBuyer(
      s,
      { id: 1000001, title: "Market Drama", genre: "Drama", quality: 72, review: 74, honors: 0, label: "Sundance Film Festival" },
      75,
    );
    assert.ok(pick?.company?.label, "sandbox " + rivals + " should still have a rival festival buyer");
    assert.equal(isExcludedFestivalBuyer(pick.company.label), false);
    assert.equal(s.companies.length, rivals);
  }
});

test("ordinary 82-89 dramas keep core buyers in front while the slate can vary", () => {
  const s = indieStudio();
  let allCore = 0;
  let withGuest = 0;
  for (let id = 1; id <= 30; id++) {
    const bids = bidsFor(
      s,
      { id, title: "Mid " + id, quality: 85, review: 85, genre: "Drama" },
      { review: 85, award: false, prestige: 75 },
    );
    const core = bids.filter((b) => CORE_INDIE_BUYERS.includes(b.studio)).length;
    assert.ok(core >= 2, "core buyers should still dominate");
    if (core === bids.length) allCore++;
    if (bids.some((b) => b.studio === "Lionsgate" || COMMERCIAL_INDIE_BUYERS.includes(b.studio))) withGuest++;
  }
  assert.ok(allCore >= 8, "some ordinary strong dramas still draw only core buyers");
  assert.ok(withGuest >= 4, "Lionsgate or another commercial buyer should sometimes join");
});

test("renamed Disney, Marvel, Pixar, DreamWorks, and Sony Animation labels stay excluded", () => {
  const s = indieStudio();
  s.companies[0].label = "Disney";
  s.companies[1].label = "Marvel";
  s.companies[2].label = "Pixar";
  s.companies[8].label = "DreamWorks";
  s.companies[13].label = "Sony Animation";
  const bids = bidsFor(
    s,
    { quality: 100, review: 100, honors: 1, genre: "Drama" },
    { review: 100, award: true, prestige: 98 },
  );
  for (const label of ["Disney", "Marvel", "Pixar", "DreamWorks", "Sony Animation"]) {
    assert.equal(bids.some((b) => b.studio === label), false, label + " should stay excluded");
  }
});

test("an open pre-update elite auction is rebuilt once and then left alone", () => {
  let s = indieStudio({}, 44);
  s.indieAuctionVersion = 2;
  const film = {
    id: ++s.seq,
    title: "Open Elite",
    genre: "Drama",
    stage: "Marketing",
    budget: 1800,
    quality: 100,
    festivalReview: 100,
    honors: 1,
    premiere: "Sundance Film Festival",
    indieEntry: true,
    indieFilmmaker: true,
    indieAuction: {
      open: true,
      status: "open",
      festival: "Sundance Film Festival",
      review: 100,
      award: true,
      openedWeek: s.week,
      closesWeek: s.week + 4,
      rulesVersion: 2,
      bids: [
        { company: 5, studio: "Searchlight Pictures", upfront: 9000, royaltyUpfront: 5000, royaltyPct: 10, interest: 90 },
        { company: 16, studio: "A24", upfront: 9100, royaltyUpfront: 5100, royaltyPct: 10, interest: 88 },
        { company: 9, studio: "Focus Features", upfront: 9200, royaltyUpfront: 5200, royaltyPct: 10, interest: 87 },
        { company: 19, studio: "Neon", upfront: 7000, royaltyUpfront: 4000, royaltyPct: 10, interest: 86 },
      ],
    },
  };
  s.films.push(film);
  const repaired = migrate(JSON.parse(JSON.stringify(s)));
  const open = repaired.films.find((f) => f.title === "Open Elite");
  assert.ok(open.indieAuction.bids.length >= 6 && open.indieAuction.bids.length <= 8);
  assert.equal(open.indieAuction.rulesVersion, 3);
  const snapshot = open.indieAuction.bids.map((b) => b.studio + ":" + b.upfront);
  const again = migrate(JSON.parse(JSON.stringify(repaired)));
  const kept = again.films.find((f) => f.title === "Open Elite");
  assert.deepEqual(kept.indieAuction.bids.map((b) => b.studio + ":" + b.upfront), snapshot);
});

test("unknown genres still produce eligible specialty bids", () => {
  const s = indieStudio();
  const bids = bidsFor(
    s,
    { genre: "Romance", quality: 88, review: 86 },
    { review: 86, award: false, prestige: 75 },
  );
  assert.ok(bids.length >= 3);
  assert.ok(bids.every((b) => !EXCLUDED_FESTIVAL_BUYERS.includes(b.studio)));
  const mystery = bidsFor(
    s,
    { genre: "Neo-Noir", quality: 72, review: 70 },
    { review: 70, award: false, prestige: 75 },
  );
  assert.ok(mystery.length >= 2);
});

test("open auctions drop excluded bidders without rewriting completed sales", () => {
  let s = indieStudio({}, 91);
  const live = {
    id: ++s.seq,
    title: "Open Prize",
    genre: "Drama",
    stage: "Marketing",
    budget: 1800,
    quality: 100,
    festivalReview: 100,
    honors: 1,
    premiere: "Sundance Film Festival",
    indieEntry: true,
    indieFilmmaker: true,
    indieAuction: {
      open: true,
      status: "open",
      festival: "Sundance Film Festival",
      review: 100,
      award: true,
      openedWeek: s.week,
      closesWeek: s.week + 4,
      bids: [
        { company: 1, studio: "Marvel Studios", upfront: 9000, royaltyUpfront: 5000, royaltyPct: 10, interest: 90 },
        { company: 3, studio: "Lucasfilm", upfront: 9100, royaltyUpfront: 5100, royaltyPct: 10, interest: 88 },
      ],
    },
  };
  const sold = {
    id: ++s.seq,
    title: "Already Sold",
    genre: "Horror",
    stage: "Sold",
    quality: 100,
    indieSale: {
      buyer: "Marvel Studios",
      company: 1,
      deal: "upfront",
      rights: "Full film rights",
      upfront: 8000,
      royaltyPct: 0,
      studioShare: 7200,
      presidentShare: 800,
      week: 3,
      festival: "Sundance Film Festival",
    },
    soldViaIndieAuction: true,
    indieAuction: {
      open: false,
      status: "sold",
      bids: [{ company: 1, studio: "Marvel Studios", upfront: 8000, royaltyUpfront: 4800, royaltyPct: 10 }],
    },
  };
  s.films.push(live, sold);
  const repaired = migrate(JSON.parse(JSON.stringify(s)));
  const open = repaired.films.find((f) => f.title === "Open Prize");
  const kept = repaired.films.find((f) => f.title === "Already Sold");
  assert.equal(open.indieAuction.open, true);
  assert.ok(open.indieAuction.bids.length >= 2);
  assert.ok(open.indieAuction.bids.every((b) => !EXCLUDED_FESTIVAL_BUYERS.includes(b.studio)));
  assert.equal(kept.indieSale.buyer, "Marvel Studios");
  assert.equal(kept.indieSale.upfront, 8000);
  assert.equal(kept.indieAuction.bids[0].studio, "Marvel Studios");
});

test("rival festival purchases follow the same buyer rules", () => {
  let s = indieStudio({}, 88);
  const target = s.week + ((3 - (s.week % 52) + 52) % 52 || 52);
  s = command(s, "advance", { weeks: Math.max(1, target - s.week) });
  const sold = (s.markets || []).filter((m) => m.sold && m.sold !== s.studio);
  assert.ok(sold.length >= 1);
  for (const listing of sold) {
    assert.equal(EXCLUDED_FESTIVAL_BUYERS.includes(listing.sold), false, listing.sold + " bought " + listing.title);
    const company = resolveBuyer(s, listing.soldCompany) || s.companies.find((c) => c.label === listing.sold);
    assert.ok(company, listing.sold + " should be a real buyer");
    const booked = (s.competition || []).find((f) => f.title === listing.title && f.company != null);
    if (booked) {
      assert.equal(resolveBuyer(s, booked.company)?.label, listing.sold);
      assert.notEqual(booked.company, 0);
    }
  }
});

test("a specialty acquisition buyer can complete sale, release, and royalty flows", () => {
  let s = indieStudio({}, 77);
  for (const company of s.companies) company.acquired = true;
  const created = {
    id: ++s.seq,
    title: "Paper Boats",
    genre: "Drama",
    stage: "Marketing",
    budget: 1800,
    quality: 90,
    script: 80,
    series: false,
    founderRoles: ["Producer"],
    writer: "PLAYER",
    cast: ["PLAYER"],
    reviews: [],
    history: [],
    contracts: [],
    weekly: [],
    cost: 1800,
    revenue: 0,
    buzz: 20,
    indieEntry: true,
    indieFilmmaker: true,
    premiere: "Sundance Film Festival",
    festivalReview: 90,
    honors: 1,
  };
  s.films.push(created);
  openIndieAuction(s, created, { review: 90, award: true, prestige: 75 });
  const open = s.films.find((f) => f.id === created.id);
  assert.ok(open.indieAuction?.bids?.length >= 2);
  const bid = open.indieAuction.bids[0];
  assert.ok(SPECIALTY_ACQUISITION_BUYERS.some((row) => row.label === bid.studio));
  s = command(s, "indieAuctionAccept", { id: created.id, company: bid.company, deal: "royalty" });
  const sold = s.films.find((f) => f.id === created.id);
  assert.equal(sold.indieSale.buyer, bid.studio);
  const buyerFilm = s.competition.find((x) => x.indieAuctionFilmId === created.id);
  assert.ok(buyerFilm);
  assert.equal(resolveBuyer(s, buyerFilm.company)?.label, bid.studio);
  assert.equal(s.companies.length, 20);

  let guard = 0;
  while (guard < 40) {
    const live = s.competition.find((x) => x.indieAuctionFilmId === created.id);
    const current = s.films.find((f) => f.id === created.id);
    if (live?.weekly?.length && (current.indieSale.royaltyPaid || 0) > 0) break;
    s = command(s, "advance", { weeks: 1 });
    guard++;
  }
  const after = s.films.find((f) => f.id === created.id);
  assert.ok((after.indieSale.royaltyPaid || 0) > 0);
});
