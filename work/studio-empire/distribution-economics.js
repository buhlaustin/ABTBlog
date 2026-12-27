// Partner economics, per-film bookings, and agreement outlook.
// Dollar amounts follow the studio ledger: $K ($1M = 1_000).

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const roundShare = (n) => Math.round(clamp(n, 0, 1) * 1000) / 1000;

export const BOOKING_PAGE_SIZE = 10;
export const ECONOMICS_VERSION = 2;

export function eraDomesticFilmRental(year) {
  if (year < 1960) return 0.5;
  if (year < 1980) return 0.52;
  if (year < 2000) return 0.54;
  if (year < 2012) return 0.55;
  if (year < 2020) return 0.57;
  return 0.55;
}

export function eraInternationalFilmRental(year) {
  if (year < 1960) return 0.44;
  if (year < 1980) return 0.46;
  if (year < 2000) return 0.48;
  if (year < 2012) return 0.49;
  if (year < 2020) return 0.51;
  return 0.5;
}

export function territoryMix(territories = []) {
  const list = territories || [];
  const domestic = list.includes("domestic") || list.includes("canada");
  const international = list.some((t) => t !== "domestic" && t !== "canada");
  if (domestic && international) return "both";
  if (international) return "international";
  return "domestic";
}

export function chainLeverageAdjust(screens = 0) {
  if (screens >= 6000) return -0.03;
  if (screens >= 3000) return -0.02;
  if (screens >= 1200) return -0.01;
  if (screens <= 400) return 0.02;
  return 0;
}

export function exhibitorFilmRental(year, territories, screens, shareBias = 0) {
  const mix = territoryMix(territories);
  const leverage = chainLeverageAdjust(screens) + (shareBias || 0);
  const domestic = clamp(eraDomesticFilmRental(year) + leverage, 0.5, 0.6);
  const international = clamp(eraInternationalFilmRental(year) + leverage, 0.44, 0.54);
  if (mix === "international") return roundShare(international);
  if (mix === "both") return roundShare(domestic * 0.55 + international * 0.45);
  return roundShare(domestic);
}

export function distributorServiceTier(dist) {
  const screens = (dist?.domesticScreens || dist?.screens || 0) + (dist?.internationalScreens || 0);
  if ((dist?.fee || 0) >= 18 || screens >= 8000) return "full-service";
  if (screens >= 2500) return "wide";
  return "rent-a-system";
}

export function distributorFeeRate(dist) {
  if (dist?.fee != null) {
    const n = Number(dist.fee);
    return n > 1 ? n / 100 : n;
  }
  const tier = distributorServiceTier(dist);
  if (tier === "full-service") return 0.22;
  if (tier === "wide") return 0.18;
  return 0.15;
}

export function contractualScreenGuarantee(capacity, { limitedCircuit = false, distributor = false } = {}) {
  const cap = Math.max(0, Math.round(capacity || 0));
  if (!cap) return 0;
  if (distributor) {
    const typical = typicalWideScreens(cap, { distributor: true });
    return Math.max(1, Math.min(cap, Math.round(typical * 0.7)));
  }
  const rate = limitedCircuit || cap < 800 ? 0.38 : cap < 2000 ? 0.26 : cap < 5000 ? 0.2 : 0.16;
  return Math.max(1, Math.min(cap, Math.round(cap * rate)));
}

export function typicalWideScreens(capacity, { distributor = false } = {}) {
  const cap = Math.max(0, Math.round(capacity || 0));
  if (!cap) return 0;
  const rate = distributor ? 0.9 : cap >= 5000 ? 0.42 : cap >= 2000 ? 0.5 : 0.62;
  return Math.max(1, Math.min(cap, Math.round(cap * rate)));
}

export function splitTerritoryCapacity(total, territories = []) {
  const cap = Math.max(0, Math.round(total || 0));
  const mix = territoryMix(territories);
  if (mix === "domestic") return { domestic: cap, international: 0 };
  if (mix === "international") return { domestic: 0, international: cap };
  const domestic = Math.max(1, Math.round(cap * 0.42));
  return { domestic, international: Math.max(0, cap - domestic) };
}

