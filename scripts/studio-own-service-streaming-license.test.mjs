import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { initCorporate } from "../work/studio-empire/corporate.js";
import {
  blocked,
  channels,
  commerce,
  commerceWeek,
  offers,
  ownStreamingServiceActive,
  pruneOwnServiceStreamingOffers,
  seedAcquiredLibraryOffers,
} from "../work/studio-empire/commerce.js";
import { processAutoLicensingWeek } from "../work/studio-empire/qol.js";
import { licenseBook } from "../work/studio-empire/industry-ui.js";

const launch = {
  title: "House Stream",
  price: 11,
  wait: 0,
  territories: 1,
  marketing: 40,
  content: 20,
};

function pay(s, f, type, n) {
  s.cash += n;
  (s.ledger ??= []).push([s.week, type, n, f?.id || 0]);
  if (f) f.revenue = (f.revenue || 0) + (n > 0 ? n : 0);
}

function sandbox() {
  const s = create(
    {
      studio: "Harbor Pictures",
      producer: "Austin Buhl",
      cash: 1000000,
      year: 2026,
      level: 1,
      mode: "Sandbox",
      unlimited: true,
      openStreaming: true,
      available: true,
      noIncident: true,
    },
    77,
  );
  s.cash = Math.max(s.cash, 500000);
  s.rep = 70;
  initCorporate(s);
  return s;
}

