// Real broadcast/cable networks and streaming services used as TV partners.
// Shared by the Television slate (tv.js) and IP Television Adaptation licenses (ip.js).
// Kept separate from tv.js so ip.js can use it without a circular import (tv.js imports ip.js).
import { STREAMING_PLATFORMS, platformLive, platformName, simYearMonth } from "./streamers.js";

// Legacy fictional TV partners from older builds. Kept only so existing saves
// that signed shows or syndication deals with them keep loading and displaying.
export const LEGACY_TV_PARTNERS = [
  "Prime Meridian Streaming",
  "Apex Network",
  "Starlight Cable",
  "GlobalStream",
  "Continental Broadcasting",
];

// Real broadcast & cable networks available as third-party TV partners.
// launch/end are { year, month }; end is exclusive (network folded or rebranded).
export const TV_LINEAR_NETWORKS = [
  { name: "NBC", kind: "Broadcast", launch: { year: 1939, month: 4 } },
  { name: "CBS", kind: "Broadcast", launch: { year: 1941, month: 7 } },
  { name: "ABC", kind: "Broadcast", launch: { year: 1948, month: 4 } },
  { name: "PBS", kind: "Broadcast", launch: { year: 1970, month: 10 } },
  { name: "FOX", kind: "Broadcast", launch: { year: 1986, month: 10 } },
  { name: "The WB", kind: "Broadcast", launch: { year: 1995, month: 1 }, end: { year: 2006, month: 9 } },
  { name: "UPN", kind: "Broadcast", launch: { year: 1995, month: 1 }, end: { year: 2006, month: 9 } },
  { name: "The CW", kind: "Broadcast", launch: { year: 2006, month: 9 } },
  { name: "HBO", kind: "Cable", launch: { year: 1972, month: 11 } },
  { name: "Showtime", kind: "Cable", launch: { year: 1976, month: 7 } },
  { name: "TBS", kind: "Cable", launch: { year: 1976, month: 12 } },
  { name: "Nickelodeon", kind: "Cable", launch: { year: 1979, month: 4 } },
  { name: "ESPN", kind: "Cable", launch: { year: 1979, month: 9 } },
  { name: "USA Network", kind: "Cable", launch: { year: 1980, month: 4 } },
  { name: "Bravo", kind: "Cable", launch: { year: 1980, month: 12 } },
  { name: "Disney Channel", kind: "Cable", launch: { year: 1983, month: 4 } },
  { name: "A&E", kind: "Cable", launch: { year: 1984, month: 2 } },
  { name: "AMC", kind: "Cable", launch: { year: 1984, month: 10 } },
  { name: "TNT", kind: "Cable", launch: { year: 1988, month: 10 } },
  { name: "Comedy Central", kind: "Cable", launch: { year: 1991, month: 4 } },
  { name: "Cartoon Network", kind: "Cable", launch: { year: 1992, month: 10 } },
  {
    name: "Sci-Fi Channel",
    kind: "Cable",
    launch: { year: 1992, month: 9 },
    rebrands: [{ year: 2009, month: 7, name: "Syfy" }],
  },
  { name: "FX", kind: "Cable", launch: { year: 1994, month: 6 } },
  { name: "Starz", kind: "Cable", launch: { year: 1994, month: 2 } },
  { name: "Adult Swim", kind: "Cable", launch: { year: 2001, month: 9 } },
];

// Real streaming services that license third-party TV but are not part of the
// subscriber simulation in streamers.js.
export const TV_EXTRA_STREAMERS = [
  { id: "crunchyroll", name: "Crunchyroll", launch: { year: 2006, month: 5 } },
  { id: "tubi", name: "Tubi", launch: { year: 2014, month: 4 } },
];

const ymKey = (d) => d.year * 12 + ((d.month || 1) - 1);

function linearName(n, key) {
  let name = n.name;
  for (const r of n.rebrands || []) if (key >= ymKey(r)) name = r.name;
  return name;
}

function linearLive(n, key) {
  return key >= ymKey(n.launch) && (!n.end || key < ymKey(n.end));
}

// Real broadcast/cable networks on air at the current simulated date.
export function tvLinearPartners(s) {
  const { year, month } = simYearMonth(s);
  const key = ymKey({ year, month });
  const live = TV_LINEAR_NETWORKS.filter((n) => linearLive(n, key)).map((n) => linearName(n, key));
  // Pre-television eras: offer the earliest real networks rather than an empty list.
  return live.length ? live : TV_LINEAR_NETWORKS.filter((n) => !n.end && ymKey(n.launch) <= ymKey({ year: 1948, month: 12 })).map((n) => n.name);
}