export function exhibitorEconomics(chainOrChains, year = 2016) {
  const chains = (Array.isArray(chainOrChains) ? chainOrChains : [chainOrChains]).filter(Boolean);
  if (!chains.length) {
    const filmRental = exhibitorFilmRental(year, ["domestic"], 2000, 0);
    return packTerms({
      year,
      kind: "exhibition",
      filmRentalShare: filmRental,
      distributionFee: 0,
      networkCapacity: 3000,
      networkDomesticCapacity: 3000,
      networkInternationalCapacity: 0,
      territories: ["domestic"],
      bookingNoticeWeeks: 8,
    });
  }
  const screens = chains.reduce((n, c) => n + (c.screens || 0), 0);
  const territories = [...new Set(chains.flatMap((c) => c.territories || []))];
  const weight = screens || 1;
  const filmRentalShare =
    chains.reduce((n, c) => {
      const bias = ((c.studioShare || 0.45) - 0.45) * 0.8;
      return n + exhibitorFilmRental(year, c.territories, c.screens, bias) * (c.screens || 0);
    }, 0) / weight;
  const caps = chains.reduce(
    (acc, c) => {
      const split = splitTerritoryCapacity(c.screens, c.territories);
      acc.domestic += split.domestic;
      acc.international += split.international;
      return acc;
    },
    { domestic: 0, international: 0 },
  );
  const bookingNoticeWeeks = Math.max(...chains.map((c) => c.bookingNoticeWeeks || 0), 0);
  return packTerms({
    year,
    kind: "exhibition",
    filmRentalShare: roundShare(filmRentalShare),
    distributionFee: 0,
    networkCapacity: screens,
    networkDomesticCapacity: caps.domestic,
    networkInternationalCapacity: caps.international,
    territories,
    bookingNoticeWeeks,
  });
}

export function distributorEconomics(dist, year = 2016) {
  const territories = dist?.territories || ["domestic", "international"];
  const mix = territoryMix(territories);
  const domesticCap = dist?.domesticScreens || (mix === "international" ? 0 : dist?.screens || 3000);
  const internationalCap =
    dist?.internationalScreens ??
    (mix === "domestic" ? 0 : Math.round((dist?.screens || 3000) * (mix === "both" ? 2.4 : 1)));
  const filmRentalShare =
    mix === "international"
      ? eraInternationalFilmRental(year)
      : mix === "both"
        ? roundShare(eraDomesticFilmRental(year) * 0.58 + eraInternationalFilmRental(year) * 0.42)
        : eraDomesticFilmRental(year);
  return packTerms({
    year,
    kind: "third-party",
    filmRentalShare: roundShare(filmRentalShare),
    distributionFee: distributorFeeRate(dist),
    networkCapacity: domesticCap + internationalCap,
    networkDomesticCapacity: domesticCap,
    networkInternationalCapacity: internationalCap,
    territories,
    bookingNoticeWeeks: dist?.bookingNoticeWeeks ?? 6,
    distributor: true,
    serviceTier: distributorServiceTier({ ...dist, domesticScreens: domesticCap, internationalScreens: internationalCap }),
  });
}

