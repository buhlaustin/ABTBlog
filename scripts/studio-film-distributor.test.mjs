import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  assignFilmDistribution,
  filmDistributorChipText,
  initDistribution,
  listAgreements,
  resolveFilmDistributor,
} from "../work/studio-empire/distribution.js";
import { STREAMING_LICENSE_KIND } from "../work/studio-empire/distribution.js";
import {
  filmLabelSelectOptions,
  filmLabelControlsHtml,
  subsidiaryPickerField,
  tvSubsidiaryControl,
} from "../work/studio-empire/corporate-ui.js";
import { filmDetailHeaderHtml } from "../work/studio-empire/film-detail-ui.js";
import { subsidiaryCanBeFilmLabel, subsidiaryCanBeTvLabel } from "../work/studio-empire/corporate.js";

const helpers = {
  esc: (x) => String(x ?? ""),
  btn: (label, action, id = "", cls = "") =>
    `<button type="button" class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`,
  form: (action, html, label, id = "") =>
    `<form data-action="${action}" data-id="${id}">${html}<button>${label}</button></form>`,
  select: (label, key, opts, v) =>
    `<label>${label}<select name="${key}">${(opts || [])
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return `<option value="${id}" ${String(id) === String(v ?? "") ? "selected" : ""}>${t}</option>`;
      })
      .join("")}</select></label>`,
};

function start(studio = "Quartz Pictures") {
  return create({ studio, producer: "Alex West", year: 2016, cash: 500000, level: 1 }, 2016);
}

function marketingFilm(s, extra = {}) {
  const film = {
    id: ++s.seq,
    title: extra.title || "Harbor Lights",
    genre: "Drama",
    rating: "PG-13",
    audience: "Adults",
    kind: "Original",
    runtime: 104,
    stage: extra.stage || "Marketing",
    budget: 4000,
    cost: 4200,
    revenue: 0,
    ads: 500,
    weekly: extra.weekly || [],
    history: [],
    contracts: [],
    brands: [],
    deals: [],
    offers: [],
    spots: [],
    writer: s.people[0]?.id,
    cast: [],
    crew: [],
    release: extra.release ?? null,
    actualRelease: extra.actualRelease,
    dom: extra.dom || 0,
    int: extra.int || 0,
    ...extra,
  };
  s.films.push(film);
  return film;
}

function signPartner(s, extra = {}) {
  return command(s, "distNegotiate", {
    kind: "third-party",
    distributor: extra.distributor || "universal-pictures",
    studioShare: 38,
    exhibitorShare: 55,
    distributionFee: 12,
    guaranteedScreens: 3200,
    minRunWeeks: 3,
    bookingNoticeWeeks: 6,
    marketing: "shared",
    marketingShare: 50,
    guaranteedFilms: 2,
    optionFilms: 1,
    domestic: true,
    international: true,
    ...extra,
  });
}

function signExhibition(s, extra = {}) {
  return command(s, "distNegotiate", {
    kind: "exhibition",
    exhibitor: "regal",
    guaranteedFilms: 2,
    optionalFilms: 1,
    studioShare: 45,
    exhibitorShare: 55,
    domestic: true,
    international: true,
    ...extra,
  });
}

test("self-distribution uses the Distribution Arm when one is active", () => {
  let s = start();
  s = command(s, "createSubsidiary", { name: "Summit Distribution", kind: "Distribution Arm" });
  const arm = s.corporate.subsidiaries[0];
  const film = marketingFilm(s, { title: "Self Run" });
  assignFilmDistribution(s, film.id, "self");
  const resolved = resolveFilmDistributor(s, film);
  assert.equal(resolved.kind, "arm");
  assert.equal(resolved.subsidiaryId, arm.id);
  assert.equal(resolved.name, arm.name);
  assert.equal(filmDistributorChipText(s, film), arm.name + " (dist.)");
  const html = filmDetailHeaderHtml(s, film, helpers);
  assert.match(html, /film-pill-distributor/);
  assert.match(html, new RegExp(arm.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + " \\(dist\\.\\)"));
});

test("self-distribution without an arm uses the studio or owning label", () => {
  let s = start("Quartz Pictures");
  const main = marketingFilm(s, { title: "Main Self" });
  assignFilmDistribution(s, main.id, "self");
  assert.equal(resolveFilmDistributor(s, main).name, "Quartz Pictures");
  assert.equal(filmDistributorChipText(s, main), "Quartz Pictures (dist.)");

  s = command(s, "createSubsidiary", { name: "Quartz Spotlight", kind: "Specialty Label" });
  const label = s.corporate.subsidiaries[0];
  const labeled = marketingFilm(s, { title: "Label Self", subsidiaryId: label.id });
  assignFilmDistribution(s, labeled.id, "self");
  assert.equal(resolveFilmDistributor(s, labeled).name, label.name);
});

