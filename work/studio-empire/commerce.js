import { competition } from "./network.js";
import { acquiredLibraryFilms } from "./acquired-library.js";
import { castPopularity } from "./casting.js";
import { skill } from "./empire.js";
import { story } from "./coverage.js";
import { publish } from "./editor.js";
import { check, clamp, num, news, roll, sum } from "./world.js";
import { eraConditions } from "./production.js";
import { FYC_FOCUSES, filmUniverse, getUniverse } from "./universes.js";
import { playerMarketingFraction } from "./corporate.js";
import { canCollectChannel } from "./festival.js";
import { canonicalAudience } from "./audience.js";
import { processAutoLicensingWeek } from "./qol.js";
import { isHomeEntertainmentChannel, novuxProductionModifiers } from "./novux.js";
import {
  discountedMarketingSpend,
  boostedTrailerViews,
  boostedSocialEngagement,
  boostedHomeEntertainmentIncome,
} from "./operating-division-benefits.js";
export const media = [
  "Teaser trailer",
  "Official trailer",
  "TV advertising",
  "Super Bowl",
  "Digital ads",
  "Social media",
  "Outdoor",
  "Press tour",
  "Cast interviews",
  "Convention appearance",
  "Premiere",
  "Advance screening",
  "Awards campaign",
];
export const channels = [
  "Exclusive streaming",
  "Shared streaming",
  "Digital rental",
  "Digital purchase",
  "Physical media",
  "International",
  "Merchandise",
  "Airline & hotel",
];
export const heat = (f) =>
  (f.buzz || 0) +
  (f.anticipation || 0) * 0.5 +
  (f.tickets || 0) * 0.35 +
  ((f.confidence ?? 50) - 50) * 0.6;
