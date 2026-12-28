import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  CINEMA_CHAINS,
  listAgreements,
  parseAgreementSpec,
  exhibitorMarketTerms,
  partnerFilmBooking,
  listBookings,
} from "../work/studio-empire/distribution.js";
import {
  distributionPanel,
  sandboxDistributionBuilder,
  setDistributionTab,
  setSelectedAgreement,
  screenGuaranteeInputMax,
  syncScreenGuaranteeFieldMaxes,
} from "../work/studio-empire/distribution-ui.js";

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
    title: extra.title || "Wide Combo",
    genre: "Drama",
    stage: "Marketing",
    budget: 80000,
    ads: 4000,
    quality: 78,
    script: 74,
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
    buzz: 40,
    awareness: 40,
    chemistry: 0,
    rating: "PG-13",
    audience: "Adults",
    kind: "Original",
    strategy: "Wide",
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
  field: (label, key, value = "", min, max = 100000) =>
    `<label>${label}<input required name="${key}" value="${value}" ${
      min == null ? 'maxlength="150"' : 'type="number" min="' + min + '" max="' + max + '"'
    }></label>`,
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

function allChainPayload() {
  const payload = {
    kind: "exhibition",
    title: "All-circuit exhibition deal",
    studioShare: 45,
    exhibitorShare: 55,
    guaranteedFilms: 2,
    domestic: true,
    international: true,
    custom: true,
  };
  for (const chain of CINEMA_CHAINS) payload["chain_" + chain.id] = "on";
  return payload;
}

function fieldMax(html, name) {
  const match = html.match(new RegExp('name="' + name + '"[^>]*max="(\\d+)"'));
  assert.ok(match, "expected max attribute on " + name);
  return Number(match[1]);
}

function fieldValue(html, name) {
  const match = html.match(new RegExp('name="' + name + '"[^>]*value="([^"]*)"'));
  assert.ok(match, "expected value attribute on " + name);
  return match[1];
}

test("combined cinema circuits exceed the old 20,000 screen cap", () => {
  const s = sandbox();
  const terms = exhibitorMarketTerms(CINEMA_CHAINS, s);
  assert.equal(terms.networkDomesticCapacity, 24928);
  assert.equal(terms.networkCapacity, 43720);
  assert.ok(terms.networkDomesticCapacity > 20000);
  assert.ok(terms.networkCapacity > 40000);
  assert.equal(Math.max(1, Math.round(terms.networkCapacity / 3.2)), 13663);
});

test("deal forms do not cap guaranteed screens or theaters at 20,000", () => {
  const s = sandbox();
  setDistributionTab("negotiate");
  const negotiate = distributionPanel(s, helpers);
  const builder = sandboxDistributionBuilder(s, helpers);
  for (const html of [negotiate, builder]) {
    assert.doesNotMatch(html, /name="guaranteedDomesticScreens"[^>]*max="20000"/);
    assert.doesNotMatch(html, /name="guaranteedScreens"[^>]*max="20000"/);
    assert.doesNotMatch(html, /name="guaranteedTheaters"[^>]*max="20000"/);
    assert.ok(fieldMax(html, "guaranteedDomesticScreens") >= 24928);
    assert.ok(fieldMax(html, "guaranteedScreens") >= 43720);
    assert.ok(fieldMax(html, "guaranteedTheaters") >= 13663);
  }
  setDistributionTab("overview");
  setSelectedAgreement(null);
});

test("renewal drafts keep screen inputs at or above the selected circuit capacity", () => {
  const s = sandbox();
  s.distribution = s.distribution || {};
  const terms = exhibitorMarketTerms(CINEMA_CHAINS, s);
  s.distribution.pendingRenewal = {
    agreementId: 1,
    kind: "exhibition",
    cinemaChains: CINEMA_CHAINS.map((c) => c.id),
    guaranteedDomesticScreens: 24928,
    guaranteedScreens: 43720,
    guaranteedTheaters: 13663,
    studioShare: 45,
    exhibitorShare: 55,
    distributionFee: 0,
    bookingNoticeWeeks: 12,
    domestic: true,
    international: true,
    banner: "Renewing this agreement — partner is open to improved terms",
  };
  setDistributionTab("negotiate");
  const html = distributionPanel(s, helpers);
  assert.equal(fieldValue(html, "guaranteedDomesticScreens"), "24928");
  assert.equal(fieldValue(html, "guaranteedScreens"), "43720");
  assert.equal(fieldValue(html, "guaranteedTheaters"), "13663");
  assert.ok(fieldMax(html, "guaranteedDomesticScreens") >= terms.networkDomesticCapacity);
  assert.ok(fieldMax(html, "guaranteedScreens") >= terms.networkCapacity);
  assert.ok(fieldMax(html, "guaranteedTheaters") >= 13663);
  assert.doesNotMatch(html, /max="20000"/);
  setDistributionTab("overview");
  setSelectedAgreement(null);
});

