import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { eligibility, library, requirements, launchReady } from "../work/studio-empire/network.js";
import {
  marketplaceOffers,
  marketplaceTitles,
  listStreamingLicenses,
  licensedCatalog,
  fullCatalog,
  catalogMetrics,
  rivalRenewalDecision,
} from "../work/studio-empire/streaming-licenses.js";
import { computeAuthoritativeFinancials } from "../work/studio-empire/corporate.js";

const roundTrip = (s) => migrate(JSON.parse(JSON.stringify(s)));

function sandbox(extra = {}) {
  return create(
    {
      studio: "Signal Pictures",
      producer: "Austin Buhl",
      level: "1",
      cash: "1000000",
      seed: 42,
      year: extra.year ?? 2021,
      mode: "Sandbox",
      unlimited: true,
      rivals: 20,
      openStreaming: extra.openStreaming ?? false,
      ...extra,
    },
    extra.seed ?? 42,
  );
}

function advance(s, weeks) {
  for (let i = 0; i < weeks; i++) s = command(s, "advance", { weeks: 1 });
  return s;
}

function readyStudio(extra = {}) {
  let s = sandbox(extra);
  s.cash = Math.max(s.cash, 500000);
  s.rep = 70;
  return s;
}

const launch = {
  title: "Signal Play",
  price: 11,
  wait: 0,
  territories: 1,
  marketing: 80,
  content: 40,
  initial: "All",
};

test("streaming launch keeps capital and reputation gates and drops the owned-film count", () => {
  const career = create({ studio: "Lean", producer: "Kim", cash: 100000, year: 2021, level: 1, mode: "Career" }, 7);
  assert.equal(launchReady(career), false);
  assert.throws(() => command(career, "launch", launch), /launch requirements/);
  let s = readyStudio();
  assert.equal(eligibility(s).features, 0);
  assert.equal(s.films.length, 0);
  assert.ok(s.cash >= requirements.cash);
  assert.ok(s.rep >= requirements.rep);
  assert.equal(launchReady(s), true);
  s = command(s, "launch", launch);
  assert.equal(s.empire.service.name, "Signal Play");
  assert.equal(s.films.length, 0);
});

test("empty catalog attracts almost no subscribers, then licensing grows the service", () => {
  let s = readyStudio({ openStreaming: true });
  s = command(s, "launch", { ...launch, marketing: 20, content: 0 });
  s = advance(s, 8);
  const emptySubs = s.empire.service.subs;
  assert.ok(emptySubs < 8000, "empty catalog stays near zero, got " + emptySubs);
  s = advance(s, 20);
  const titles = marketplaceTitles(s).filter((t) => t.media === "film");
  assert.ok(titles.length >= 3, "rivals have licensable films");
  for (const t of titles.slice(0, 6)) {
    s = command(s, "signStreamLicense", {
      offerId: t.key,
      exclusive: "No",
      territory: "worldwide",
      weeks: 104,
      payment: "upfront",
    });
  }
  assert.ok(licensedCatalog(s).length >= 3);
  s = advance(s, 10);
  assert.ok(s.empire.service.subs > emptySubs + 500, "licensed catalog grows subscribers");
  assert.ok(catalogMetrics(s).count >= 3);
});

test("pre-launch licensing lets the service open with a catalog on day one", () => {
  let s = advance(readyStudio({ openStreaming: true }), 24);
  const offer = marketplaceTitles(s).find((t) => t.media === "film");
  assert.ok(offer);
  s = command(s, "signStreamLicense", {
    offerId: offer.key,
    exclusive: "Yes",
    territory: "domestic",
    weeks: 52,
    payment: "upfront",
  });
  assert.equal(s.empire.service, undefined);
  assert.equal(licensedCatalog(s).length, 1);
  s = command(s, "launch", launch);
  s = advance(s, 2);
  assert.ok(s.empire.service.library >= 1);
  assert.ok(fullCatalog(s).some((t) => t.badge === "Licensed" && t.title === offer.title));
});