export function value(s, f) {
  const age = Math.max(0, s.week - (f.release ?? s.week));
  const renewal = (f.brands || []).some((i) =>
    s.films.some(
      (x) =>
        x !== f &&
        x.brands?.includes(i) &&
        x.audienceScore > 65 &&
        s.week - x.release < 26,
    ),
  );
  const totalGross = Math.max(0, (f.dom || 0) + (f.int || 0));
  const grossValue =
    totalGross > 0
      ? Math.pow(totalGross, 0.82) * 0.62 + Math.sqrt(totalGross) * 0.45
      : 0;
  const qualityMultiplier =
    0.72 +
    (f.audienceScore || 50) * 0.004 +
    (f.critics || 50) * 0.003 +
    Math.min(0.35, (f.honors || 0) * 0.08 + (f.nods || 0) * 0.015);
  const brandBonus = sum(
    f.brands || [],
    (i) => (s.brands[i]?.recognition || 0) * 4,
  );
  const era = eraConditions(s);
  return Math.max(
    40,
    Math.round(
      ((80 + grossValue + brandBonus) *
        qualityMultiplier *
        (renewal ? 1.45 : 1) *
        (0.7 + 0.3 * era.streamingShare)) /
        (1 + age / 156),
    ),
  );
}
export function ownStreamingServiceActive(s) {
  const service = s?.empire?.service;
  return Boolean(service) && (s.week || 0) >= (service.launch || 0);
}
function isStreamingChannel(channel) {
  return String(channel || "").includes("streaming");
}
export function blocked(s, f, channel) {
  return (
    (ownStreamingServiceActive(s) && isStreamingChannel(channel)) ||
    (f.onAir != null &&
      isStreamingChannel(channel) &&
      (channel === channels[0] || f.exclusiveHome)) ||
    s.week < f.legacyUntil ||
    (f.deals || []).some(
      (d) =>
        d.end > s.week &&
        (d.channel === channel ||
          (isStreamingChannel(d.channel) &&
            isStreamingChannel(channel) &&
            (d.exclusive || channel === channels[0]))),
    )
  );
}
export function pruneOwnServiceStreamingOffers(s) {
  if (!ownStreamingServiceActive(s)) return;
  for (const f of [...(s.films || []), ...acquiredLibraryFilms(s)]) {
    if (!f?.offers?.length) continue;
    f.offers = f.offers.filter((o) => o && !isStreamingChannel(o.channel));
  }
}
export function offers(s, f) {
  f.offers = channels
    .map((channel, i) => ({
      channel,
      buyer:
        (i < 2
          ? competition(s)[(f.id + i) % Math.max(1, competition(s).length)]
              ?.name
          : null) ??
        [
          "Beam",
          "Cloud Nine",
          "Watchbox",
          "Home Play",
          "Reel Disc",
          "Terra",
          "Toyworks",
          "Sky Suites",
        ][i],
      region: i === 5 ? "Overseas" : i < 2 ? "Worldwide" : "Domestic",
      exclusive: i === 0,
      duration: i === 0 ? 52 : 26,
      upfront: (() => {
        const channel = [
          "Exclusive streaming",
          "Shared streaming",
          "Digital rental",
          "Digital purchase",
          "Physical media",
          "International",
          "Merchandise",
          "Airline & hotel",
        ][i];
        const base = Math.round(
          (value(s, f) *
            (1 + 0.07 * skill(s, "Distribution")) *
            (i === 0 ? 1.5 : i === 1 ? 0.8 : 0.25) *
            (85 + roll(s, 31))) /
            100 *
            (i < 2
              ? 1 + (novuxProductionModifiers(s, f).streamRevLift || 0)
              : isHomeEntertainmentChannel(channel)
                ? 1 + (novuxProductionModifiers(s, f).homeRevLift || 0)
                : 1),
        );
        return isHomeEntertainmentChannel(channel) ? boostedHomeEntertainmentIncome(s, base) : base;
      })(),
      royalty: i % 3 === 0 ? 0 : 4 + roll(s, 6),
    }))
    .filter(
      (o) =>
        !blocked(s, f, o.channel) &&
        canCollectChannel(f, o.channel),
    );
}
export function commerce(s, f, a, d, pay) {
  if (a === "spot") {
    check(f?.stage === "Scheduled" && media.includes(d.kind));
    const week = f.release - num(d.before, 0, f.left - 1),
      cost = num(d.cost, d.kind === "Super Bowl" ? 500 : 10);
    check(
      d.kind !== "Super Bowl" || week % 52 === 5,
      "Super Bowl runs in week 6",
    );
    check(
      d.kind !== "Convention appearance" || [14, 28, 40].includes(week % 52),
      "Choose a convention week",
    );
    const target = canonicalAudience(d.target);
    check(target, "Choose Adults, Teens, or Families");
    const playerCost = discountedMarketingSpend(
      s,
      Math.max(1, Math.round(cost * playerMarketingFraction(f))),
    );
    pay(s, f, d.kind, -playerCost);
    const channelScale =
      d.kind === "Super Bowl"
        ? { ref: 7500, cap: 92, bonus: 18 }
        : ["Official trailer", "TV advertising"].includes(d.kind)
          ? { ref: 10000, cap: 88, bonus: 4 }
          : [
                "Teaser trailer",
                "Digital ads",
                "Outdoor",
                "Convention appearance",
              ].includes(d.kind)
            ? { ref: 8000, cap: 76, bonus: 2 }
            : { ref: 6000, cap: 68, bonus: 0 };
    const spendCurve = 1 - Math.exp(-cost / channelScale.ref);
    const reach = clamp(
      Math.round(
        Math.min(
          channelScale.cap,
          channelScale.bonus + channelScale.cap * Math.pow(spendCurve, 0.72),
        ),
      ),
    );
    const weeksBefore = Math.max(0, f.release - week);
    const earlyThreshold = d.kind === "Teaser trailer" ? 18 : d.kind === "Convention appearance" ? 20 : 10;
    const timingFactor =
      weeksBefore > earlyThreshold
        ? Math.max(0.45, 1 - (weeksBefore - earlyThreshold) * 0.045)
        : 1;
    const timingNote =
      weeksBefore === 0
        ? "Release week"
        : weeksBefore > earlyThreshold
          ? "Too early — decayed"
          : "Optimal window";
    const existingSpots = (f.spots || []).length;
    const mixFactor = 1 / Math.sqrt(1 + existingSpots * 0.35);
    const gain = Math.max(
      1,
      Math.min(28, Math.round(reach * 0.28 * mixFactor * timingFactor)),
    );
    const fycFocus =
      d.kind === "Awards campaign" && FYC_FOCUSES.includes(d.fycFocus)
        ? d.fycFocus
        : d.kind === "Awards campaign"
          ? "General"
          : undefined;
    (f.spots ??= []).push({
      kind: d.kind,
      week,
      cost,
      paid: s.rules?.freeAds ? 0 : cost,
      target,
      reach,
      gain,
      timingFactor: Math.round(timingFactor * 100) / 100,
      timingNote,
      ...(fycFocus ? { fycFocus } : {}),
    });
    return true;
  }
  if (!["accept", "reject", "counter"].includes(a)) return false;
  const o = f?.offers?.[d.index];
  check(
    o && f.stage === "Library" && !blocked(s, f, o.channel),
    "Rights unavailable",
  );
  if (a === "counter") {
    check(!o.countered);
    o.countered = true;
    if (roll(s, 100) < 55 + s.rep * 0.25) {
      o.upfront = Math.ceil(o.upfront * 1.3);
      return true;
    }
    news(s, o.buyer + " walks away from " + f.title);
  }
  f.offers.splice(+d.index, 1);
  if (a === "accept") {
    const buyer = competition(s).find((x) => x.name === o.buyer);
    if (buyer)
      (buyer.leases ??= []).push({
        title: f.title,
        end: s.week + o.duration,
        shared: !o.exclusive,
      });
    (f.deals ??= []).push({ ...o, start: s.week, end: s.week + o.duration });
    pay(s, f, o.channel + " · " + o.buyer, o.upfront);
    f.offers = f.offers.filter((x) => !blocked(s, f, x.channel));
    news(s, o.buyer + " licenses " + f.title + " · " + o.channel);
  }
  return true;
}
export function commerceWeek(s, f, pay, opts = {}) {
  if (f.stage === "Library" || (f.stage === "In theaters" && f.activeReRelease != null)) {
    if (ownStreamingServiceActive(s) && f.offers?.length)
      f.offers = f.offers.filter((o) => o && !isStreamingChannel(o.channel));
    if (
      s.week === f.license ||
      s.week % 26 === 0 ||
      f.deals?.some((x) => x.end === s.week)
    )
      offers(s, f);
    for (const o of f.deals || [])
      if (s.week < o.end && (s.week - o.start) % 4 === 0)
        pay(
          s,
          f,
          o.channel + " royalties",
          (() => {
            const royalty = Math.round(
              ((value(s, f) * o.royalty) / 400) *
                (String(o.channel).includes("streaming")
                  ? 1 + (novuxProductionModifiers(s, f).streamRevLift || 0)
                  : isHomeEntertainmentChannel(o.channel)
                    ? 1 + (novuxProductionModifiers(s, f).homeRevLift || 0)
                    : 1),
            );
            return isHomeEntertainmentChannel(o.channel)
              ? boostedHomeEntertainmentIncome(s, royalty)
              : royalty;
          })(),
        );
    // Acquired subsidiary catalogs already earn "Subsidiary catalog" revenue quarterly.
    if (!opts.acquiredCatalog && (s.week - f.release) % 13 === 0)
      pay(s, f, "Catalogue residuals", Math.floor(value(s, f) / 80));
    processAutoLicensingWeek(s, f, pay);
    if (opts.acquiredCatalog) f.offersSeeded = true;
    return;
  }
  if (f.stage !== "Scheduled") return;
  const weeksToRelease = Math.max(0, (f.release ?? s.week) - s.week);
  // Premature campaigns decay faster when buzz builds far ahead of release.
  f.buzz = clamp((f.buzz || 0) * (weeksToRelease > 12 ? 0.88 : 0.94));
  for (const x of f.spots || [])
    if (x.week === s.week) {
      const repeats = f.spots.filter(
        (y) => y.kind === x.kind && y.response != null,
      ).length;
      const fame = castPopularity(s, f) / 2;
      const appeal = sum(f.brands, (i) => s.brands[i].recognition / 12);
      x.response = clamp(
        roll(s, 76) +
          f.quality * 0.12 +
          fame * 0.13 +
          appeal +
          x.reach * 0.2 -
          (f.anticipation || 0) * 0.16 +
          (canonicalAudience(x.target) &&
          canonicalAudience(x.target) === canonicalAudience(f.audience)
            ? 7
            : -4) +
          (["Action", "Fantasy"].includes(f.genre) ? 5 : 0) +
          (f.reshoots ? 3 : 0),
      );
      const lift =
        (x.gain / Math.sqrt(1 + repeats)) * (f.release === s.week ? 0.4 : 1);
      const u = getUniverse(s, filmUniverse(s, f));
      const uniBoost = u ? (u.recognition || 0) * 0.08 : 0;
      if (x.kind.includes("trailer")) {
        f.trailer = x.response;
        const viewsM = boostedTrailerViews(
          s,
          Math.max(
            0.5,
            Math.round(
              ((x.reach * 0.35 + fame * 0.3 + appeal * 1.4 + uniBoost) *
                (0.6 + x.response / 120)) * 10,
            ) / 10,
          ),
        );
        x.trailerViews = viewsM;
        f.trailerViews = Math.round(((f.trailerViews || 0) + viewsM) * 10) / 10;
      }
      if (x.kind.includes("trailer") || x.kind === "Social media" || x.kind === "Super Bowl" || x.kind === "Convention appearance") {
        const social = boostedSocialEngagement(
          s,
          clamp(Math.round(x.response * 0.55 + x.reach * 0.35 + uniBoost)),
        );
        x.socialEngagement = social;
        f.socialEngagement = clamp(
          Math.round(((f.socialEngagement || 0) * 0.45) + social * 0.65),
        );
      }
      if (x.kind === "Awards campaign") {
        f.campaign = (f.campaign || 0) + x.cost;
        f.fycSpend = (f.fycSpend || 0) + x.cost;
        if (x.fycFocus) f.fycFocus = x.fycFocus;
      }
      f.buzz = clamp(f.buzz + lift);
      f.awareness = clamp(f.awareness + lift);
      f.confidence = clamp((f.confidence ?? 50) + (x.response - 50) / 5);
      f.anticipation = clamp((f.anticipation || 0) + (lift * x.response) / 50);
      f.tickets = clamp((f.anticipation * f.awareness) / 100);
      if (weeksToRelease <= 6) {
        const preSales = Math.round(
          ((f.tickets || 0) * 18 + (f.trailerViews || 0) * 45 + (f.socialEngagement || 0) * 12) *
            (f.kind === "Crossover" ? 1.25 : 1),
        );
        f.advanceTickets = Math.max(f.advanceTickets || 0, preSales);
      }
      if (x.kind.includes("trailer") && x.response >= 65)
        publish(
          s,
          story(
            s,
            f,
            "Industry Events",
            "trailer",
            65,
            [
              "“" + f.title + "” trailer finds a receptive audience",
              s.studio + " previews “" + f.title + "” ahead of release",
            ],
            [
              x.kind +
                " reactions reached " +
                x.response +
                "/100 for the " +
                f.genre.toLowerCase() +
                " film.",
            ],
            { source: "trailer/" + f.id + "/" + x.kind },
          ),
        );
      news(s, f.title + " · " + x.kind + " reception " + x.response + "/100");
    }
  if (weeksToRelease <= 6 && weeksToRelease > 0 && ((f.anticipation || 0) > 0 || (f.awareness || 0) > 0)) {
    f.tickets = clamp(Math.max(f.tickets || 0, ((f.anticipation || 0) * (f.awareness || 0)) / 100));
    const weeklyPre = Math.round(
      ((f.tickets || 0) * 14 + (f.trailerViews || 0) * 30 + (f.socialEngagement || 0) * 10) *
        (f.kind === "Crossover" ? 1.25 : 1),
    );
    f.advanceTickets = Math.max(f.advanceTickets || 0, weeklyPre);
  }
}

// Acquired subsidiary catalog titles get their first licensing offers as soon as the
// player opens Film Licensing or a week passes, instead of waiting for the 26-week refresh.
export function seedAcquiredLibraryOffers(s) {
  pruneOwnServiceStreamingOffers(s);
  for (const f of acquiredLibraryFilms(s)) {
    if (f.offersSeeded) continue;
    f.offersSeeded = true;
    if (!f.offers?.length) offers(s, f);
  }
}
