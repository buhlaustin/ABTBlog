import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command, forecast } from "../work/studio-empire/engine.js";
import { money } from "../work/studio-empire/currency.js";
import { date } from "../work/studio-empire/world.js";
import {
  listAgreements,
  filmTheatricalFootprint,
  theatricalReachModifier,
} from "../work/studio-empire/distribution.js";
import {
  firstRunAssignmentLines,
  firstRunBookingPreview,
} from "../work/studio-empire/film-detail-ui.js";

function career(opts = {}, seed = 2016) {
  return create(
    { studio: "Quartz", producer: "Rae", year: 2016, cash: 200000, level: 1, rivals: 0, ...opts },
    seed,
  );
}

function marketingFilm(s, extra = {}) {
  const f = {
    id: ++s.seq,
    title: extra.title || "Opening Scale",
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

function signUniversal(s, extra = {}) {
  return command(s, "distNegotiate", {
    kind: "third-party",
    distributor: "universal-pictures",
    guaranteedFilms: 1,
    domestic: true,
    international: true,
    ...extra,
  });
}

const helpers = { money, date };

test("projected opening differs sharply between self-distribution and a major studio deal", () => {
  let s = career();
  const f = marketingFilm(s);
  s = signUniversal(s, { marketing: "shared" });
  const film = s.films.find((x) => x.id === f.id);
  const agreement = listAgreements(s)[0];
  const selfQuote = forecast(s, film, { ads: 500, wait: 18, strategy: "Wide", agreementId: "" });
  const uniQuote = forecast(s, film, {
    ads: 500,
    wait: 18,
    strategy: "Wide",
    agreementId: String(agreement.id),
  });
  assert.ok(selfQuote.footprint.domesticScreens <= 50);
  assert.ok(selfQuote.footprint.worldwideScreens < 120);
  assert.ok(uniQuote.footprint.domesticScreens >= 2000);
  assert.ok(uniQuote.footprint.worldwideScreens >= 7000);
  assert.ok(
    uniQuote.estimate > selfQuote.estimate * 8,
    "wide studio footprint should dwarf a 15-screen self opening",
  );
  assert.ok(selfQuote.estimate < 800, "15-screen self-distribution should look like a small opening");
  assert.equal(
    forecast(s, film, { ads: 500, wait: 18, strategy: "Wide" }).estimate,
    selfQuote.estimate,
    "forecast without a dropdown value still uses the saved self-distribution assignment",
  );
});

test("actual opening box office scales with the booked screen count", () => {
  let selfState = career({}, 4242);
  const selfFilm = marketingFilm(selfState, { title: "Self Open" });
  selfState = command(selfState, "market", {
    id: selfFilm.id,
    ads: 500,
    wait: 18,
    strategy: "Wide",
    agreementId: "",
  });
  const selfBooking = selfState.distribution.bookings.find((b) => b.filmId === selfFilm.id);
  selfState = command(selfState, "advance", { weeks: 20 });
  const selfOpened = selfState.films.find((x) => x.id === selfFilm.id);

  let uniState = career({}, 4242);
  const uniFilm = marketingFilm(uniState, { title: "Studio Open" });
  uniState = signUniversal(uniState, { marketing: "studio" });
  const agreement = listAgreements(uniState)[0];
  uniState = command(uniState, "market", {
    id: uniFilm.id,
    ads: 500,
    wait: 18,
    strategy: "Wide",
    agreementId: String(agreement.id),
  });
  const uniBooking = uniState.distribution.bookings.find((b) => b.filmId === uniFilm.id);
  uniState = command(uniState, "advance", { weeks: 20 });
  const uniOpened = uniState.films.find((x) => x.id === uniFilm.id);

  assert.ok(selfBooking.domesticScreens <= 50);
  assert.ok(uniBooking.domesticScreens >= 2000);
  assert.ok(selfOpened.weekly?.[0]?.total > 0);
  assert.ok(uniOpened.weekly?.[0]?.total > 0);
  assert.ok(
    uniOpened.weekly[0].total > selfOpened.weekly[0].total * 8,
    "simulated opening weekend must follow theatrical footprint",
  );
  assert.ok(
    Math.abs(selfOpened.weekly[0].total - selfOpened.estimate) / Math.max(1, selfOpened.estimate) < 1.2,
  );
});

test("first-run booking preview follows the selected distribution assignment", () => {
  let s = career();
  const f = marketingFilm(s);
  s = signUniversal(s, { marketing: "distributor" });
  const film = s.films.find((x) => x.id === f.id);
  const agreement = listAgreements(s)[0];
  const selfLines = firstRunAssignmentLines(s, film, "", { ads: 500, strategy: "Wide" });
  const uniLines = firstRunAssignmentLines(s, film, String(agreement.id), { ads: 500, strategy: "Wide" });
  const selfPreview = firstRunBookingPreview(
    s,
    film,
    { ads: 500, wait: 18, strategy: "Wide", agreementId: "" },
    helpers,
  );
  const uniPreview = firstRunBookingPreview(
    s,
    film,
    { ads: 500, wait: 18, strategy: "Wide", agreementId: String(agreement.id) },
    helpers,
  );

  assert.match(selfLines.current, /Default Self-Distribution/);
  assert.match(selfLines.selected, /domestic \/ .* worldwide screens/);
  assert.match(uniLines.selected, /Universal Pictures/);
  assert.notEqual(selfLines.selected, uniLines.selected);
  assert.ok(uniLines.selectedFootprint.worldwideScreens > selfLines.selectedFootprint.worldwideScreens * 20);
  assert.match(selfPreview.text, /Est\. opening/);
  assert.match(uniPreview.text, /Est\. opening/);
  assert.notEqual(selfPreview.text, uniPreview.text);
  assert.ok(uniPreview.estimate > selfPreview.estimate * 8);
  assert.match(uniPreview.text, /Marketing covered by Universal Pictures/);
  assert.equal(uniPreview.adsPaid, 0);
  assert.ok(selfPreview.adsPaid > 0);

  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  assert.match(ui, /firstRunBookingPreview/);
  assert.match(ui, /film-booking-selected/);
  assert.match(ui, /firstRunAssignmentLines/);
});

test("limited self-distribution stays smaller than a wide studio booking", () => {
  let s = career();
  const f = marketingFilm(s);
  s = signUniversal(s);
  const film = s.films.find((x) => x.id === f.id);
  const agreement = listAgreements(s)[0];
  const limited = forecast(s, film, { ads: 500, wait: 18, strategy: "Limited", agreementId: "" });
  const wide = forecast(s, film, {
    ads: 500,
    wait: 18,
    strategy: "Wide",
    agreementId: String(agreement.id),
  });
  assert.ok(limited.footprint.worldwideScreens < wide.footprint.worldwideScreens);
  assert.ok(wide.estimate > limited.estimate * 5);
  const attached = { ...film, previewAgreement: String(agreement.id), strategy: "Wide", ads: 500 };
  assert.ok(theatricalReachModifier(s, attached) > theatricalReachModifier(s, { ...film, strategy: "Wide", ads: 500 }));
  assert.ok(filmTheatricalFootprint(s, film, "").worldwideScreens < 120);
});