function packTerms({
  year,
  kind,
  filmRentalShare,
  distributionFee,
  networkCapacity,
  networkDomesticCapacity,
  networkInternationalCapacity,
  territories,
  bookingNoticeWeeks,
  distributor = false,
  serviceTier = null,
}) {
  const guaranteedDomesticScreens = contractualScreenGuarantee(networkDomesticCapacity, {
    limitedCircuit: networkDomesticCapacity > 0 && networkDomesticCapacity < 800,
    distributor,
  });
  const guaranteedInternationalScreens = contractualScreenGuarantee(networkInternationalCapacity, {
    limitedCircuit: networkInternationalCapacity > 0 && networkInternationalCapacity < 800,
    distributor,
  });
  const typicalDomesticScreens = typicalWideScreens(networkDomesticCapacity, { distributor });
  const typicalInternationalScreens = typicalWideScreens(networkInternationalCapacity, { distributor });
  const guaranteedScreens = Math.max(1, guaranteedDomesticScreens + guaranteedInternationalScreens);
  const typicalScreens = Math.max(1, typicalDomesticScreens + typicalInternationalScreens);
  const exhibitorShare = roundShare(1 - filmRentalShare);
  const netStudioShare = roundShare(filmRentalShare * (1 - (distributionFee || 0)));
  return {
    economicsVersion: ECONOMICS_VERSION,
    year,
    kind,
    studioShare: netStudioShare,
    netStudioShare,
    filmRentalShare: roundShare(filmRentalShare),
    exhibitorShare,
    distributionFee: roundShare(distributionFee || 0),
    guaranteedScreens,
    guaranteedDomesticScreens: Math.max(networkDomesticCapacity ? 1 : 0, guaranteedDomesticScreens),
    guaranteedInternationalScreens,
    guaranteedTheaters: Math.max(1, Math.round(guaranteedScreens / (distributor ? 1.35 : 3.2))),
    typicalDomesticScreens,
    typicalInternationalScreens,
    typicalScreens,
    networkCapacity,
    networkDomesticCapacity,
    networkInternationalCapacity,
    bookingNoticeWeeks,
    minRunWeeks: kind === "exhibition" ? 4 : 3,
    territories,
    serviceTier,
    marketingMinimum: kind === "exhibition" ? 600 : 1200,
  };
}

export function filmDemandScale(s, f) {
  const ads = Math.max(0, Number(f?.ads) || 0);
  const budget = Math.max(0, Number(f?.budget) || 0);
  const quality = Math.max(0, Number(f?.quality) || 0);
  const rep = Math.max(0, Number(s?.rep) || 0);
  const star = Math.max(
    0,
    ...((f?.cast || []).map((id) => {
      const person = (s?.people || []).find((p) => p.id === id);
      return Number(person?.pop || person?.skill || 0);
    }) || [0]),
  );
  return clamp(
    0.42 +
      Math.min(0.22, ads / 5000) +
      Math.min(0.18, budget / 80000) +
      Math.min(0.1, quality / 800) +
      Math.min(0.08, rep / 400) +
      Math.min(0.08, star / 400),
    0.28,
    1.12,
  );
}

export function partnerFilmBooking(s, f, agreement) {
  const terms = agreement?.terms || {};
  const v2 = (terms.economicsVersion || 0) >= ECONOMICS_VERSION;
  const limited = f?.strategy === "Limited";
  const demand = filmDemandScale(s, f);
  if (!v2) {
    const screens = terms.guaranteedScreens || 3000;
    const domestic = terms.guaranteedDomesticScreens || Math.round(screens * 0.45);
    return {
      demand,
      domesticScreens: domestic,
      internationalScreens: Math.max(0, screens - domestic),
      worldwideScreens: screens,
      screens,
      theaters: terms.guaranteedTheaters || Math.max(1, Math.round(screens / 8)),
      guaranteedDomesticScreens: domestic,
      guaranteedInternationalScreens: Math.max(0, screens - domestic),
      networkCapacity: terms.networkCapacity || screens,
    };
  }
  const capDom = Math.max(0, terms.networkDomesticCapacity || terms.typicalDomesticScreens || terms.guaranteedDomesticScreens || 0);
  const capIntl = Math.max(
    0,
    terms.networkInternationalCapacity || terms.typicalInternationalScreens || terms.guaranteedInternationalScreens || 0,
  );
  const floorDom = Math.max(0, terms.guaranteedDomesticScreens || 0);
  const floorIntl = Math.max(0, terms.guaranteedInternationalScreens || 0);
  const typicalDom = Math.max(floorDom, terms.typicalDomesticScreens || floorDom);
  const typicalIntl = Math.max(floorIntl, terms.typicalInternationalScreens || floorIntl);
  const book = (typical, floor, cap) => {
    if (!cap && !typical && !floor) return 0;
    const raw = Math.round((typical || floor || cap) * demand * (limited ? 0.32 : 1));
    const min = limited ? Math.max(1, Math.round((floor || typical || 1) * 0.35)) : Math.max(floor, 1);
    return Math.max(min, Math.min(cap || raw, raw));
  };
  const domesticOn = agreement?.territories?.domestic !== false && agreement?.terms?.domestic !== false;
  const internationalOn = agreement?.territories?.international !== false && agreement?.terms?.international !== false;
  const domesticScreens = domesticOn ? book(typicalDom, floorDom, capDom) : 0;
  const internationalScreens = internationalOn ? book(typicalIntl, floorIntl, capIntl) : 0;
  const worldwideScreens = Math.max(1, domesticScreens + internationalScreens);
  return {
    demand,
    domesticScreens,
    internationalScreens,
    worldwideScreens,
    screens: worldwideScreens,
    theaters: Math.max(1, Math.round(worldwideScreens / 3.2)),
    guaranteedDomesticScreens: floorDom,
    guaranteedInternationalScreens: floorIntl,
    networkCapacity: terms.networkCapacity || capDom + capIntl,
    capabilityDomesticScreens: capDom,
    capabilityWorldwideScreens: capDom + capIntl,
  };
}

