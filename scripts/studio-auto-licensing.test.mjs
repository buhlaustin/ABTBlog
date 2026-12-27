import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, scheduleRivals } from "../work/studio-empire/engine.js";
import { initCorporate, autoLicenseFlag, filmAutoLicenseEnabled } from "../work/studio-empire/corporate.js";
import { blocked, channels, commerceWeek, offers } from "../work/studio-empire/commerce.js";
import { processAutoLicensingWeek } from "../work/studio-empire/qol.js";
import { acquiredLibraryFilms } from "../work/studio-empire/acquired-library.js";

function makeWorld(cash = 100000) {
  const s = create({ studio: "Apex Pictures", producer: "Austin Buhl", year: 2026, cash, level: 0 }, 424242);
  scheduleRivals(s);
  initCorporate(s);
  return s;
}

function pay(s, f, type, n) {
  s.cash += n;
  (s.ledger ??= []).push([s.week, type, n, f?.id || 0]);
  if (f) f.revenue = (f.revenue || 0) + (n > 0 ? n : 0);
}

function libraryFilm(s, extra = {}) {
  const f = {
    id: extra.id ?? 101,
    title: extra.title ?? "Catalog Evergreen",
    stage: "Library",
    release: 0,
    license: 0,
    legacyUntil: 0,
    dom: 50000,
    int: 60000,
    audienceScore: 82,
    critics: 78,
    deals: [],
    offers: [],
    brands: [],
    ...extra,
  };
  if (!s.films.some((x) => x.id === f.id)) s.films.push(f);
  return f;
}

function activeChannels(s, f) {
  return (f.deals || []).filter((d) => d.end > s.week).map((d) => d.channel);
}

function streamingDeal(s, extra = {}) {
  return {
    channel: "Exclusive streaming",
    buyer: "Hold Stream",
    exclusive: true,
    duration: 52,
    upfront: 1200,
    royalty: 0,
    start: s.week - 4,
    end: s.week + 20,
    ...extra,
  };
}

test("autoLicenseFlag treats only explicit on-values as enabled", () => {
  assert.equal(autoLicenseFlag(true), true);
  assert.equal(autoLicenseFlag("true"), true);
  assert.equal(autoLicenseFlag("1"), true);
  assert.equal(autoLicenseFlag(1), true);
  assert.equal(autoLicenseFlag(false), false);
  assert.equal(autoLicenseFlag("false"), false);
  assert.equal(autoLicenseFlag("0"), false);
  assert.equal(autoLicenseFlag(0), false);
  assert.equal(autoLicenseFlag(undefined), false);
});

test("studio-wide autoLicenseDefault renews every open channel even with active streaming", () => {
  const s = makeWorld();
  s.week = 10;
  const f = libraryFilm(s, {
    deals: [streamingDeal(s)],
    offers: [],
  });
  s.corporate.autoLicenseDefault = true;

  const result = processAutoLicensingWeek(s, f, pay);
  assert.ok(result, "auto-licensing should renew open channels");

  const active = activeChannels(s, f);
  assert.ok(active.includes("Exclusive streaming"), "existing streaming deal stays active");
  for (const channel of channels) {
    if (channel.includes("streaming")) continue;
    assert.ok(active.includes(channel), "expected auto-renewal for " + channel);
  }
  assert.equal(
    (f.deals || []).filter((d) => d.end > s.week && d.channel.includes("streaming")).length,
    1,
    "active exclusive streaming must not be double-booked",
  );
  assert.ok((f.deals || []).filter((d) => d.autoRenewed).length >= channels.length - 2);
  assert.ok(s.corporate.autoLicenseLog.length >= channels.length - 2);
  assert.ok(s.ledger.some(([, type]) => String(type).startsWith("Auto-License · ")));
  const newsHits = (s.news || []).filter((n) => String(n.text || "").includes("Auto-renewed " + f.title));
  assert.equal(newsHits.length, 1, "multi-channel renewals should post one news item per film");
});