test("licensing a rival franchise package does not grant IP, sequels, or player filmography", () => {
  let s = advance(readyStudio({ openStreaming: true }), 40);
  s = command(s, "launch", launch);
  const franchise = marketplaceOffers(s, { packageType: "franchise" })[0];
  assert.ok(franchise, "a rival franchise package is listed");
  const brandsBefore = s.brands.length;
  const filmsBefore = s.films.length;
  const franchisesBefore = Array.isArray(s.franchises) ? s.franchises.length : 0;
  const ipsBefore = (s.empire.ips || []).filter((ip) => ip.deal === "Purchase").length;
  s = command(s, "signStreamLicense", {
    offerId: franchise.id,
    exclusive: "Yes",
    territory: "worldwide",
    weeks: 104,
    payment: "upfront",
  });
  assert.equal(s.brands.length, brandsBefore);
  assert.equal(s.films.length, filmsBefore);
  if (Array.isArray(s.franchises)) assert.equal(s.franchises.length, franchisesBefore);
  assert.equal((s.empire.ips || []).filter((ip) => ip.deal === "Purchase").length, ipsBefore);
  assert.ok(licensedCatalog(s).length >= 2);
  assert.ok(fullCatalog(s).every((t) => t.badge !== "Owned" || t.studio === s.studio || t.acquiredCatalog));
  const brandTitle = franchise.franchise;
  assert.equal(
    s.brands.some((b) => b.title === brandTitle),
    false,
    "licensed franchise is not added to player brands",
  );
  assert.throws(
    () =>
      command(s, "create", {
        title: brandTitle + " Returns",
        premise: "A sequel.",
        genre: "Action",
        budget: 800,
        brand: 0,
        kind: "Sequel",
      }),
    /franchise|rights|Choose/i,
  );
});

test("negotiable license terms are stored on s.distribution contractual records", () => {
  let s = advance(readyStudio({ openStreaming: true }), 30);
  const title = marketplaceTitles(s).find((t) => t.media === "film");
  const series = marketplaceTitles(s).find((t) => t.media === "series");
  s = command(s, "signStreamLicense", {
    offerId: title.key,
    exclusive: "No",
    territory: "international",
    weeks: 78,
    payment: "recurring",
    renewalOption: "Yes",
  });
  if (series)
    s = command(s, "signStreamLicense", {
      offerId: series.key,
      exclusive: "Yes",
      territory: "worldwide",
      weeks: 52,
      payment: "revshare",
      renewalOption: "No",
    });
  const licenses = listStreamingLicenses(s, { status: "Active" });
  assert.ok(licenses.length >= 1);
  const rec = licenses.find((a) => a.streaming.payment === "recurring");
  assert.equal(rec.kind, "streaming-license");
  assert.equal(rec.streaming.exclusive, false);
  assert.equal(rec.streaming.territory, "international");
  assert.equal(rec.endWeek - rec.startWeek, 78);
  assert.ok(s.distribution.agreements.some((a) => a.id === rec.id));
  const cash = s.cash;
  s = advance(s, 2);
  assert.ok(s.cash < cash || s.rules?.unlimited);
  assert.ok(s.ledger.some((r) => r[1] === "Streaming license payment"));
});

test("high licensing spend against modest subscription revenue produces a real operating loss", () => {
  let s = readyStudio({ openStreaming: true });
  s = command(s, "launch", { ...launch, marketing: 0, content: 0 });
  s = advance(s, 16);
  const pack = marketplaceOffers(s, { packageType: "studio" })[0] || marketplaceOffers(s)[0];
  const before = s.ledger.length;
  s = command(s, "signStreamLicense", {
    offerId: pack.id,
    exclusive: "Yes",
    territory: "worldwide",
    weeks: 52,
    payment: "upfront",
    fee: 200000,
  });
  s = command(s, "directStream", { subs: 80000, price: 10, base: 220, fixed: "Yes" });
  s = advance(s, 8);
  const rows = s.ledger.slice(before);
  const licensing = -rows.filter((r) => /Streaming rights|Streaming license/.test(r[1])).reduce((n, r) => n + r[2], 0);
  const revenue = rows.filter((r) => r[1] === "Subscriptions" || r[1] === "Streaming advertising").reduce((n, r) => n + r[2], 0);
  assert.ok(licensing >= 200000, "upfront license hits the ledger once");
  const rightsRows = s.ledger.filter((r) => r[1] === "Streaming rights" && r[2] === -200000);
  assert.equal(rightsRows.length, 1, "no double-counting of the upfront fee");
  assert.ok(revenue < 50000, "subscription revenue stays well below $50M in this window");
  assert.ok(licensing > revenue, "content spend above subscription revenue is an operating loss");
  assert.equal(computeAuthoritativeFinancials(s).balanceSheet.unreconciled, 0);
});