test("several arms prefer the entity attached to the agreement, otherwise the oldest arm", () => {
  let s = start();
  s = command(s, "createSubsidiary", { name: "First Arm", kind: "Distribution Arm" });
  s = command(s, "createSubsidiary", { name: "Second Arm", kind: "Distribution Arm" });
  const first = s.corporate.subsidiaries.find((x) => x.name === "First Arm");
  const second = s.corporate.subsidiaries.find((x) => x.name === "Second Arm");
  const film = marketingFilm(s, { title: "Arm Choice" });
  assignFilmDistribution(s, film.id, "self");
  assert.equal(resolveFilmDistributor(s, film).subsidiaryId, first.id);

  s = signExhibition(s, { entityId: second.id });
  const agreement = listAgreements(s, { status: "Active" }).find((a) => a.kind === "exhibition");
  film.distributionAgreementId = agreement.id;
  if (!(agreement.filmIds || []).includes(film.id)) agreement.filmIds.push(film.id);
  film.preferSelfDistribution = false;
  const resolved = resolveFilmDistributor(s, film);
  assert.equal(resolved.kind, "arm");
  assert.equal(resolved.subsidiaryId, second.id);
  assert.equal(resolved.name, second.name);
});

test("partner agreements use the agreement counterparty as distributor", () => {
  let s = start();
  s = command(s, "createSubsidiary", { name: "Summit Distribution", kind: "Distribution Arm" });
  s = signPartner(s);
  const agreement = listAgreements(s, { status: "Active" }).find((a) => a.kind === "third-party");
  const film = marketingFilm(s, { title: "Partner Run" });
  assignFilmDistribution(s, film.id, agreement.id);
  const resolved = resolveFilmDistributor(s, film);
  assert.equal(resolved.kind, "partner");
  assert.equal(resolved.name, agreement.counterparty.name);
  assert.equal(filmDistributorChipText(s, film), agreement.counterparty.name + " (dist.)");
  assert.notEqual(resolved.name, "Summit Distribution");
});

test("streaming licenses do not set the theatrical distributor", () => {
  let s = start();
  s = signPartner(s);
  const partner = listAgreements(s, { status: "Active" }).find((a) => a.kind === "third-party");
  const film = marketingFilm(s, { title: "Licensed Later" });
  assignFilmDistribution(s, film.id, partner.id);
  initDistribution(s);
  const license = {
    id: s.distribution.nextAgreementId++,
    kind: STREAMING_LICENSE_KIND,
    title: "Catalog window",
    status: "Active",
    entityId: null,
    counterparty: { id: "stream-partner", name: "Nightstream" },
    filmIds: [film.id],
    fulfillment: [],
    slots: [],
    terms: {},
  };
  s.distribution.agreements.push(license);
  film.distributionAgreementId = license.id;
  const resolved = resolveFilmDistributor(s, film);
  assert.equal(resolved.kind, "partner");
  assert.equal(resolved.name, partner.counterparty.name);
  assert.notEqual(resolved.name, "Nightstream");
});

test("streaming originals use the player service name", () => {
  const s = start("Quartz Pictures");
  s.empire = s.empire || {};
  s.empire.service = { name: "Quartz Play" };
  const film = marketingFilm(s, { title: "Service Debut", original: true, strategy: "Streaming" });
  const resolved = resolveFilmDistributor(s, film);
  assert.equal(resolved.kind, "streaming");
  assert.equal(resolved.name, "Quartz Play");
});