test("stale blocked offers do not prevent refreshing and signing open channels", () => {
  const s = makeWorld();
  s.week = 12;
  const f = libraryFilm(s, {
    deals: [streamingDeal(s)],
    offers: [
      {
        channel: "Exclusive streaming",
        buyer: "Stale Buyer",
        exclusive: true,
        duration: 52,
        upfront: 99999,
        royalty: 0,
      },
      {
        channel: "Shared streaming",
        buyer: "Stale Shared",
        exclusive: false,
        duration: 26,
        upfront: 88888,
        royalty: 4,
      },
    ],
  });
  s.corporate.autoLicenseDefault = true;
  assert.equal(blocked(s, f, "Exclusive streaming"), true);
  assert.equal(blocked(s, f, "Digital rental"), false);

  processAutoLicensingWeek(s, f, pay);

  const renewed = (f.deals || []).filter((d) => d.autoRenewed);
  assert.ok(renewed.length >= 1, "open channels should renew from refreshed offers");
  assert.ok(renewed.every((d) => d.buyer !== "Stale Buyer" && d.buyer !== "Stale Shared"));
  assert.ok(renewed.some((d) => d.channel === "Digital rental" || d.channel === "Physical media"));
  assert.equal(
    (f.deals || []).filter((d) => d.channel === "Exclusive streaming" && d.end > s.week).length,
    1,
  );
});

test("exclusive streaming, shared streaming, and exclusiveHome windows are never double-booked", () => {
  const s = makeWorld();
  s.week = 14;
  s.corporate.autoLicenseDefault = true;

  const exclusive = libraryFilm(s, {
    id: 201,
    title: "Exclusive Window",
    deals: [streamingDeal(s)],
  });
  processAutoLicensingWeek(s, exclusive, pay);
  const exclusiveActive = (exclusive.deals || []).filter((d) => d.end > s.week);
  assert.equal(exclusiveActive.filter((d) => d.channel.includes("streaming")).length, 1);
  assert.equal(blocked(s, exclusive, "Shared streaming"), true);
  assert.equal(blocked(s, exclusive, "Exclusive streaming"), true);

  const shared = libraryFilm(s, {
    id: 202,
    title: "Shared Window",
    deals: [
      streamingDeal(s, {
        channel: "Shared streaming",
        exclusive: false,
        duration: 26,
      }),
    ],
  });
  processAutoLicensingWeek(s, shared, pay);
  const sharedActive = (shared.deals || []).filter((d) => d.end > s.week && d.channel.includes("streaming"));
  assert.equal(sharedActive.length, 1);
  assert.equal(sharedActive[0].channel, "Shared streaming");
  assert.equal(blocked(s, shared, "Exclusive streaming"), true);

  const home = libraryFilm(s, {
    id: 203,
    title: "Own Service Exclusive",
    onAir: s.week,
    exclusiveHome: true,
    deals: [],
  });
  processAutoLicensingWeek(s, home, pay);
  assert.equal(
    (home.deals || []).filter((d) => d.channel.includes("streaming")).length,
    0,
    "exclusive home on the studio service blocks third-party streaming",
  );
  assert.ok((home.deals || []).some((d) => d.channel === "Digital rental" && d.autoRenewed));

  const sharedHome = libraryFilm(s, {
    id: 204,
    title: "Own Service Shared",
    onAir: s.week,
    exclusiveHome: false,
    deals: [],
  });
  processAutoLicensingWeek(s, sharedHome, pay);
  assert.equal(
    (sharedHome.deals || []).filter((d) => d.channel === "Exclusive streaming").length,
    0,
  );
  assert.ok(
    (sharedHome.deals || []).some((d) => d.channel === "Shared streaming" && d.autoRenewed),
    "shared home still allows Shared streaming",
  );
});

test("per-film auto-license override and string flags behave cleanly", () => {
  let s = makeWorld();
  s.week = 8;
  const f = libraryFilm(s);
  s = command(s, "setAutoLicenseDefault", { enabled: "false" });
  assert.equal(s.corporate.autoLicenseDefault, false);
  s = command(s, "setAutoLicenseDefault", { enabled: true });
  assert.equal(s.corporate.autoLicenseDefault, true);

  const film = s.films.find((x) => x.id === f.id);
  s = command(s, "setFilmAutoLicense", { id: film.id, enabled: false });
  assert.equal(s.films.find((x) => x.id === f.id).autoLicense, false);
  assert.equal(filmAutoLicenseEnabled(s, s.films.find((x) => x.id === f.id)), false);

  const skipped = processAutoLicensingWeek(s, s.films.find((x) => x.id === f.id), pay);
  assert.equal(skipped, null);
  assert.equal((s.films.find((x) => x.id === f.id).deals || []).length, 0);

  s = command(s, "setFilmAutoLicense", { id: film.id, enabled: "true" });
  assert.equal(filmAutoLicenseEnabled(s, s.films.find((x) => x.id === f.id)), true);
  s.corporate.autoLicenseDefault = false;
  processAutoLicensingWeek(s, s.films.find((x) => x.id === f.id), pay);
  assert.ok((s.films.find((x) => x.id === f.id).deals || []).some((d) => d.autoRenewed));
});

