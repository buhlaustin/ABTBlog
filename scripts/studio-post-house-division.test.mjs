import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, free } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  FOUNDED_SUBSIDIARY_KINDS,
  OPERATING_DIVISION_SUBSIDIARY_KINDS,
  classifyLedgerEntry,
  computeAuthoritativeFinancials,
  incomeStatementRevenueLines,
  operatingDivisionMechanics,
  subsidiaryCanBeFilmLabel,
  subsidiaryCanBeTvLabel,
  subsidiarySummary,
} from "../work/studio-empire/corporate.js";
import { acquisitionsPanel } from "../work/studio-empire/corporate-ui.js";
import { postCapacity } from "../work/studio-empire/production.js";
import { productionBottlenecks } from "../work/studio-empire/qol.js";
import {
  POST_HOUSE_KIND,
  POST_HOUSE_LEDGER_LABEL,
  POST_HOUSE_COST_LABEL,
  discountedPostSpend,
  operatingDivisionBenefits,
  postHouseWeeklyQuote,
} from "../work/studio-empire/operating-division-benefits.js";
import { money } from "../work/studio-empire/currency.js";

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (h, rows) =>
    "<table><thead><tr><th>" +
    h.split("|").join("</th><th>") +
    "</th></tr></thead><tbody>" +
    rows.map((r) => "<tr><td>" + r.join("</td><td>") + "</td></tr>").join("") +
    "</tbody></table>",
  btn: (label, action, id = "") =>
    '<button data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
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
  money,
};

const POST_SPEND = { editing: 120, effects: 100, sound: 80, testing: 40, reshoots: 0 };

function fresh(seed = 4242) {
  return create(
    {
      studio: "Conglomerate Pictures",
      producer: "Austin Buhl",
      year: 2026,
      level: 1,
      cash: 1000000,
      mode: "Sandbox",
      unlimited: true,
      accept: true,
      rivals: 8,
    },
    seed,
  );
}

function pickFree(s, role, count = 1) {
  return s.people
    .filter((p) => p.role === role && free(s, p))
    .sort((a, b) => a.fee - b.fee)
    .slice(0, count);
}

function developToPost(s, title) {
  s = command(s, "create", {
    title,
    genre: "Drama",
    premise: "Post house test",
    audience: "Adults",
    rating: "PG-13",
    budget: 2000,
  });
  const filmId = s.films.at(-1).id;
  const w = pickFree(s, "Writer", 1)[0];
  s = command(s, "write", { id: filmId, writer: w.id, price: w.fee, weeks: 5 });
  while (s.films.find((f) => f.id === filmId).stage === "Writing") {
    s = command(s, "advance", { weeks: 1 });
  }
  s = command(s, "approve", { id: filmId });
  const dir = pickFree(s, "Director", 1)[0];
  const [a1, a2] = pickFree(s, "Actor", 2);
  s = command(s, "shoot", {
    id: filmId,
    director: dir.id,
    lead: a1.id,
    support: a2.id,
    budget: 5000,
    weeks: 4,
  });
  while (true) {
    const f = s.films.find((x) => x.id === filmId);
    if (f.event) {
      s = command(s, "resolve", { id: filmId, choice: "pay" });
      continue;
    }
    if (f.stage === "Post") break;
    s = command(s, "advance", { weeks: 1 });
  }
  return { s, filmId };
}

function ledgerPaid(s, filmId, type) {
  return (s.ledger || [])
    .filter((row) => row[1] === type && row[3] === filmId)
    .reduce((n, row) => n + row[2], 0);
}

test("Post-Production & VFX House is an operating division, not a film or TV label", () => {
  assert.ok(FOUNDED_SUBSIDIARY_KINDS.includes(POST_HOUSE_KIND));
  assert.ok(OPERATING_DIVISION_SUBSIDIARY_KINDS.includes(POST_HOUSE_KIND));
  let s = fresh();
  s = command(s, "createSubsidiary", { name: "Skywalker House", kind: POST_HOUSE_KIND });
  const sub = s.corporate.subsidiaries[0];
  assert.equal(sub.kind, POST_HOUSE_KIND);
  assert.equal(sub.canBeFilmLabel, false);
  assert.equal(sub.canBeTvLabel, false);
  assert.equal(subsidiaryCanBeFilmLabel(sub), false);
  assert.equal(subsidiaryCanBeTvLabel(sub), false);
  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(loaded.corporate.subsidiaries[0].kind, POST_HOUSE_KIND);
  const html = acquisitionsPanel(s, { acquisitionsSubTab: "owned", maDiligenceTarget: null }, helpers);
  assert.match(html, /Skywalker House/);
  assert.match(html, /Post-Production &amp; VFX House|Post-Production & VFX House/);
  assert.match(html, /Operating Divisions/);
});