// Real streaming services live at the current simulated date, tied to the same
// platform catalog (and era rebrands) used by the streaming simulation.
export function tvStreamingPartners(s) {
  const { year, month } = simYearMonth(s);
  const key = ymKey({ year, month });
  const live = [
    ...STREAMING_PLATFORMS.filter((p) => platformLive(p, year, month)).map((p) => ({
      name: platformName(p, year, month),
      at: ymKey(p.launch),
    })),
    ...TV_EXTRA_STREAMERS.filter((p) => key >= ymKey(p.launch)).map((p) => ({ name: p.name, at: ymKey(p.launch) })),
  ]
    .sort((a, b) => a.at - b.at)
    .map((p) => p.name);
  return [...new Set(live)];
}

// Third-Party Partner choices for a Distribution type.
// Broadcast/Cable -> real broadcast & cable networks.
// Third-Party License -> real streaming services (real networks before streaming existed).
// Own Streaming -> the player's own service when launched.
export function tvPartnerOptions(s, distribution) {
  if (distribution === "Own Streaming" && s?.empire?.service?.name) return [s.empire.service.name];
  if (distribution === "Broadcast/Cable") return tvLinearPartners(s);
  const streaming = tvStreamingPartners(s);
  return streaming.length ? streaming : tvLinearPartners(s);
}

// Every real partner name (any era), used to detect cross-type mismatches.
// Lazy: calendar.js -> streamers.js -> world.js -> calendar.js -> tv.js can evaluate
// tv.js while streamers.js is still initializing, so don't read its exports at load time.
let allStreamingNames = null;
function streamingNames() {
  if (!allStreamingNames) {
    allStreamingNames = new Set([
      ...STREAMING_PLATFORMS.flatMap((p) => [p.name, ...(p.rebrands || []).map((r) => r.name)]),
      ...TV_EXTRA_STREAMERS.map((p) => p.name),
    ]);
  }
  return allStreamingNames;
}
const ALL_LINEAR_NAMES = new Set(TV_LINEAR_NETWORKS.flatMap((n) => [n.name, ...(n.rebrands || []).map((r) => r.name)]));

export function defaultTvPartner(s, distribution) {
  return tvPartnerOptions(s, distribution)[0];
}

// Resolve the partner stored on a season. Blank -> default real partner for the
// distribution. A real partner of the wrong type (e.g. Netflix on Broadcast/Cable)
// -> default for that distribution. Legacy fictional names and custom names are
// preserved so older saves and deals keep working.
export function resolveTvPartner(s, distribution, raw) {
  if (distribution === "Own Streaming" && s?.empire?.service?.name) return s.empire.service.name;
  const requested = String(raw || "").trim();
  if (!requested) return defaultTvPartner(s, distribution);
  if (distribution === "Broadcast/Cable" && streamingNames().has(requested)) return defaultTvPartner(s, distribution);
  if (
    (distribution === "Third-Party License" || distribution === "Own Streaming") &&
    ALL_LINEAR_NAMES.has(requested) &&
    tvStreamingPartners(s).length
  ) {
    return defaultTvPartner(s, distribution);
  }
  return requested;
}

// Flat list of real partners (current names), computed on demand for the same reason.
export function allTvPartnerNames() {
  return [
    ...STREAMING_PLATFORMS.map((p) => (p.rebrands?.length ? p.rebrands[p.rebrands.length - 1].name : p.name)),
    ...TV_EXTRA_STREAMERS.map((p) => p.name),
    ...TV_LINEAR_NETWORKS.filter((n) => !n.end).map((n) => (n.rebrands?.length ? n.rebrands[n.rebrands.length - 1].name : n.name)),
  ];
}

// Legacy fictional default partner for IP Television Adaptation licenses.
export const LEGACY_IP_TV_PARTNER = "Prime Meridian Television";

// Real partners that license TV adaptations at the current simulated date:
// real streaming services plus real broadcast/cable networks on air.
export function ipTvAdaptationPartners(s) {
  return [...new Set([...tvStreamingPartners(s), ...tvLinearPartners(s)])];
}

// Era-accurate default licensee for an IP Television Adaptation deal.
// Prefers a major real streamer once streaming exists, otherwise a major real
// network; varies deterministically by IP so deals aren't all with one buyer.
const PREFERRED_STREAMERS = ["Netflix", "Prime Video", "Hulu", "Max", "HBO Max", "Disney+", "Apple TV+", "Paramount+", "Peacock"];
const PREFERRED_NETWORKS = ["HBO", "NBC", "FX", "CBS", "ABC", "AMC", "Showtime", "FOX"];
export function defaultIpTvPartner(s, seed = "") {
  const streaming = tvStreamingPartners(s);
  const pool = (streaming.length ? PREFERRED_STREAMERS.filter((n) => streaming.includes(n)) : PREFERRED_NETWORKS.filter((n) => tvLinearPartners(s).includes(n)));
  const choices = pool.length ? pool : ipTvAdaptationPartners(s);
  let h = 0;
  for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return choices[h % choices.length];
}