test("acquired subsidiary titles stay in the parent catalog and are never offered as paid leases", () => {
  let s = advance(readyStudio({ year: 2016, openStreaming: true }), 80);
  const wb = s.companies.findIndex((c) => c.label === "Warner Bros. Pictures");
  s = command(s, "acquireRivalStudio", { companyIndex: wb });
  const owned = library(s).filter((f) => f.acquiredCatalog);
  assert.ok(owned.length > 0);
  const offered = marketplaceTitles(s);
  for (const film of owned) {
    assert.equal(
      offered.some((t) => t.title === film.title && t.studio === film.acquiredFrom),
      false,
      film.title + " should not be sold back to the owner",
    );
  }
  s.rep = 70;
  s.cash = 500000;
  s = command(s, "launch", launch);
  s = advance(s, 2);
  const catalog = fullCatalog(s);
  assert.ok(catalog.some((t) => t.badge === "Owned" && t.acquiredCatalog));
  assert.ok(s.empire.service.library > 0);
});

test("expired licenses leave the catalog while financial and viewership history remain", () => {
  let s = advance(readyStudio({ openStreaming: true }), 20);
  s = command(s, "launch", launch);
  const title = marketplaceTitles(s).find((t) => t.media === "film");
  s = command(s, "signStreamLicense", {
    offerId: title.key,
    exclusive: "Yes",
    territory: "worldwide",
    weeks: 52,
    payment: "upfront",
  });
  s = advance(s, 4);
  const agreement = listStreamingLicenses(s)[0];
  const views = agreement.streaming.viewership || 0;
  const spend = agreement.streaming.spend || 0;
  s = advance(s, 50);
  assert.equal(licensedCatalog(s).some((t) => t.title === title.title), false);
  const expired = listStreamingLicenses(s).find((a) => a.id === agreement.id);
  assert.equal(expired.status, "Expired");
  assert.equal(expired.streaming.spend, spend);
  assert.ok((expired.streaming.viewership || 0) >= views);
  assert.ok(s.ledger.some((r) => r[1] === "Streaming rights"));
});

test("a rival studio can refuse to renew valuable exclusive content for its own platform", () => {
  let s = advance(readyStudio({ year: 2021, openStreaming: true }), 30);
  s = command(s, "launch", launch);
  const disney = marketplaceTitles(s).find(
    (t) => t.studio === "Walt Disney Pictures" || t.studio === "Marvel Studios" || t.studio === "Lucasfilm",
  );
  assert.ok(disney, "Disney-family titles are licensable");
  disney.quality = 92;
  const film = s.competition.find((x) => x.id === disney.id);
  if (film) film.quality = 92;
  s = command(s, "signStreamLicense", {
    offerId: disney.key,
    exclusive: "Yes",
    territory: "worldwide",
    weeks: 52,
    payment: "upfront",
  });
  const agreement = listStreamingLicenses(s, { status: "Active" })[0];
  agreement.streaming.titles[0].quality = 92;
  const decision = rivalRenewalDecision(s, agreement);
  assert.equal(decision.ok, false);
  assert.throws(() => command(s, "renewStreamLicense", { id: agreement.id }), /declined to renew/);
});