test("in-house post house discounts editing, effects, and sound once and keeps full quality spend", () => {
  let baseline = fresh(77);
  const developed = developToPost(baseline, "Discount Cut");
  baseline = developed.s;
  const filmId = developed.filmId;
  const beforeQuality = JSON.parse(JSON.stringify(baseline));

  let withHouse = JSON.parse(JSON.stringify(beforeQuality));
  withHouse = command(withHouse, "createSubsidiary", { name: "ILM House", kind: POST_HOUSE_KIND });
  withHouse = command(withHouse, "createSubsidiary", { name: "Second House", kind: POST_HOUSE_KIND });
  assert.equal(operatingDivisionBenefits(withHouse).postSpendDiscount, 0.15);

  const noHouse = command(JSON.parse(JSON.stringify(beforeQuality)), "post", { id: filmId, ...POST_SPEND });
  const housed = command(withHouse, "post", { id: filmId, ...POST_SPEND });
  const baseFilm = noHouse.films.find((f) => f.id === filmId);
  const houseFilm = housed.films.find((f) => f.id === filmId);

  assert.equal(houseFilm.editing, 120);
  assert.equal(houseFilm.effects, 100);
  assert.equal(houseFilm.sound, 80);
  assert.equal(ledgerPaid(housed, filmId, "editing"), -discountedPostSpend(120, 0.15));
  assert.equal(ledgerPaid(housed, filmId, "effects"), -discountedPostSpend(100, 0.15));
  assert.equal(ledgerPaid(housed, filmId, "sound"), -discountedPostSpend(80, 0.15));
  assert.equal(ledgerPaid(housed, filmId, "testing"), -40);
  assert.equal(ledgerPaid(noHouse, filmId, "editing"), -120);
  assert.equal(houseFilm.quality, Math.min(100, (baseFilm.quality || 0) + 2));
  assert.ok(
    housed.ledger.some((row) => row[1] === "Outside post-production house rental"),
    "zero-facility studios still pay the outside post rental",
  );
});

test("automated skip-to-post uses the same in-house discount", () => {
  let s = fresh(91);
  s = command(s, "createSubsidiary", { name: "Skip House", kind: POST_HOUSE_KIND });
  const developed = developToPost(s, "Skip Cut");
  s = developed.s;
  s = command(s, "sbSkip", { id: developed.filmId });
  assert.equal(ledgerPaid(s, developed.filmId, "editing"), -102);
  assert.equal(ledgerPaid(s, developed.filmId, "effects"), -85);
  assert.equal(ledgerPaid(s, developed.filmId, "sound"), -68);
});

test("post house adds one capacity slot once, including with zero facilities", () => {
  let s = fresh();
  assert.equal(postCapacity(s), 1);
  s = command(s, "createSubsidiary", { name: "Capacity House", kind: POST_HOUSE_KIND });
  assert.equal(postCapacity(s), 2);
  s = command(s, "createSubsidiary", { name: "Capacity House Two", kind: POST_HOUSE_KIND });
  assert.equal(postCapacity(s), 2, "extra houses do not stack capacity");

  let first = developToPost(s, "First Finishing");
  s = first.s;
  s = command(s, "post", { id: first.filmId, ...POST_SPEND });
  assert.equal(s.films.find((f) => f.id === first.filmId).stage, "Finishing");

  let second = developToPost(s, "Second Finishing");
  s = second.s;
  s = command(s, "post", { id: second.filmId, ...POST_SPEND });
  assert.equal(s.films.find((f) => f.id === second.filmId).stage, "Finishing");

  const folded = s.corporate.subsidiaries.find((x) => x.name === "Capacity House");
  s = command(s, "foldSubsidiary", { subsidiaryId: folded.id });
  assert.equal(postCapacity(s), 2, "the remaining house still grants the slot");
  const last = s.corporate.subsidiaries.find((x) => x.name === "Capacity House Two");
  s = command(s, "divestSubsidiary", { subsidiaryId: last.id });
  assert.equal(postCapacity(s), 1);
  assert.equal(operatingDivisionBenefits(s).postCapacityBonus, 0);

  const bottlenecks = productionBottlenecks(s);
  assert.ok(Array.isArray(bottlenecks));
});