test("partner selection raises screen and theater input max to circuit capacity", () => {
  const inputs = {
    guaranteedDomesticScreens: { value: "1200", max: "1000000" },
    guaranteedScreens: { value: "3000", max: "1000000" },
    guaranteedTheaters: { value: "2500", max: "1000000" },
  };
  const form = {
    querySelector(sel) {
      const match = String(sel).match(/name="([^"]+)"/);
      return match ? inputs[match[1]] || null : null;
    },
  };
  syncScreenGuaranteeFieldMaxes(form, "exhibition", { chains: CINEMA_CHAINS });
  assert.equal(Number(inputs.guaranteedDomesticScreens.max), 24928);
  assert.equal(Number(inputs.guaranteedScreens.max), 43720);
  assert.equal(Number(inputs.guaranteedTheaters.max), 13663);
  assert.equal(screenGuaranteeInputMax(0, 43720), 1000000);
  assert.equal(screenGuaranteeInputMax(24928, 26000), 26000);
});

test("submitting domestic and worldwide screen guarantees derives international screens", () => {
  const s = sandbox();
  const spec = parseAgreementSpec(s, {
    ...allChainPayload(),
    guaranteedDomesticScreens: 24928,
    guaranteedScreens: 43720,
    guaranteedTheaters: 13663,
  });
  assert.equal(spec.terms.guaranteedDomesticScreens, 24928);
  assert.equal(spec.terms.guaranteedInternationalScreens, 18792);
  assert.equal(spec.terms.guaranteedScreens, 43720);
  assert.notEqual(spec.terms.guaranteedInternationalScreens, 3007);
});

test("multi-exhibitor deals persist more than 20,000 domestic and 40,000 worldwide screens", () => {
  let s = sandbox();
  s = command(s, "distSandboxCreate", {
    ...allChainPayload(),
    guaranteedDomesticScreens: 24928,
    guaranteedScreens: 43720,
    guaranteedTheaters: 13663,
    sign: true,
  });
  const agreement = listAgreements(s).find((row) => row.title.includes("All-circuit"));
  assert.ok(agreement);
  assert.equal(agreement.terms.guaranteedDomesticScreens, 24928);
  assert.equal(agreement.terms.guaranteedInternationalScreens, 18792);
  assert.equal(agreement.terms.guaranteedScreens, 43720);
  assert.equal(agreement.terms.guaranteedTheaters, 13663);
  assert.ok(agreement.terms.networkDomesticCapacity >= 24928);
  assert.ok(agreement.terms.networkCapacity >= 43720);

  const film = marketingFilm(s, { title: "All Circuit Wide" });
  s = command(s, "distAssign", { filmId: film.id, agreementId: agreement.id });
  const booked = partnerFilmBooking(s, s.films.find((row) => row.id === film.id), agreement);
  assert.ok(booked.guaranteedDomesticScreens >= 24928);
  assert.ok(booked.guaranteedInternationalScreens >= 18792);
  assert.ok(booked.domesticScreens >= 24928);
  assert.ok(booked.worldwideScreens >= 43720);
  s = command(s, "market", {
    id: film.id,
    strategy: "Wide",
    wait: 14,
    ads: 4000,
    agreementId: agreement.id,
  });
  const booking = listBookings(s).find((row) => row.filmId === film.id);
  assert.ok(booking);
  assert.equal(booking.agreementId, agreement.id);
  assert.ok((booking.guaranteedDomesticScreens || 0) >= 24928);
  assert.ok((booking.guaranteedInternationalScreens || 0) >= 18792);
  assert.ok((booking.domesticScreens || 0) >= 24928);
  assert.ok((booking.worldwideScreens || booking.screens || 0) >= 43720);
});

test("negotiate submissions keep worldwide guarantees above 20,000 screens", () => {
  let s = sandbox();
  s = command(s, "distNegotiate", {
    ...allChainPayload(),
    guaranteedDomesticScreens: 24928,
    guaranteedScreens: 43720,
    guaranteedTheaters: 13663,
  });
  const agreement = listAgreements(s).find((row) => row.title.includes("All-circuit") || (row.counterparties || []).length === CINEMA_CHAINS.length);
  assert.ok(agreement);
  assert.equal(agreement.terms.guaranteedDomesticScreens, 24928);
  assert.equal(agreement.terms.guaranteedInternationalScreens, 18792);
  assert.equal(agreement.terms.guaranteedScreens, 43720);
  assert.equal(agreement.terms.guaranteedTheaters, 13663);
});

test("domestic-only deals store zero international screen guarantees", () => {
  const s = sandbox();
  const spec = parseAgreementSpec(s, {
    kind: "exhibition",
    chain_amc: "on",
    chain_regal: "on",
    guaranteedDomesticScreens: 15000,
    guaranteedScreens: 15000,
    guaranteedTheaters: 4000,
    domestic: true,
    international: false,
    studioShare: 45,
  });
  assert.equal(spec.terms.guaranteedDomesticScreens, 15000);
  assert.equal(spec.terms.guaranteedInternationalScreens, 0);
  assert.equal(spec.terms.guaranteedScreens, 15000);
});