export function paginateList(items, page = 1, pageSize = BOOKING_PAGE_SIZE) {
  const list = Array.isArray(items) ? items : [];
  const size = Math.max(1, pageSize);
  const pages = Math.max(1, Math.ceil(list.length / size) || 1);
  const current = Math.max(1, Math.min(pages, Math.round(Number(page) || 1)));
  const start = (current - 1) * size;
  return {
    items: list.slice(start, start + size),
    page: current,
    pages,
    total: list.length,
    pageSize: size,
  };
}

function filmGross(f) {
  return Math.max(0, (f?.dom || 0) + (f?.int || 0) || (f?.weekly || []).reduce((n, w) => n + (w.total || 0), 0));
}

function relatedAgreementRecords(s, agreement) {
  const records = [];
  const seen = new Set();
  let current = agreement;
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    records.push(current);
    current =
      current.renewedFromId != null
        ? (s.distribution?.agreements || []).find((row) => row.id === current.renewedFromId)
        : null;
  }
  return records;
}

export function agreementPerformance(s, agreement) {
  const a = agreement;
  const related = relatedAgreementRecords(s, a);
  const relatedIds = new Set(related.map((row) => row.id));
  const filmIds = [...new Set(related.flatMap((row) => row.filmIds || []))];
  const films = filmIds
    .map((id) => (s.films || []).find((f) => f.id === id))
    .filter(Boolean);
  const released = films.filter((f) => f.actualRelease != null || ["In theaters", "Library", "Streaming"].includes(f.stage));
  const filmIdSet = new Set(filmIds);
  const settlements = (s.distribution?.settlements || []).filter(
    (row) => relatedIds.has(row.agreementId) || (row.agreementId == null && filmIdSet.has(row.filmId)),
  );
  const bookings = (s.distribution?.bookings || []).filter(
    (b) => b.agreementId === a?.id || (filmIdSet.has(b.filmId) && (b.agreementId == null || relatedIds.has(b.agreementId))),
  );
  const aggregateGross = released.reduce((n, f) => n + filmGross(f), 0);
  const studioReceipts = settlements.reduce((n, row) => n + (row.studioReceipts || 0), 0);
  const partnerRevenue = settlements.reduce(
    (n, row) => n + (row.exhibitorShare || 0) + (row.distributorFee || 0),
    0,
  );
  const committed = (a?.guaranteedFilms || 0) + (a?.optionFilms || 0);
  const delivered = released.length;
  const avgGross = delivered ? Math.round(aggregateGross / delivered) : 0;
  return {
    films: released,
    bookings,
    aggregateGross,
    studioReceipts,
    partnerRevenue,
    filmsDelivered: delivered,
    filmsCommitted: a?.guaranteedFilms || committed || 0,
    averagePerformance: avgGross,
    openBookings: bookings.filter((b) => b.status === "Booked" || b.status === "Released").length,
  };
}

