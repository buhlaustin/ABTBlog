import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { IP_CATEGORIES, initIpPortfolio, quoteIpLicense } from "../work/studio-empire/ip.js";
import {
  LEGACY_IP_TV_PARTNER,
  ipTvAdaptationPartners,
  tvLinearPartners,
  tvStreamingPartners,
  tvPartnerOptions,
} from "../work/studio-empire/tv-partners.js";
import { tvPartnerOptions as tvPartnerOptionsFromTv } from "../work/studio-empire/tv.js";

const act = (s, a, d = {}) => Object.assign(s, command(s, a, d));
const step = (s, n = 1) => Object.assign(s, command(s, "advance", { weeks: n }));
const roundTrip = (s) => migrate(JSON.parse(JSON.stringify(s)));

function fresh(year = 2026) {
  const s = create({ studio: "IP Partner Pictures", producer: "Austin Buhl", level: "1", cash: "200000", seed: 91, year });
  act(s, "commissionOriginalIp", { title: "Chronicles of Aether", genre: "Sci-Fi", budget: 800 });
  return s;
}
const ipOf = (s) => initIpPortfolio(s).entries.find((e) => e.title === "Chronicles of Aether");
const tvDeals = (s) => ipOf(s).licenses.filter((l) => l.category === "television");

test("IP Television Adaptation partners come from the shared real TV partner helpers", () => {
  const s = fresh(2026);
  assert.equal(tvPartnerOptionsFromTv, tvPartnerOptions, "tv.js re-exports the shared helpers");
  const pool = ipTvAdaptationPartners(s);
  for (const n of ["Netflix", "Prime Video", "Apple TV+", "Max", "HBO", "NBC", "FX"]) assert.ok(pool.includes(n), "pool has " + n);
  for (const legacy of ["Prime Meridian Television", "Prime Meridian Streaming", "Continental Broadcasting", "Apex Network", "Starlight Cable", "GlobalStream"]) {
    assert.ok(!pool.includes(legacy), "fictional partner in pool: " + legacy);
  }
  const q = quoteIpLicense(s, ipOf(s), "television");
  assert.ok(pool.includes(q.partner), "quote partner is real: " + q.partner);
  assert.equal(IP_CATEGORIES.television.label, "Television Adaptations");
});

test("Television Adaptation licenses default to era-accurate real networks/streamers", () => {
  let s = fresh(2026);
  act(s, "licenseIpDeal", { ipId: ipOf(s).id, category: "television", termWeeks: 104 });
  const deal = tvDeals(s)[0];
  assert.notEqual(deal.partner, LEGACY_IP_TV_PARTNER);
  assert.ok(ipTvAdaptationPartners(s).includes(deal.partner), "2026 default is real: " + deal.partner);
  assert.ok(tvStreamingPartners(s).includes(deal.partner), "streaming era defaults to a real streamer");

  // Pre-streaming era defaults to a real broadcast/cable network.
  let old = fresh(1998);
  act(old, "licenseIpDeal", { ipId: ipOf(old).id, category: "television", termWeeks: 104 });
  const oldDeal = tvDeals(old)[0];
  assert.ok(tvLinearPartners(old).includes(oldDeal.partner), "1998 default is a real network: " + oldDeal.partner);

  // Explicitly submitting the legacy fictional default is swapped for a real partner.
  let legacySubmit = fresh(2026);
  act(legacySubmit, "licenseIpDeal", { ipId: ipOf(legacySubmit).id, category: "television", partner: "Prime Meridian Television" });
  assert.notEqual(tvDeals(legacySubmit)[0].partner, LEGACY_IP_TV_PARTNER);
  assert.ok(ipTvAdaptationPartners(legacySubmit).includes(tvDeals(legacySubmit)[0].partner));

  // A chosen real partner is kept.
  let chosen = fresh(2026);
  act(chosen, "licenseIpDeal", { ipId: ipOf(chosen).id, category: "television", partner: "HBO" });
  assert.equal(tvDeals(chosen)[0].partner, "HBO");

  // Other categories keep their own defaults.
  act(chosen, "licenseIpDeal", { ipId: ipOf(chosen).id, category: "video_game" });
  assert.equal(ipOf(chosen).licenses.find((l) => l.category === "video_game").partner, IP_CATEGORIES.video_game.defaultPartner);

  step(s, 20);
  const loaded = roundTrip(s);
  assert.equal(tvDeals(loaded)[0].partner, deal.partner);
  step(loaded, 4);
});

test("Older saves with Prime Meridian Television IP licenses still load and tick", () => {
  let s = fresh(2026);
  act(s, "licenseIpDeal", { ipId: ipOf(s).id, category: "television", partner: "HBO", exclusive: false });
  tvDeals(s)[0].partner = "Prime Meridian Television";
  const loaded = roundTrip(s);
  assert.equal(tvDeals(loaded)[0].partner, "Prime Meridian Television");
  step(loaded, 60);
  assert.equal(tvDeals(loaded)[0].partner, "Prime Meridian Television");
});