test("backfill reads a pre-existing released film from its booking agreement", () => {
  let s = start("Unknown Studios");
  s = signPartner(s);
  const agreement = listAgreements(s, { status: "Active" }).find((a) => a.kind === "third-party");
  const film = marketingFilm(s, {
    title: "Old Release",
    stage: "Library",
    release: 40,
    actualRelease: 40,
    weekly: [{ total: 1200 }],
    dom: 3000,
    int: 2000,
  });
  s.week = 60;
  initDistribution(s);
  film.distributionAgreementId = agreement.id;
  if (!(agreement.filmIds || []).includes(film.id)) agreement.filmIds.push(film.id);
  s.distribution.bookings.push({
    id: s.distribution.nextBookingId++,
    filmId: film.id,
    agreementId: agreement.id,
    entityId: null,
    releaseWeek: 40,
    status: "Completed",
    legacy: true,
  });
  delete film.distributor;
  delete film.distributorName;
  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  const released = loaded.films.find((f) => f.id === film.id);
  const resolved = resolveFilmDistributor(loaded, released);
  assert.equal(resolved.kind, "partner");
  assert.equal(resolved.name, agreement.counterparty.name);
  assert.equal(released.revenue, 0);

  const selfSave = start("Unknown Studios");
  const selfFilm = marketingFilm(selfSave, {
    title: "Old Self Release",
    stage: "Library",
    release: 20,
    actualRelease: 20,
    weekly: [{ total: 800 }],
  });
  selfSave.week = 40;
  initDistribution(selfSave);
  selfSave.distribution.bookings.push({
    id: selfSave.distribution.nextBookingId++,
    filmId: selfFilm.id,
    agreementId: null,
    entityId: null,
    releaseWeek: 20,
    status: "Completed",
    legacy: true,
  });
  const selfLoaded = migrate(JSON.parse(JSON.stringify(selfSave)));
  const selfReleased = selfLoaded.films.find((f) => f.id === selfFilm.id);
  assert.equal(resolveFilmDistributor(selfLoaded, selfReleased).name, "Unknown Studios");
});

test("renaming a Distribution Arm updates the distributor chip from the subsidiary id", () => {
  let s = start();
  s = command(s, "createSubsidiary", { name: "Summit Distribution", kind: "Distribution Arm" });
  const arm = s.corporate.subsidiaries[0];
  const film = marketingFilm(s, { title: "Rename Watch" });
  assignFilmDistribution(s, film.id, "self");
  s = command(s, "renameSubsidiary", { subsidiaryId: arm.id, name: "Summit Releasing" });
  const renamed = s.films.find((f) => f.id === film.id);
  assert.equal(resolveFilmDistributor(s, renamed).name, "Summit Releasing");
  assert.equal(filmDistributorChipText(s, renamed), "Summit Releasing (dist.)");
});

test("Distribution Arm is excluded from film and TV label pickers", () => {
  let s = start("Quartz Pictures");
  s = command(s, "createSubsidiary", { name: "Quartz Spotlight", kind: "Specialty Label" });
  s = command(s, "createSubsidiary", { name: "Summit Distribution", kind: "Distribution Arm" });
  const arm = s.corporate.subsidiaries.find((x) => x.kind === "Distribution Arm");
  arm.canBeFilmLabel = true;
  arm.canBeTvLabel = true;
  const loaded = migrate(s);
  const loadedArm = loaded.corporate.subsidiaries.find((x) => x.kind === "Distribution Arm");
  assert.equal(loadedArm.canBeFilmLabel, false);
  assert.equal(loadedArm.canBeTvLabel, false);
  assert.equal(subsidiaryCanBeFilmLabel(loadedArm), false);
  assert.equal(subsidiaryCanBeTvLabel(loadedArm), false);

  const options = filmLabelSelectOptions(loaded).map((row) => row[1]);
  assert.ok(options.includes("Quartz Spotlight"));
  assert.equal(options.some((name) => name.includes("Summit Distribution")), false);

  const picker = subsidiaryPickerField(loaded, helpers.select);
  assert.match(picker, /Quartz Spotlight/);
  assert.doesNotMatch(picker, /Summit Distribution/);

  const tvPicker = subsidiaryPickerField(loaded, helpers.select, "Subsidiary / Label", { tvLabel: true });
  assert.doesNotMatch(tvPicker, /Summit Distribution/);

  const film = marketingFilm(loaded, { title: "Picker Film", stage: "Scheduled", release: 16 });
  const controls = filmLabelControlsHtml(loaded, film, helpers);
  assert.match(controls, /Quartz Spotlight/);
  assert.doesNotMatch(controls, /Summit Distribution/);
  assert.throws(
    () => command(loaded, "assignFilmSubsidiary", { id: film.id, subsidiaryId: String(loadedArm.id) }),
    /operating division, not a film release label/,
  );

  const show = { id: 1, title: "Arm Show", subsidiaryId: null };
  const tvControl = tvSubsidiaryControl(loaded, show, helpers);
  assert.doesNotMatch(tvControl, /Summit Distribution/);
});