export function agreementOutlook(s, agreement) {
  const a = agreement;
  const perf = agreementPerformance(s, a);
  const drivers = [];
  let score = 52;

  if (!perf.filmsDelivered) {
    drivers.push("No films have finished a theatrical run on this agreement yet.");
  } else {
    const expected = Math.max(8000, ((a?.filmIds || []).length ? 1 : 1) * 18000);
    const ratio = perf.averagePerformance / expected;
    if (ratio >= 1.6) {
      score += 22;
      drivers.push("Strong box office: released films are well ahead of a typical theatrical result.");
    } else if (ratio >= 1.05) {
      score += 12;
      drivers.push("Solid box office: released films are meeting or beating a typical theatrical result.");
    } else if (ratio >= 0.7) {
      score += 2;
      drivers.push("Mixed box office: some films landed near a typical theatrical result.");
    } else {
      score -= 16;
      drivers.push("Weak box office: released films are trailing a typical theatrical result.");
    }
  }

  const committed = Math.max(1, a?.guaranteedFilms || 1);
  const deliveredGuaranteed = (a?.slots || []).filter((slot) => slot.kind === "guaranteed" && slot.status === "fulfilled").length;
  const openGuaranteed = (a?.slots || []).filter((slot) => slot.kind === "guaranteed" && !slot.filmId && slot.status !== "fulfilled").length;
  if (deliveredGuaranteed >= committed) {
    score += 10;
    drivers.push("Contractual compliance: guaranteed film slots have been filled.");
  } else if (openGuaranteed && s.week > (a?.endWeek || s.week) - 26) {
    score -= 12;
    drivers.push("Missed commitments: guaranteed slots are still open late in the term.");
  } else {
    drivers.push("Film slate: " + deliveredGuaranteed + " of " + committed + " guaranteed films delivered.");
  }

  let late = 0;
  let onTime = 0;
  for (const film of perf.films) {
    const booking = (s.distribution?.bookings || []).find((b) => b.filmId === film.id);
    if (booking?.releaseWeek != null && film.actualRelease != null) {
      if (film.actualRelease > booking.releaseWeek + 1) late += 1;
      else onTime += 1;
    }
  }
  if (late) {
    score -= Math.min(14, late * 6);
    drivers.push("Delivery punctuality: " + late + " film" + (late === 1 ? "" : "s") + " opened later than booked.");
  } else if (onTime) {
    score += 8;
    drivers.push("Delivery punctuality: booked films opened on schedule.");
  }

  const marketingNeed = a?.terms?.marketingMinimum || 0;
  const marketingPaid = a?.terms?.marketing || "studio";
  const avgAds = perf.films.length
    ? perf.films.reduce((n, f) => n + (f.ads || 0), 0) / perf.films.length
    : 0;
  if (marketingPaid === "distributor") {
    score += 4;
    drivers.push("Marketing commitments: the distributor is covering the campaign.");
  } else if (perf.filmsDelivered && marketingNeed && avgAds + 1 < marketingNeed) {
    score -= 10;
    drivers.push("Marketing commitments: average campaign spend is below the agreed minimum.");
  } else if (perf.filmsDelivered) {
    score += 6;
    drivers.push("Marketing commitments: campaigns met the agreed support.");
  }

  if (perf.studioReceipts > 0 && perf.partnerRevenue > 0) {
    const studioShareOfTake = perf.studioReceipts / (perf.studioReceipts + perf.partnerRevenue);
    if (studioShareOfTake > 0.28 && studioShareOfTake < 0.72) {
      score += 8;
      drivers.push("Mutual profitability: both sides are earning from the released films.");
    } else {
      score += 2;
      drivers.push("The relationship is paying one side more heavily than the other.");
    }
  } else if (perf.filmsDelivered) {
    score -= 6;
    drivers.push("Profitability is still thin for one or both sides.");
  }

  score = Math.round(clamp(score, 4, 98));
  const renewalLikelihood = Math.round(clamp(score + (perf.filmsDelivered >= 3 ? 6 : 0) - (a?.status === "Terminated" ? 30 : 0), 2, 97));
  const successful = perf.films.filter((f) => filmGross(f) >= Math.max(12000, (f.budget || 0) * 2)).length;
  const improved = successful >= 3 || (perf.filmsDelivered >= 5 && score >= 70);
  const currentShare = a?.terms?.studioShare || 0.45;
  const offer = {
    available: a?.status === "Active" || a?.status === "Expired" || a?.status === "Fulfilled",
    improved,
    studioShare: roundShare(clamp(currentShare + (improved ? 0.03 : score >= 60 ? 0.01 : 0), 0.3, 0.68)),
    guaranteedScreens: Math.round((a?.terms?.guaranteedScreens || 0) * (improved ? 1.12 : 1)),
    guaranteedDomesticScreens: Math.round((a?.terms?.guaranteedDomesticScreens || 0) * (improved ? 1.12 : 1)),
    distributionFee: roundShare(Math.max(0, (a?.terms?.distributionFee || 0) - (improved ? 0.01 : 0))),
    extraWeeks: improved ? 156 : 104,
    reason: improved
      ? (a?.counterparty?.name || "The partner") +
        " is prepared to offer better terms after the films on this agreement performed well."
      : !perf.filmsDelivered
        ? (a?.counterparty?.name || "The partner") + " will judge renewal after the first films finish their theatrical runs."
        : score >= 55
          ? (a?.counterparty?.name || "The partner") + " is open to renewing on similar terms."
          : (a?.counterparty?.name || "The partner") + " is unlikely to improve terms until results recover.",
  };

  let label = "Neutral";
  if (score >= 78) label = "Strong";
  else if (score >= 62) label = "Positive";
  else if (score < 40) label = "Strained";
  else if (score < 52) label = "Cautious";

  return {
    satisfaction: score,
    satisfactionLabel: label,
    renewalLikelihood,
    drivers,
    performance: perf,
    renewalOffer: offer,
    successfulFilms: successful,
  };
}