test("re-release library titles and commerceWeek still auto-renew open channels", () => {
  const s = makeWorld();
  s.week = 16;
  const f = libraryFilm(s, {
    stage: "In theaters",
    activeReRelease: 0,
    deals: [streamingDeal(s)],
  });
  s.corporate.autoLicenseDefault = true;
  commerceWeek(s, f, pay);
  const active = activeChannels(s, f);
  assert.ok(active.includes("Exclusive streaming"));
  assert.ok(active.includes("Digital rental"));
  assert.ok((f.deals || []).some((d) => d.autoRenewed));
});

test("acquired catalog films auto-renew through commerceWeek when studio default is on", () => {
  let s = create(
    {
      studio: "Novux Studios",
      producer: "Austin Buhl",
      level: "1",
      cash: "2500000",
      seed: 91,
      year: 2016,
      mode: "Sandbox",
      unlimited: true,
      rivals: 20,
    },
    91,
  );
  for (let i = 0; i < 80; i++) s = command(s, "advance", { weeks: 1 });
  const lg = s.companies.findIndex((c) => c.label === "Lionsgate");
  s = command(s, "acquireRivalStudio", { companyIndex: lg });
  s = command(s, "setAutoLicenseDefault", { enabled: true });

  const catalog = acquiredLibraryFilms(s).filter((f) => (f.legacyUntil || 0) <= s.week);
  assert.ok(catalog.length >= 1, "acquired catalog should contain licensable titles");
  const target = catalog[0];
  target.deals = [];
  target.offers = [];
  target.license = 0;
  target.legacyUntil = 0;
  target.autoLicense = undefined;

  s = command(s, "advance", { weeks: 1 });
  const renewed = acquiredLibraryFilms(s).find((f) => f.id === target.id);
  assert.ok(renewed, "acquired title remains in the catalog");
  assert.ok(
    (renewed.deals || []).some((d) => d.autoRenewed),
    "acquired catalog films should auto-renew licensing deals",
  );
  assert.ok(
    s.corporate.autoLicenseLog.some((row) => row.filmId === target.id),
    "auto-license log should record the acquired catalog renewal",
  );

  s = command(s, "setFilmAutoLicense", { id: target.id, enabled: false });
  const locked = acquiredLibraryFilms(s).find((f) => f.id === target.id);
  assert.equal(locked.autoLicense, false);
  locked.deals = (locked.deals || []).map((d) => ({ ...d, end: s.week }));
  locked.offers = [];
  const before = (locked.deals || []).filter((d) => d.autoRenewed).length;
  s = command(s, "advance", { weeks: 1 });
  const after = acquiredLibraryFilms(s).find((f) => f.id === target.id);
  const afterRenewed = (after.deals || []).filter((d) => d.autoRenewed && d.end > s.week);
  assert.equal(after.autoLicense, false);
  assert.equal(
    afterRenewed.length,
    0,
    "per-film manual override should stop acquired catalog auto-renewal",
  );
  assert.ok(before >= 0);
});

test("offers() still respects exclusiveHome when auto-licensing refreshes a stale book", () => {
  const s = makeWorld();
  s.week = 18;
  const f = libraryFilm(s, {
    onAir: s.week,
    exclusiveHome: true,
    offers: [
      {
        channel: "Exclusive streaming",
        buyer: "Should Not Sign",
        exclusive: true,
        duration: 52,
        upfront: 50000,
        royalty: 0,
      },
    ],
  });
  s.corporate.autoLicenseDefault = true;
  offers(s, f);
  assert.ok(!(f.offers || []).some((o) => o.channel.includes("streaming")));
  f.offers = [
    {
      channel: "Exclusive streaming",
      buyer: "Should Not Sign",
      exclusive: true,
      duration: 52,
      upfront: 50000,
      royalty: 0,
    },
  ];
  processAutoLicensingWeek(s, f, pay);
  assert.equal((f.deals || []).some((d) => d.channel.includes("streaming")), false);
  assert.ok((f.deals || []).some((d) => d.autoRenewed && !d.channel.includes("streaming")));
});