test("weekly outside-client revenue is modest, scales with diminishing returns, and reconciles", () => {
  let s = fresh();
  s = command(s, "createSubsidiary", { name: "Client House", kind: POST_HOUSE_KIND });
  const idle = postHouseWeeklyQuote(s);
  assert.equal(idle.net, 0, "a newly founded house with no facilities or finished films pays nothing yet");

  s = command(s, "buyRealEstate", { type: "post_facility" });
  const oneFacility = postHouseWeeklyQuote(s);
  s = command(s, "buyRealEstate", { type: "vfx_facility" });
  s = command(s, "buyRealEstate", { type: "recording_studio" });
  const threeFacilities = postHouseWeeklyQuote(s);
  assert.ok(oneFacility.net > 0);
  assert.ok(threeFacilities.net > oneFacility.net);
  assert.ok(threeFacilities.net - oneFacility.net < oneFacility.net, "facility revenue has diminishing returns");
  assert.ok(threeFacilities.net <= 32);
  assert.ok(threeFacilities.net > 6, "a house with facilities covers its weekly overhead");

  s = command(s, "advance", { weeks: 1 });
  const paid = (s.ledger || []).filter((row) => row[1] === POST_HOUSE_LEDGER_LABEL);
  const costs = (s.ledger || []).filter((row) => row[1] === POST_HOUSE_COST_LABEL);
  assert.equal(paid.length, 1);
  assert.equal(paid[0][2], threeFacilities.gross);
  assert.equal(costs.length, 1);
  assert.equal(costs[0][2], -threeFacilities.costs);
  const cls = classifyLedgerEntry(POST_HOUSE_LEDGER_LABEL, threeFacilities.gross);
  assert.equal(cls.section, "operatingRevenue");
  assert.equal(cls.bucket, "postHouseClients");
  const costCls = classifyLedgerEntry(POST_HOUSE_COST_LABEL, -threeFacilities.costs);
  assert.equal(costCls.section, "operatingExpense");

  const fin = computeAuthoritativeFinancials(s);
  const lines = incomeStatementRevenueLines(fin.incomeStatement);
  assert.equal(
    lines.reduce((n, row) => n + row.amount, 0),
    fin.incomeStatement.totalRevenue,
  );
  assert.ok(fin.incomeStatement.postHouseClientsRevenue >= threeFacilities.gross);
  assert.ok(lines.some((row) => row.key === "postHouseClientsRevenue"));

  s = command(s, "createSubsidiary", { name: "Client House Two", kind: POST_HOUSE_KIND });
  s = command(s, "advance", { weeks: 1 });
  const weekPays = (s.ledger || []).filter((row) => row[1] === POST_HOUSE_LEDGER_LABEL);
  assert.equal(weekPays.length, 2, "two houses still pay outside-client revenue once per week");
  assert.equal(weekPays[1][2], postHouseWeeklyQuote(s).gross);

  const last = s.corporate.subsidiaries.filter((x) => x.kind === POST_HOUSE_KIND && x.active !== false);
  for (const sub of last) s = command(s, "foldSubsidiary", { subsidiaryId: sub.id });
  const afterFoldCash = s.cash;
  s = command(s, "advance", { weeks: 1 });
  assert.equal(
    (s.ledger || []).filter((row) => row[1] === POST_HOUSE_LEDGER_LABEL).length,
    2,
    "folded houses stop outside-client revenue",
  );
  assert.ok(Number.isFinite(afterFoldCash));
});

test("post house display valuation uses client run-rate and in-house work, not facility book value", () => {
  let s = fresh();
  s = command(s, "createSubsidiary", { name: "Value House", kind: POST_HOUSE_KIND });
  const sub = s.corporate.subsidiaries[0];
  const floor = subsidiarySummary(s, sub);
  assert.equal(floor.valuation, 250);
  assert.equal(floor.displayValuation, 250);
  assert.ok(floor.valuationDriver);

  s = command(s, "buyRealEstate", { type: "post_facility" });
  const developed = developToPost(s, "Valued Cut");
  s = developed.s;
  s = command(s, "post", { id: developed.filmId, ...POST_SPEND });
  const grown = subsidiarySummary(s, s.corporate.subsidiaries[0]);
  const mechanics = operatingDivisionMechanics(s, POST_HOUSE_KIND);
  assert.ok(grown.displayValuation > 250);
  assert.match(grown.valuationDriver, /Outside client work/);
  assert.match(grown.valuationDriver, /film finished in-house/);
  assert.ok(mechanics.weeklyNet > 0);
  assert.equal(mechanics.filmsFinished, 1);
  assert.ok(!/book value|Owned lots/i.test(grown.valuationDriver));

  const quote = postHouseWeeklyQuote(s);
  assert.equal(
    mechanics.attributed,
    Math.round(quote.net * 52 * 3.5) + 90 + Math.round((s.corporate.postHouse.totalInHouseDiscount || 0) * 0.4),
  );
});

test("folding the house removes the post discount and quality bonus", () => {
  let s = fresh(55);
  s = command(s, "createSubsidiary", { name: "Temp House", kind: POST_HOUSE_KIND });
  const developed = developToPost(s, "After Fold");
  s = developed.s;
  const houseId = s.corporate.subsidiaries[0].id;
  s = command(s, "foldSubsidiary", { subsidiaryId: houseId });
  s = command(s, "post", { id: developed.filmId, ...POST_SPEND });
  assert.equal(ledgerPaid(s, developed.filmId, "editing"), -120);
  assert.equal(operatingDivisionBenefits(s).postQualityBonus, 0);
});