export function backfillAgreementEconomics(agreement) {
  if (!agreement?.terms) return agreement;
  const t = agreement.terms;
  if (t.exhibitorShare == null && t.studioShare != null) t.exhibitorShare = roundShare(1 - t.studioShare);
  if (t.distributionFee == null) t.distributionFee = 0;
  if (t.filmRentalShare == null) {
    t.filmRentalShare =
      agreement.kind === "third-party" || agreement.kind === "co-distribution"
        ? roundShare((t.studioShare || 0.4) / Math.max(0.01, 1 - (t.distributionFee || 0)))
        : t.studioShare;
  }
  if (t.netStudioShare == null) t.netStudioShare = t.studioShare;
  if (t.guaranteedDomesticScreens == null && t.guaranteedScreens != null) {
    t.guaranteedDomesticScreens = Math.max(1, Math.round(t.guaranteedScreens * 0.45));
  }
  if (t.guaranteedInternationalScreens == null && t.guaranteedScreens != null) {
    t.guaranteedInternationalScreens = Math.max(0, t.guaranteedScreens - (t.guaranteedDomesticScreens || 0));
  }
  if (t.networkCapacity == null) {
    const chainScreens = (agreement.counterparty?.chains || agreement.counterparties || [])
      .reduce((n, c) => n + (c.screens || 0), 0);
    t.networkCapacity = chainScreens || agreement.counterparty?.screens || t.guaranteedScreens || 0;
  }
  if (t.marketingMinimum == null) t.marketingMinimum = agreement.kind === "exhibition" ? 600 : 1200;
  if (t.economicsVersion == null) t.economicsVersion = 1;
  return agreement;
}

export function backfillBookingEconomics(booking) {
  if (!booking) return booking;
  if (booking.worldwideScreens == null) booking.worldwideScreens = booking.screens || 0;
  if (booking.domesticScreens == null) {
    booking.domesticScreens = Math.max(0, Math.round((booking.worldwideScreens || booking.screens || 0) * 0.45));
  }
  if (booking.internationalScreens == null) {
    booking.internationalScreens = Math.max(0, (booking.worldwideScreens || booking.screens || 0) - (booking.domesticScreens || 0));
  }
  if (booking.screens == null) booking.screens = booking.worldwideScreens || 0;
  return booking;
}