test("owned, licensed, and original catalog badges stay distinct", () => {
  let s = advance(readyStudio({ openStreaming: true }), 24);
  s = command(s, "launch", launch);
  s = command(s, "create", {
    title: "House Original",
    premise: "Made for the service.",
    genre: "Drama",
    budget: 600,
    streamingOriginal: 1,
    streamFormat: "Film",
  });
  assert.equal(s.films[0].original, true);
  s.films[0].stage = "Library";
  s.films[0].onAir = s.week;
  s.films[0].exclusiveHome = true;
  const title = marketplaceTitles(s).find((t) => t.media === "film");
  s = command(s, "signStreamLicense", { offerId: title.key, exclusive: "No", territory: "domestic", weeks: 52, payment: "upfront" });
  const badges = new Set(fullCatalog(s).map((t) => t.badge));
  assert.ok(badges.has("Original"));
  assert.ok(badges.has("Licensed"));
});

test("Netflix, Disney+, and Apple TV+ catalog strategies can each attract subscribers", () => {
  // Netflix: license third-party titles with no owned films.
  let netflix = readyStudio({ openStreaming: true, seed: 11 });
  netflix = command(netflix, "launch", { ...launch, title: "Licenseflix", marketing: 60 });
  netflix = advance(netflix, 18);
  for (const t of marketplaceTitles(netflix).filter((x) => x.media === "film").slice(0, 8)) {
    netflix = command(netflix, "signStreamLicense", {
      offerId: t.key,
      exclusive: "No",
      territory: "worldwide",
      weeks: 104,
      payment: "recurring",
    });
  }
  netflix = advance(netflix, 12);
  assert.ok(netflix.empire.service.subs > 2000, "licensed-heavy path grows");

  // Disney+: acquire a subsidiary library and launch with those owned titles.
  let disney = advance(readyStudio({ year: 2016, openStreaming: true, seed: 19 }), 80);
  const lg = disney.companies.findIndex((c) => c.label === "Lionsgate");
  disney = command(disney, "acquireRivalStudio", { companyIndex: lg });
  disney.rep = 70;
  disney.cash = 500000;
  disney = command(disney, "launch", { ...launch, title: "Castle Play", initial: "All" });
  disney = advance(disney, 12);
  assert.ok(disney.empire.service.library >= 15);
  assert.ok(disney.empire.service.subs > 2000, "library/franchise path grows");

  // Apple TV+: small set of exclusive originals with strong quality.
  let apple = readyStudio({ openStreaming: true, seed: 23 });
  apple = command(apple, "launch", { ...launch, title: "Prestige Play", marketing: 120, content: 80 });
  for (let i = 0; i < 3; i++) {
    apple = command(apple, "create", {
      title: "Prestige Film " + (i + 1),
      premise: "A premium original.",
      genre: i === 0 ? "Drama" : i === 1 ? "Thriller" : "Sci-Fi",
      budget: 1200,
      streamingOriginal: 1,
      streamFormat: "Film",
    });
    const f = apple.films.at(-1);
    f.stage = "Library";
    f.audienceScore = 90;
    f.quality = 90;
    f.onAir = apple.week;
    f.exclusiveHome = true;
    f.release = apple.week;
  }
  apple = advance(apple, 12);
  assert.ok(apple.empire.service.subs > 1500, "originals path grows without a huge licensed library");
  assert.ok(catalogMetrics(apple).originals >= 3);
});

test("pre-overhaul streaming saves keep subscribers, catalog windows, and 52-week leases", () => {
  let s = advance(readyStudio({ year: 2016, openStreaming: true }), 40);
  s = command(s, "launch", launch);
  const film = s.competition.find((x) => x.done && !x.acquiredByPlayer);
  s.empire.service.leases = [{ id: film.id, title: film.title, quality: film.quality, end: s.week + 40 }];
  s.empire.service.subs = 123456;
  film.rightsEnd = s.week + 40;
  const raw = JSON.parse(JSON.stringify(s));
  raw.distribution.agreements = (raw.distribution.agreements || []).filter((a) => a.kind !== "streaming-license");
  const loaded = roundTrip(raw);
  assert.equal(loaded.empire.service.subs, 123456);
  assert.ok(listStreamingLicenses(loaded).some((a) => a.legacy && a.streaming.titles.some((t) => t.id === film.id)));
  assert.ok(loaded.empire.service.leases.some((x) => x.id === film.id && x.end > loaded.week));
});
