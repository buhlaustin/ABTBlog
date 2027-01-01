import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  STREAMING_LICENSE_KIND,
  isStreamingLicenseAgreement,
  listAgreements,
  agreementsForFilm,
  requiredAgreementForFilm,
  attachedAgreement,
  attachFilmToAgreement,
  checkCommitmentConflicts,
  checkBookingNotice,
  checkReleaseEligibility,
  bookTheatricalRelease,
  distributionSummary,
  initDistribution,
} from "../work/studio-empire/distribution.js";
import {
  marketplaceTitles,
  listStreamingLicenses,
  licensedCatalog,
} from "../work/studio-empire/streaming-licenses.js";

function career(opts = {}, seed = 2023) {
  return create(
    {
      studio: "Quartz",
      producer: "Rae",
      year: 2023,
      cash: 200000,
      level: 1,
      rivals: 8,
      timeline: "historical",
      ...opts,
    },
    seed,
  );
}

function marketingFilm(s, extra = {}) {
  const f = {
    id: ++s.seq,
    title: extra.title || "Wide June Picture",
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

function signMe3(s) {
  return command(s, "distNegotiate", {
    kind: "exhibition",
    title: "ME3 - Updated Agreement",
    exhibitor: "amc",
    cinemaChains: ["amc", "regal"],
    chain_amc: "on",
    chain_regal: "on",
    studioShare: 45,
    exhibitorShare: 55,
    guaranteedFilms: 2,
    optionFilms: 1,
    bookingNoticeWeeks: 0,
    exclusivity: "none",
    domestic: true,
    international: true,
  });
}

function signExclusiveSecondUnitLicense(s) {
  const titles = marketplaceTitles(s);
  const offer =
    titles.find((t) => t.studio === "Second Unit Releasing") ||
    titles.find((t) => t.media === "film");
  assert.ok(offer, "a Second Unit or fallback catalog title is licensable");
  return command(s, "signStreamLicense", {
    offerId: offer.key,
    exclusive: "Yes",
    territory: "worldwide",
    weeks: 104,
    payment: "upfront",
  });
}

function studioWithLicenseAndTheatricalDeal() {
  let s = career();
  s.cash = 500000;
  s = signMe3(s);
  for (let i = 0; i < 20; i++) s = command(s, "advance", { weeks: 1 });
  s.cash = Math.max(s.cash, 500000);
  s = signExclusiveSecondUnitLicense(s);
  return s;
}

test("exclusive streaming licenses never count as theatrical agreements", () => {
  const s = studioWithLicenseAndTheatricalDeal();
  const theatrical = listAgreements(s, { status: "Active" });
  const licenses = listStreamingLicenses(s, { active: true });
  assert.equal(theatrical.length, 1);
  assert.equal(theatrical[0].title, "ME3 - Updated Agreement");
  assert.equal(licenses.length, 1);
  assert.equal(licenses[0].kind, STREAMING_LICENSE_KIND);
  assert.equal(licenses[0].terms.exclusivity, "term");
  assert.equal(licenses[0].counterparty.name, "Second Unit Releasing");
  assert.equal(isStreamingLicenseAgreement(licenses[0]), true);
  assert.equal(isStreamingLicenseAgreement(theatrical[0]), false);

  const film = marketingFilm(s);
  const candidates = agreementsForFilm(s, film);
  assert.deepEqual(
    candidates.map((a) => a.id),
    [theatrical[0].id],
  );
  assert.equal(requiredAgreementForFilm(s, film), null);
  assert.equal(
    candidates.some((a) => a.kind === STREAMING_LICENSE_KIND),
    false,
  );

  attachFilmToAgreement(s, theatrical[0].id, film.id);
  assert.equal(attachedAgreement(s, film)?.id, theatrical[0].id);
  assert.equal(requiredAgreementForFilm(s, film)?.id, theatrical[0].id);

  const releaseWeek = Math.max(s.week + 4, 25);
  assert.ok(releaseWeek >= licenses[0].startWeek && releaseWeek <= licenses[0].endWeek);
  const conflicts = checkCommitmentConflicts(s, film, releaseWeek);
  assert.equal(conflicts.ok, true, conflicts.conflicts.join("; "));
  assert.equal(conflicts.agreement?.id, theatrical[0].id);
  assert.equal(
    conflicts.conflicts.some((row) => /exclusive theatrical rights/i.test(row)),
    false,
  );

  const notice = checkBookingNotice(s, film, releaseWeek);
  assert.equal(notice.ok, true);
  assert.equal(notice.agreement?.id, theatrical[0].id);

  const eligibility = checkReleaseEligibility(s, film, releaseWeek, "Wide");
  assert.equal(eligibility.ok, true, (eligibility.reasons || []).join("; "));

  const booking = bookTheatricalRelease(s, film, releaseWeek);
  assert.equal(booking.agreementId, theatrical[0].id);
  assert.equal(booking.releaseWeek, releaseWeek);
  assert.equal(booking.status, "Booked");

  const summary = distributionSummary(s);
  assert.equal(summary.activeAgreements, 1);
  assert.ok(licensedCatalog(s).length >= 1);
});

test("requiredAgreementForFilm ignores an exclusive streaming license and keeps a term theatrical deal", () => {
  let s = career({}, 77);
  s.cash = 500000;
  s = command(s, "distNegotiate", {
    kind: "exhibition",
    title: "Term Exclusive Circuit",
    exhibitor: "amc",
    studioShare: 45,
    exhibitorShare: 55,
    guaranteedFilms: 2,
    bookingNoticeWeeks: 0,
    exclusivity: "term",
    domestic: true,
    international: true,
  });
  for (let i = 0; i < 20; i++) s = command(s, "advance", { weeks: 1 });
  s.cash = Math.max(s.cash, 500000);
  s = signExclusiveSecondUnitLicense(s);

  const film = marketingFilm(s, { title: "Unassigned Wide" });
  const required = requiredAgreementForFilm(s, film);
  assert.ok(required);
  assert.equal(required.title, "Term Exclusive Circuit");
  assert.equal(required.kind, "exhibition");
  assert.equal(isStreamingLicenseAgreement(required), false);
  assert.equal(
    agreementsForFilm(s, film).some((a) => a.kind === STREAMING_LICENSE_KIND),
    false,
  );
});

test("existing saves with a hidden exclusive streaming license book theatrically without migration", () => {
  const s = studioWithLicenseAndTheatricalDeal();
  const license = listStreamingLicenses(s)[0];
  license.slots = [];
  license.guaranteedFilms = 0;
  const film = marketingFilm(s, { title: "Saved Slate Title" });
  const theatrical = listAgreements(s, { status: "Active" })[0];
  attachFilmToAgreement(s, theatrical.id, film.id);

  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  initDistribution(loaded);
  const loadedFilm = loaded.films.find((f) => f.id === film.id);
  const loadedLicense = listStreamingLicenses(loaded)[0];
  assert.equal(loadedLicense.kind, STREAMING_LICENSE_KIND);
  assert.equal(loadedLicense.status, "Active");
  assert.equal(loadedLicense.terms.exclusivity, "term");
  assert.equal(requiredAgreementForFilm(loaded, loadedFilm)?.title, "ME3 - Updated Agreement");
  const releaseWeek = Math.max(loaded.week + 4, 25);
  const eligibility = checkReleaseEligibility(loaded, loadedFilm, releaseWeek, "Wide");
  assert.equal(eligibility.ok, true, (eligibility.reasons || []).join("; "));
  const booking = bookTheatricalRelease(loaded, loadedFilm, releaseWeek);
  assert.equal(booking.agreementId, theatrical.id);
});

test("a theatrical term-exclusive agreement still blocks another theatrical booking in its window", () => {
  let s = career({}, 91);
  s.cash = 500000;
  s = command(s, "distNegotiate", {
    kind: "exhibition",
    title: "Exclusive Circuit",
    exhibitor: "regal",
    studioShare: 45,
    exhibitorShare: 55,
    guaranteedFilms: 1,
    bookingNoticeWeeks: 0,
    exclusivity: "term",
    domestic: true,
    international: true,
  });
  s = command(s, "distNegotiate", {
    kind: "exhibition",
    title: "Open Circuit",
    exhibitor: "amc",
    studioShare: 45,
    exhibitorShare: 55,
    guaranteedFilms: 1,
    bookingNoticeWeeks: 0,
    exclusivity: "none",
    domestic: true,
    international: true,
  });
  const open = listAgreements(s, { status: "Active" }).find((a) => a.title === "Open Circuit");
  const film = marketingFilm(s, { title: "Blocked Wide" });
  attachFilmToAgreement(s, open.id, film.id);
  const conflicts = checkCommitmentConflicts(s, film, s.week + 8);
  assert.equal(conflicts.ok, false);
  assert.match(conflicts.conflicts.join(" "), /exclusive theatrical rights/);
});