function libraryFilm(s, extra = {}) {
  const f = {
    id: extra.id ?? 501,
    title: extra.title ?? "Library Feature",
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

function streamingDeal(s, extra = {}) {
  return {
    channel: "Exclusive streaming",
    buyer: "Hold Stream",
    exclusive: true,
    duration: 52,
    upfront: 1200,
    royalty: 0,
    start: s.week - 4,
    end: s.week + 12,
    ...extra,
  };
}

function streamingChannels(list) {
  return (list || []).filter((row) => String(row.channel || "").includes("streaming"));
}

test("ownStreamingServiceActive is false until the announced launch week", () => {
  const s = sandbox();
  const f = libraryFilm(s);
  offers(s, f);
  assert.equal(ownStreamingServiceActive(s), false);
  assert.ok(streamingChannels(f.offers).length >= 1, "streaming offers appear before a service exists");

  const pending = command(s, "launch", { ...launch, wait: 3 });
  assert.ok(pending.empire.service);
  assert.equal(ownStreamingServiceActive(pending), false);
  const waiting = pending.films.find((x) => x.id === f.id);
  offers(pending, waiting);
  assert.ok(
    streamingChannels(waiting.offers).length >= 1,
    "streaming offers still appear before the service launches",
  );
});

test("an active own service keeps streaming channels out of offers and blocked for licensing", () => {
  let s = sandbox();
  const f = libraryFilm(s);
  offers(s, f);
  assert.ok(f.offers.some((o) => o.channel === "Exclusive streaming"));
  assert.ok(f.offers.some((o) => o.channel === "Shared streaming"));

  s = command(s, "launch", launch);
  assert.equal(ownStreamingServiceActive(s), true);
  const film = s.films.find((x) => x.id === f.id);
  offers(s, film);
  assert.equal(streamingChannels(film.offers).length, 0);
  for (const channel of channels) {
    if (channel.includes("streaming")) {
      assert.equal(blocked(s, film, channel), true);
    } else {
      assert.equal(blocked(s, film, channel), false);
      assert.ok(film.offers.some((o) => o.channel === channel), channel + " remains available");
    }
  }
});

test("pending streaming offers are cleared once the service is active and stale accepts are rejected", () => {
  let s = sandbox();
  const f = libraryFilm(s, {
    offers: [
      {
        channel: "Exclusive streaming",
        buyer: "Stale Buyer",
        exclusive: true,
        duration: 52,
        upfront: 9000,
        royalty: 0,
        region: "Worldwide",
      },
      {
        channel: "Digital rental",
        buyer: "Home Play",
        exclusive: false,
        duration: 26,
        upfront: 400,
        royalty: 4,
        region: "Domestic",
      },
    ],
  });
  s = command(s, "launch", launch);
  const film = s.films.find((x) => x.id === f.id);
  assert.ok(streamingChannels(film.offers).length >= 1);

  assert.throws(
    () => commerce(s, film, "accept", { index: 0 }, pay),
    /Rights unavailable/,
  );
  assert.equal(streamingChannels(film.deals).length, 0);

  pruneOwnServiceStreamingOffers(s);
  seedAcquiredLibraryOffers(s);
  assert.equal(streamingChannels(film.offers).length, 0);
  assert.ok(film.offers.some((o) => o.channel === "Digital rental"));
  const book = licenseBook(s, "Offers", film.title, 0);
  assert.equal(
    book.groups.Offers.filter(({ x }) => String(x.channel).includes("streaming")).length,
    0,
  );
});

test("auto-license over many weeks signs no streaming deals after launch but still signs other channels", () => {
  let s = sandbox();
  const f = libraryFilm(s);
  s.corporate.autoLicenseDefault = true;
  s = command(s, "launch", launch);
  const film = () => s.films.find((x) => x.id === f.id);

  for (let i = 0; i < 40; i++) {
    s.week += 1;
    commerceWeek(s, film(), pay);
    processAutoLicensingWeek(s, film(), pay);
  }

  const signed = film().deals || [];
  assert.equal(
    signed.filter((d) => String(d.channel).includes("streaming")).length,
    0,
    "auto-license must not sign streaming rights after the service launches",
  );
  assert.ok(
    signed.some((d) => d.autoRenewed && !String(d.channel).includes("streaming")),
    "auto-license still signs non-streaming channels",
  );
  for (const channel of channels) {
    if (channel.includes("streaming")) continue;
    assert.ok(
      signed.some((d) => d.channel === channel),
      "expected a deal on " + channel,
    );
  }
  assert.equal(streamingChannels(film().offers).length, 0);
});

test("already-signed streaming deals run to their normal end after the service launches", () => {
  let s = sandbox();
  s.week = 10;
  const deal = streamingDeal(s);
  const f = libraryFilm(s, { deals: [deal] });
  s.corporate.autoLicenseDefault = true;
  s = command(s, "launch", launch);

  const film = () => s.films.find((x) => x.id === f.id);
  assert.equal(film().deals[0].end, deal.end);
  assert.equal(film().deals[0].channel, "Exclusive streaming");

  while (s.week < deal.end) {
    s.week += 1;
    commerceWeek(s, film(), pay);
    if (s.week < deal.end) {
      assert.ok(
        (film().deals || []).some(
          (d) => d.channel === "Exclusive streaming" && d.end === deal.end && d.start === deal.start,
        ),
        "existing streaming deal stays in force until its end week",
      );
    }
  }

  commerceWeek(s, film(), pay);
  processAutoLicensingWeek(s, film(), pay);
  assert.equal(
    (film().deals || []).filter((d) => String(d.channel).includes("streaming") && d.end > s.week).length,
    0,
    "expired streaming deals are not renewed after the service is live",
  );
  assert.ok((film().deals || []).some((d) => d.channel === "Digital rental"));
});

test("without a launched service, streaming offers still appear and can be auto-licensed", () => {
  const s = sandbox();
  const f = libraryFilm(s);
  s.corporate.autoLicenseDefault = true;
  offers(s, f);
  assert.ok(f.offers.some((o) => o.channel === "Exclusive streaming"));
  assert.ok(f.offers.some((o) => o.channel === "Shared streaming"));
  processAutoLicensingWeek(s, f, pay);
  assert.ok(
    (f.deals || []).some((d) => String(d.channel).includes("streaming") && d.autoRenewed),
    "pre-launch auto-license still signs streaming",
  );
});
