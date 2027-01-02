import { producerPresidentBlocker, syncProducerPresidentTenures } from "./producer-presidents.js";
import { acquiredLibraryFilm, acquiredLibraryFilms } from "./acquired-library.js";
import { isSoldStudioFilm } from "./sold-film.js";
import {
  initDistribution,
  distributionAction,
  distributionWeek,
  bookTheatricalRelease,
  theatricalReachModifier,
  minTheatricalRunWeeks,
  marketingCostShare,
  settleTheatricalWeek,
  completeTheatricalRun,
  attachedAgreement,
  theatricalFormatEconomics,
  assignFilmDistribution,
  filmTheatricalFootprint,
} from "./distribution.js";
import { releaseScheduleAction } from "./release-schedule.js";
import { executiveWeek, studioDisplayNameAt, historicalValuationScale, simDate } from "./history.js";
import { detectHistoricalFranchise } from "./film-database.js";
import { normalizeFranchiseName, franchiseKey } from "./franchise-names.js";
import {
  pickStudioGenre,
  initRivalCapital,
  chargeRivalProductionTick,
  scheduleLiveHistoricalReleases,
  studioHasUpcomingHistoricalFilm,
} from "./live-historical.js";
import { commitment } from "./agreements.js";
import { resolveBuyer } from "./acquisition-buyers.js";
import {
  initUniverses,
  universeAction,
  primaryBrandOf,
  participatingBrandsOf,
  syncFilmBrands,
  universePowerModifier,
  filmUniverse,
  updateUniverseOnRelease,
  universeRecoveryTick,
  applyPostCredits,
  evaluateCastingReception,
} from "./universes.js";
import {
  MAX_CAST,
  parseCastInput,
  castEntries,
  castPopularity,
  castActingScore,
  castChemistry,
  castIncidentFactor,
  presidentActsIn,
} from "./casting.js";
import {
  empireAction,
  empireWeek,
  meeting,
  rights,
  clearShoot,
  consultantFee,
  skill,
  announce,
} from "./empire.js";
import { weeklyCoverage, publicAction, dated, story } from "./coverage.js";
import { publish, cloneWorld } from "./editor.js";
import { track } from "./legacy.js";
import { money } from "./currency.js";
import { applyChosenRuntime, runtimeSubmitted } from "./runtime.js";
import {
  windowInfo,
  seasonal,
  planDate,
  future,
  checkDates,
} from "./windows.js";
import {
  agreementAction,
  booking,
  characterIdForName,
  complete,
  releaseRoles,
  agreementWeek,
  deals,
  live,
  rivalHire,
  rivalBlocked,
  reservations,
} from "./agreements.js";
import { guard, edit, scale } from "./sandbox.js";
import { media } from "./commerce.js";
import { milestones } from "./records.js";
import {
  studioAction,
  roadmapWeek,
  syncRoles,
  signTerms,
  settle,
  collaborate,
  rivalPlan,
  retire,
} from "./studio.js";
import { seasonCommand, seasonWeek } from "./season.js";
import { isTalentEligibleForNewWork } from "./talent-eligibility.js";
import { filmProducerShare, theatricalReceiptsForRights } from "./festival.js";
import {
  settleIndieAuctionRoyalty,
  syncSoldFilmGross,
  finishSoldIndieFilm,
} from "./indie-auction.js";
import { askingFee, tentpolePremium, FEE_CAP, genreFit, GENRE_AFFINITY_BOOST, recordActorGenreAffinities, releaseDelta, hasRole, roleSkill, roleAskingFee, filmRolesForPerson, ensurePersonRoles } from "./talent.js";
import {
  CO_DIRECTOR_SLOT,
  coDirectorQualityLift,
} from "./directors.js";
import { commerce, commerceWeek, heat, offers } from "./commerce.js";
import {
  AUDIENCES,
  canonicalAudience,
  canEditFilmAudience,
  filmAudience,
  resolveAudience,
} from "./audience.js";
import {
  check,
  num,
  name,
  genres,
  generatedGenres,
  roll,
  random,
  clamp,
  sum,
  title,
  news,
  refresh,
  date,
  isDocumentary,
  documentaryProfile,
  DOCUMENTARY,
} from "./world.js";
import {
  loans,
  term,
  serviceDebt,
  interest,
  borrowingLimit,
  initCreditFacilities,
  computeCreditProfile,
  drawCorporateCard,
  payCorporateCard,
  requestCreditIncrease,
  releasePersonalGuarantee,
  creditFacilitiesWeek,
  recordDebtRepaymentHistory,
} from "./finance.js";
import {
  corporateAction,
  assignFilmSubsidiary,
  stampFilmReleaseLabel,
  filmHasReleased,
  corporateWeek,
  playerBudgetFraction,
  playerMarketingFraction,
  playerRevenueFraction,
} from "./corporate.js";
import {
  discountedPostSpend,
  discountedSoundPostSpend,
  discountedMarketingSpend,
  discountedTalentQuote,
  boostedInternationalGross,
  talentAvailableWeek,
  operatingDivisionBenefits,
  POST_HOUSE_DISCOUNT_KEYS,
  recordPostHouseFilmFinished,
} from "./operating-division-benefits.js";
import { qolAction } from "./qol.js";
import {
  initCareer,
  careerAction,
  settleFounderFilmCareer,
  personOrPlayer,
  presidentPerson,
  presidentFit,
  presidentTalents,
  filmFounderRoles,
} from "./career.js";
import {
  initIndustryEvents,
  eventModifiers,
  industryEventsWeek,
} from "./events.js";
import {
  initRealEstate,
  FACILITY_MODIFIER_CAPS,
  projectFacilityModifiers,
  realEstateAction,
  realEstateBonuses,
  realEstateWeek,
} from "./realestate.js";
import {
  initNovux,
  novuxAction,
  novuxProductionModifiers,
  completionBondFee,
  calculateMultiFormatLift,
  recordNovuxSphereProof,
  novuxWeek,
  collectReleaseFormats,
  isActiveReRelease,
  tickReRelease,
} from "./novux.js";
import { initMoonshots, moonshotAction, moonshotWeek, recordMoonshotFilmUse } from "./moonshots.js";
import { initIpPortfolio, ipAction, ipWeek, ipDemandModifier } from "./ip.js";
import { initTelevision, tvAction, tvWeek, tvBoostForFilm } from "./tv.js";
import { ownershipAction, ownershipWeek } from "./ownership.js";
import { publicMarketsAction, publicMarketsWeek, reactToGreenlight, reactToCapitalEvent, setQuarterExpectation } from "./public-markets.js";
import { settlePresidentFilmComp } from "./president-comp.js";
import {
  applyStaffProducersFromForm,
  maybeApplyStaffProducerAssist,
  recordStaffProducerCredits,
  staffProducersAction,
} from "./staff-producers.js";
import { execSuiteAction, execSuiteWeek, reconcileSubsidiaryLeadership } from "./executives-p4c.js";
import { startupFinanceAction, startupFinanceWeek, syncLifecycleStage, isPreFundingProtected } from "./startup-finance.js";
import { opexAction, opexWeek, departmentOperationalEffects } from "./opex.js";
import {
  corporateLifeAction,
  corporateLifeWeek,
  cultureSimulationEffects,
  cultureAdjustedTalentFee,
  cultureAdjustedProductionCost,
  cultureIncidentRiskMultiplier,
  isOriginalNonSequelFilm,
  recordCorporateLifeHistory,
} from "./corporate-life.js";
import { archiveWeek, captureAnnualArchive, recordArchiveEvent } from "./archives.js";
import { initFilmRatings, evolveFilmRatings } from "./film-database.js";
import { assertBrandTargetable } from "./franchises.js";
import { sandboxP4dAction } from "./sandbox-p4d.js";
import { managementAction } from "./management.js";
import { personalWealthAction, personalLifeWeek } from "./personal-wealth.js";
import { personalLifeAction, personalCollegeWeek } from "./personal-life.js";
import { personalCreditAction, personalCreditWeek } from "./personal-credit.js";
import {
  VIRTUAL_STAGES,
  initFacilities,
  initProducers,
  findProducer,
  virtualStageInfo,
  filmingCapacity,
  postCapacity,
  activeFilming,
  activePost,
  facilityWeeklyUpkeep,
  upgradeFacility,
  filmingRentalFee,
  filmingRentalLabel,
  postRentalFee,
  ownedFacilityCraftBonus,
  syncUnifiedFacilities,
  eraConditions,
  checkSchedulingConflicts,
} from "./production.js";
export const reserve = (s) => sum(s.films, (f) => f.remaining || 0);
export const available = (s) => s.cash - reserve(s);

export { computeCreditProfile };
const termDebtOf = (s) => {
  const cardBal = Math.min(s.debt || 0, s.creditProfile?.cardBalance || 0);
  return Math.max(0, (s.debt || 0) - (s.drawn || 0) - cardBal);
};
export const credit = (s) =>
  Math.max(0, borrowingLimit(s) - termDebtOf(s));
export const lineAvailable = (s) =>
  Math.max(0, borrowingLimit(s) - (s.drawn || 0));
export const gross = (f) => f.dom + f.int;
export const profit = (f) => f.revenue - f.cost;
export const active = (f) => Boolean(f) && !isSoldStudioFilm(f) && !["Library", "Cancelled", "Shelved"].includes(f.stage);
export const fee = (p, role = null) => (!p ? 0 : role ? roleAskingFee(p, role) : p.options ? p.lock : p.fee);
export const free = (s, p) =>
  !p ? false :
  s.rules?.available ||
  (!p.retired &&
    !(p.debutWeek > s.week) &&
    (!p.rivalDeal?.left || s.rules?.relaxDeals) &&
    (s.rules?.parallel || (talentAvailableWeek(s, p.until) <= s.week && !p.job)));
export const freeForFilm = (s, p, filmId = null) => {
  if (!p) return false;
  if (free(s, p)) return true;
  if (filmId == null) return false;
  if (p.retired || p.debutWeek > s.week) return false;
  if (p.rivalDeal?.left && !s.rules?.relaxDeals) return false;
  if (p.job === filmId) return true;
  const f = s.films?.find((x) => x.id === filmId);
  if (f && (f.writer === p.id || f.coWriter === p.id) && !p.job) return true;
  return false;
};
const log = (s, f, msg) => {
  f.history.push(date(s) + " · " + msg);
  news(s, f.title + " — " + msg);
};
function stage(s, f, x, weeks = 0) {
  f.stage = x;
  f.left = f.duration =
    weeks && x !== "Scheduled"
      ? Math.max(1, Math.round(weeks * scale(s, "duration")))
      : weeks;
  if (filmHasReleased(s, f)) stampFilmReleaseLabel(s, f);
  log(s, f, x);
}
function pay(s, f, type, n, forced = false) {
  const r = s.rules;
  if (r && n < 0) {
    if (
      r.freeAds &&
      [
        ...media,
        "Marketing",
        "For your consideration",
        "CinemaCon",
        "New York Comic Con",
        "San Diego Comic-Con",
      ].includes(type)
    )
      return;
    if (r.freeCast && /^(Actor|Director|Writer) ·/.test(type)) return;
    if (r.noPenalties && /^(Box bonus|Performance|Backend) ·/.test(type))
      return;
    if (r.noOverrun && type === "Intervention") return;
    if (
      [
        "editing",
        "sound",
        "effects",
        "reshoots",
        "testing",
        "Additional photography",
      ].includes(type)
    )
      n = Math.round(n * scale(s, "costs"));
    if (r.unlimited && type !== "Sandbox adjustment" && available(s) + n < 0)
      pay(s, null, "Sandbox capital", -n - available(s));
  }
  if (n === 0) return;
  check(
    Number.isSafeInteger(n) && (forced || n >= 0 || available(s) >= -n),
    "Insufficient uncommitted cash",
  );
  s.cash += n;
  s.ledger.push([s.week, type, n, f?.id || 0]);
  if (f) {
    if (n < 0) f.cost -= n;
    else {
      f.revenue += n;
      if (/Theatrical|Re-release theatrical/i.test(type)) {
        f.theatricalReceipts = (f.theatricalReceipts || 0) + n;
      } else {
        f.postTheatricalReceipts = (f.postTheatricalReceipts || 0) + n;
      }
    }
  }
}
export function scheduleRivals(s) {
  if (s.rules?.noStudios) return;
  const producerPresidents = producerPresidentBlocker(s);
  initRivalCapital(s, historicalValuationScale(simDate(s).year));

  // In historical mode, feed post-start historical films into s.competition
  // on their historical release windows (rolling 52-week horizon, zero duplicates).
  if (s.timeline === "historical") {
    scheduleLiveHistoricalReleases(s, {
      seasonalFn: seasonal,
      detectFranchiseFn: detectHistoricalFranchise,
      rivalPlanFn: rivalPlan,
      datedFn: dated,
      newsFn: news,
      dateFn: date,
      displayNameFn: studioDisplayNameAt,
    });
  }

  for (const [i, c] of s.companies.entries()) {
    if (c.acquired || c.acquisitionOnly) continue;
    if (s.week < (i >= 5 ? Math.min(10, i - 4) : 0)) continue;
    if (s.competition.some((x) => x.company === i && x.release > s.week))
      continue;
    if (s.timeline === "historical" && studioHasUpcomingHistoricalFilm(s, i))
      continue;
    const crew = ["Writer", "Director", "Actor", "Actor"]
      .map((role) => {
        const pool = s.people.filter(
          (p) =>
            p.role === role &&
            !p.retired &&
            !p.job &&
            p.until <= s.week &&
            !p.options &&
            (!p.rivalDeal?.left || p.rivalDeal.company === i) &&
            !rivalBlocked(s, p, producerPresidents) &&
            isTalentEligibleForNewWork(s, p, { requireFree: false }),
        );
        if (pool.length < 4) return null;
        const draw = pool[roll(s, pool.length)];
        const p =
          pool.find((p) => p.rivalDeal?.left && p.rivalDeal.company === i) ??
          draw;
        p.until = s.week + 4 + roll(s, 5);
        return p.id;
      })
      .filter((x) => x != null);
    const activeBrands = c.brands.filter(
      (b) => !b.retired && !(b.hiatusUntil > s.week),
    );
    const brand =
      activeBrands.length &&
      random(s) <
        (c.franchise != null ? c.franchise / 100 : i === 3 ? 0.75 : 0.4)
        ? activeBrands[roll(s, activeBrands.length)]
        : null;
    const brandBoost = brand
      ? Math.max(
          0.65,
          1.4 - Math.max(0, brand.n - 2) * 0.08 - (brand.fatigue || 0) * 0.005,
        )
      : 1;
    const peekGenre = pickStudioGenre(s, c, null, random, generatedGenres);
    const film = {
      company: i,
      title: brand ? brand.title + " " + ++brand.n : title(s, peekGenre),
      ...(brand ? { rivalBrand: brand.title } : {}),
      release: s.week + (s.week ? (s.competition.some((x) => x.company === i) ? Math.max(92, (c.cadence || 40) + 76) + roll(s, 26) : 5 + (i % 10) + roll(s, 6)) : 2 + i * 2),
      genre: pickStudioGenre(s, c, roll, random, generatedGenres),
      crew,
      dom: 0,
      int: 0,
      weekly: [],
      power: Math.round(
        (1200 + roll(s, 8000) + sum(crew, (id) => s.people[id].pop * 20)) *
          brandBoost *
          (0.8 + 0.22 * s.level),
      ),
    };
    if (c.interval) film.release = s.week + c.interval;
    if (c.genre) film.genre = c.genre;
    film.power = Math.round(
      ((film.power * scale(s, "intensity") * (c.intensity ?? 100)) / 100) *
        (c.capital == null
          ? 1
          : 0.55 + Math.min(0.6, c.capital / 100000) + (c.rep || 0) / 300),
    );
    film.id = -1 - s.competition.length;
    film.revenue = 0;
    film.cost = film.budget = Math.round(film.power * 0.8);
    film.quality = clamp(25 + roll(s, 70) + (i === 0 ? 10 : 0));
    film.critics = clamp(film.quality + roll(s, 31) - 15);
    film.audienceScore = clamp(film.quality + roll(s, 41) - 20);
    if (film.quality >= 90 && film.audienceScore >= 90 && film.power >= 9500) {
      film.power = Math.round(film.power * (14 + (film.quality - 90) * 3));
      film.budget = film.cost = Math.round(film.power * 0.6);
      film.retention = 0.78;
    }
    rivalPlan(s, film, c);
    rivalHire(s, c, film, brand);
    if (!c.interval && s.week && film.quality > 38) {
      const score = (w) => windowInfo(s, film, w).score;
      const best = [film.release, film.release + 2, film.release + 4].reduce(
        (a, b) => (score(b) > score(a) + 0.06 ? b : a),
      );
      if (best !== film.release) {
        film.spots[0].week = best - 1;
        film.release = best;
      }
    }
    const midProdFrac =
      s.week === 0 && film.release < 24 ? Math.max(0.25, film.release / 24) : 1;
    film.productionCostTarget = Math.round((film.budget || 0) * midProdFrac);
    film.productionSpendCharged = 0;
    s.competition.push(film);
    dated(s, film);
    news(
      s,
      studioDisplayNameAt(s, c.label, film.release) +
        " books " +
        film.title +
        " for " +
        date(s, film.release),
    );
  }
}
function hire(s, f, p, multi, price, weeks, r, assignedRole = null) {
  check(freeForFilm(s, p, f.id), "Talent is already booked");
  const roleLabel = assignedRole || p.role;
  if (p.option && f.brands.some((i) => p.option.brands.includes(i)))
    delete p.option;
  const usedOption = !r && p.options > 0;
  if (r?.revision) {
    r.x.done = false;
  } else if (r) r.x.started = true;
  else if (p.options) p.options--;
  else if (multi) {
    p.options = 2;
    p.lock = p.fee;
  }
  const label = r?.revision
    ? "Contract revision"
    : r
      ? r.x.optional
        ? "Exercised option"
        : "Contract appearance"
      : roleLabel;
  pay(s, f, label + " · " + p.name, -price);
  if (weeks)
    p.until = Math.max(
      p.until,
      s.week + Math.max(1, Math.round(weeks * scale(s, "duration"))),
    );
  else p.job = f.id;
  f.contracts.push({
    id: p.id,
    price,
    multi: !r && multi,
    week: s.week,
    ...(usedOption ? { usedOption: true } : {}),
    ...(r
      ? {
          deal: r.a.id,
          appearance: r.x.n,
          role: r.x.role,
          ...(r.revision ? { revision: true } : {}),
        }
      : {}),
  });
  log(
    s,
    f,
    "Signed " +
      roleLabel.toLowerCase() +
      " " +
      p.name +
      (multi ? " for three pictures" : ""),
  );
}
function shootBudget(s, f, d) {
  return (
    num(d.budget, 200, s.rules ? 1e8 : 750000) *
    (f?.series ? num(d.episodes, 1) : 1)
  );
}
function shootCost(s, budget) {
  return Math.round(
    budget * scale(s, "costs") * (1 - 0.05 * skill(s, "Production")),
  );
}
function quotedDirectorFee(s, film, p, d, assigned) {
  if (!p || p.isPlayer || s.rules?.freeCast) return 0;
  if (assigned) return assigned.x.price;
  const baseFee = Math.min(
    fee(p, "Director"),
    p.option?.until > s.week &&
      film?.brands.some((b) => p.option.brands.includes(b))
      ? p.option.price
      : Infinity,
  );
  const quoted = Math.ceil(
    baseFee *
      (1 -
        skill(s, "Casting") * 0.06 +
        (d.multi && !p.options ? 0.3 : 0) +
        (d.exclusive ? 0.18 : 0) +
        (d.sequel ? 0.08 : 0) -
        (d.control ? 0.05 : 0) -
        (p.loyalty || 0) / 600 -
        Math.min(0.1, Number(d.backend || 0) * 0.02)),
  );
  return discountedTalentQuote(s, cultureAdjustedTalentFee(s, p, "Director", film, quoted));
}
function resolveQuotedCoDirector(s, d, director, film, actors) {
  if (!film || film.series) return null;
  if (d.coDirector === "" || d.coDirector == null) return null;
  const coIsPlayer = d.coDirector === "PLAYER";
  const co = coIsPlayer
    ? { ...personOrPlayer(s, "PLAYER"), id: "PLAYER", isPlayer: true }
    : s.people[+d.coDirector];
  check(
    co && (coIsPlayer || hasRole(co, "Director", s)),
    "Choose a valid co-director",
  );
  const leadId = director?.isPlayer || d.director === "PLAYER" ? "PLAYER" : director?.id;
  check(
    String(co.id) !== String(leadId) && String(d.coDirector) !== String(d.director),
    "Choose a different co-director",
  );
  check(
    !actors.some((p) => p && String(p.id) === String(co.id)),
    "Co-director cannot also fill a cast slot",
  );
  if (!coIsPlayer) {
    const booked = booking(s, film, co, CO_DIRECTOR_SLOT);
    check(
      freeForFilm(s, co, film.id) || booked,
      "Co-director is already booked",
    );
  }
  return co;
}
function hireQuotedCoDirector(s, f, d, co, coFee) {
  if (!co) {
    delete f.coDirector;
    return;
  }
  f.coDirector = co.id;
  if (co.isPlayer) {
    const curRoles = filmFounderRoles(f);
    if (!curRoles.includes("Director")) f.founderRoles = [...curRoles, "Director"];
    return;
  }
  const r = booking(s, f, co, CO_DIRECTOR_SLOT, { commit: true });
  hire(s, f, co, !r && !!d.multi && !co.options, coFee, 0, r, "Director");
  signTerms(
    s,
    f,
    co,
    r
      ? {
          bonus: r.a.bonus,
          backend: r.a.backend,
          exclusive: r.a.exclusive,
        }
      : d,
  );
}
function releaseCoDirectorJob(s, f) {
  if (f?.coDirector == null || f.coDirector === "PLAYER") return;
  releaseJob(s, f, s.people[f.coDirector]);
}
function filmCareerIds(f) {
  return [f.writer, f.coWriter, ...(f.cast || []), f.coDirector].filter(
    (x) => typeof x === "number",
  );
}
export function quote(s, d) {
  const dirIsPlayer = d.director === "PLAYER";
  const director = dirIsPlayer ? personOrPlayer(s, "PLAYER") : s.people[+d.director];
  const entries = parseCastInput(d);
  check(
    (dirIsPlayer || hasRole(director, "Director", s)) &&
      entries.length >= 1 &&
      entries.length <= MAX_CAST,
    "Choose a director and between 1 and " + MAX_CAST + " actors",
  );
  const filmForRoles = s.films.find((x) => x.id === +d.id);
  const actors = entries.map((e) =>
    e.actor === "PLAYER" ? { ...presidentPerson(s), id: "PLAYER", isPlayer: true } : s.people[e.actor],
  );
  check(
    actors.every(
      (p) => p && (p.isPlayer ? presidentActsIn(filmForRoles) : hasRole(p, "Actor", s)),
    ),
    "Choose valid actors for every filled casting slot",
  );
  check(
    !entries.some((e) => e.actor === "PLAYER") || presidentActsIn(filmForRoles),
    "Credit yourself as Actor or Cameo under President Creative Participation to cast yourself",
  );
  check(
    new Set(actors.map((p) => p.id)).size === actors.length,
    "Choose different actors for each casting slot",
  );
  const castMeta = entries.map((e) => {
    // The casting form has a free-text Character field (no character picker), so
    // link a typed name to the registered character it names.
    const typedId =
      !e.characterId && e.character
        ? characterIdForName(s, filmForRoles, e.character)
        : null;
    const existing = e.characterId
      ? s.characters?.find((c) => c.id === e.characterId)
      : typedId != null
        ? s.characters?.find((c) => c.id === typedId)
        : null;
    check(
      !e.characterId || existing,
      "Choose a registered character",
    );
    return {
      role: e.role,
      character: e.character || existing?.name || "",
      ...(existing ? { characterId: existing.id } : {}),
    };
  });
  const cast = [director, ...actors];
  const film = s.films.find((x) => x.id === +d.id);
  const coDirector = resolveQuotedCoDirector(s, d, director, film, actors);
  check(
    !d.sequel || film?.brands.length,
    "Select a franchise before buying sequel options",
  );
  const assigned = cast.map((p, i) => {
    if (!film || p.isPlayer) return null;
    const meta = i > 0 ? castMeta[i - 1] : null;
    return booking(s, film, p, i, {
      role: meta?.role,
      characterId: meta?.characterId,
      character: meta?.character,
    });
  });
  const fees = cast.map((p, i) => {
    if (p.isPlayer || s.rules?.freeCast) return 0;
    if (assigned[i]) return assigned[i].x.price;
    const meta = i > 0 ? castMeta[i - 1] : null;
    const slotRole = i === 0 ? "Director" : "Actor";
    const baseFee = Math.min(
      fee(p, slotRole),
      p.option?.until > s.week &&
        film?.brands.some((b) => p.option.brands.includes(b))
        ? p.option.price
        : Infinity,
    );
    const roleScale = meta?.role === "Cameo" ? 0.45 : 1;
    // Franchise sequels and tentpoles pay star premiums on top of the quote.
    const starPremium = assigned[i] || i === 0 ? 1 : tentpolePremium(p, film, d);
    const quoted = Math.ceil(
      baseFee *
        starPremium *
        roleScale *
        (1 -
          skill(s, "Casting") * 0.06 +
          (d.multi && !p.options ? 0.3 : 0) +
          (d.exclusive ? 0.18 : 0) +
          (d.sequel ? 0.08 : 0) -
          (d.control ? 0.05 : 0) -
          (p.loyalty || 0) / 600 -
          Math.min(0.1, Number(d.backend || 0) * 0.02)),
    );
    return discountedTalentQuote(s, cultureAdjustedTalentFee(s, p, slotRole, film, quoted));
  });
  const producers = initProducers(s);
  const producer =
    d.producer !== "" && d.producer != null
      ? producers.find((x) => x.id === +d.producer)
      : null;
  check(
    d.producer === "" || d.producer == null || producer,
    "Choose a valid producer",
  );
  const facFilmFx = projectFacilityModifiers(s, { genre: film.genre, phase: "filming", usesVirtualProduction: (virtualStageInfo(s).tier || 0) > 0 });
  const producerDiscount = producer
    ? Math.max(0, (producer.budgetControl - 70) * 0.003)
    : 0;
  const novuxShoot = novuxProductionModifiers(s, film || {});
  const stageDiscount = Math.min(
    0.45,
    (facFilmFx.costDiscount || 0) + producerDiscount + (novuxShoot.shootCostDisc || 0),
  );
  const budget = shootBudget(s, film, d),
    budgetFrac = playerBudgetFraction(film),
    remaining = Math.max(
      100,
      cultureAdjustedProductionCost(
        s,
        Math.round(shootCost(s, budget) * (1 - stageDiscount) * budgetFrac),
      ),
    ),
    bondFee = completionBondFee(s, budget),
    producerFee =
      producer && !s.rules?.freeCast ? Math.round(producer.fee * budgetFrac) : 0;
  const coAssigned =
    coDirector && !coDirector.isPlayer && film
      ? booking(s, film, coDirector, CO_DIRECTOR_SLOT)
      : null;
  let coFee = quotedDirectorFee(s, film, coDirector, d, coAssigned);
  if (budgetFrac < 1) {
    for (let i = 0; i < fees.length; i++) fees[i] = Math.round(fees[i] * budgetFrac);
    coFee = Math.round(coFee * budgetFrac);
  }
  return {
    budget,
    remaining,
    cast,
    castMeta,
    assigned,
    fees,
    coDirector,
    coFee,
    coAssigned,
    producer,
    producerFee,
    stageDiscount,
    bondFee,
    total:
      remaining +
      consultantFee(s, film, budget) +
      producerFee +
      bondFee +
      cultureAdjustedProductionCost(s, filmingRentalFee(s)) +
      sum(fees, (n) => n) +
      coFee,
  };
}
function releasePower(s, f) {
  if (f.original) return 0;
  const director = f.cast ? ((f.cast[0] === "PLAYER" ? presidentPerson(s) : personOrPlayer(s, f.cast[0])) || { rep: 50 }) : { rep: 50 };
  const popScore = f.cast ? castPopularity(s, f) : 100;
  const primaryId = primaryBrandOf(f);
  const brand = sum(f.brands, (id) => {
    const x = s.brands[id];
    if (!x) return 0;
    const weight = id === primaryId ? 1 : 0.45;
    return (
      weight *
      (((x.confidence ?? 50) - 50) / 500 +
        ((x.consistency ?? 100) - 100) / 500 +
        x.recognition * 0.006 +
        x.loyalty * 0.004 -
        x.fatigue * 0.012)
    );
  });
  const { score } = windowInfo(s, f, f.release);
  const demand = (s.demand[genres.indexOf(f.genre)] ?? 100) / 100;
  const season = f.strategy === "Streaming" ? 1 : score;
  const reach =
    f.strategy === "Limited" ? 0.88 : f.strategy === "Streaming" ? 1.65 : 1.55;
  const fit =
    f.rating === "R" && canonicalAudience(f.audience) === "Families"
      ? 0.45
      : canonicalAudience(f.audience) === "Teens" && ["Horror", "Action"].includes(f.genre)
        ? 1.15
        : 1;
  // Global distribution needs both production scale and a marketing campaign.
  const globalReach =
    f.strategy === "Wide"
      ? Math.min(1, Math.sqrt(f.ads / 60000)) *
        Math.min(f.budget, 350000) *
        (0.05 + 0.72 * (f.quality / 100) ** 3)
      : 0;
  const era = eraConditions(s);
  const brandMult = Math.max(
    0.3,
    Math.min(1.85, 1 + (brand > 0 ? Math.tanh(brand / 1.15) * 0.85 : brand)),
  );
  const uniMult = 1 + universePowerModifier(s, f);
  const preSalesBoost = Math.min(0.12, (f.advanceTickets || 0) / 15000);
  const buzzMult = Math.max(
    0.5,
    Math.min(
      1.65,
      (1 +
        heat(f) / 300 +
        preSalesBoost +
        (s.trust - 50) / 340 +
        (f.strategy === "Streaming" ? 0 : s.exhibitors / 550)) *
        uniMult,
    ),
  );
  const evFx = eventModifiers(s, { subject: "player", genre: f.genre });
  const ipMult = ipDemandModifier(s, { ipId: f.ipId, brandId: primaryBrandOf(f), universeId: filmUniverse(s, f), filmId: f.id });
  const novuxFx = novuxProductionModifiers(s, f);
  const deptFx = departmentOperationalEffects(s);
  const reFx = projectFacilityModifiers(s, { genre: f.genre, phase: "release", strategy: f.strategy });
  const multiFmt = calculateMultiFormatLift(
    s,
    f.strategy,
    f.releaseFormats || [],
    f.genre,
  );
  const eventStratMult =
    f.strategy === "Streaming" ? evFx.streamingMult : evFx.theatricalMult;
  const intlCampusAndSync = 1 + (novuxFx.intlReachBoost || 0) * 0.5 + (reFx.intlBoost || 0) * 0.5;
  const raw = Math.round(
    (globalReach +
      450 +
      Math.sqrt(f.budget) * 36 +
      Math.sqrt(f.ads) *
        65 *
        (1 + 0.08 * skill(s, "Marketing") + (novuxFx.marketingLift || 0) + (deptFx.marketingLift || 0))) *
      (0.32 + (popScore + director.rep) / 310 + s.rep / 350) *
      (0.35 + f.quality / 110 + f.script / 400) *
      brandMult *
      ipMult *
      demand *
      scale(s, "market") *
      scale(s, "demand") *
      scale(s, "economy") *
      era.marketMultiplier *
      eventStratMult *
      intlCampusAndSync *
      (1 + (novuxFx.theatricalLift || 0) + (f.strategy === "Streaming" ? 0 : reFx.theatricalLift || 0)) *
      multiFmt.multiplier *
      (f.strategy === "Streaming" ? era.streamingShare : era.theatricalBoost) *
      season *
      reach *
      theatricalReachModifier(s, f) *
      buzzMult *
      (1 + tvBoostForFilm(s, f).boost) *
      fit *
      (1.1 - s.level * 0.1) *
      (isDocumentary(f)
        ? f.strategy === "Streaming"
          ? documentaryProfile.streamingValue
          : documentaryProfile.theatricalOpening
        : 1),
  );
  const openingCap = 520000;
  return raw <= openingCap
    ? raw
    : Math.round(openingCap + Math.log1p((raw - openingCap) / 240000) * 210000);
}
export function openingRange(s, f, release) {
  const middle = releasePower(s, {
    ...f,
    release,
    ads: f.ads ?? 500,
    strategy: f.strategy ?? "Wide",
    quality: f.quality ?? 60,
    script: f.script ?? 60,
  });
  const precision = novuxProductionModifiers(s, f).forecastPrecision || 0;
  const margin = Math.max(
    0.08,
    0.45 - 0.06 * skill(s, "Finance") - 0.06 * skill(s, "Distribution") - precision * 0.4,
  );
  return [Math.round(middle * (1 - margin)), Math.round(middle * (1 + margin))];
}
export function forecast(s, f, d) {
  const ads = num(d.ads),
    release = future(s, d.wait),
    strategy = d.strategy;
  check(["Wide", "Limited", "Streaming"].includes(strategy));
  const rawFormats = collectReleaseFormats(d);
  const multiFmt = calculateMultiFormatLift(s, strategy, rawFormats, f.genre);
  const distribution =
    (s.rules?.theaters && strategy !== "Streaming"
      ? 0
      : { Wide: 500, Limited: 80, Streaming: 40 }[strategy]) +
    multiFmt.masteringCost;
  const previewAgreement = Object.prototype.hasOwnProperty.call(d, "agreementId")
    ? d.agreementId
    : undefined;
  const preview = {
    ...f,
    ads,
    release,
    strategy,
    releaseFormats: multiFmt.formats,
    ...(previewAgreement !== undefined ? { previewAgreement } : {}),
  };
  const footprint =
    strategy === "Streaming" || f.original
      ? null
      : filmTheatricalFootprint(s, preview, previewAgreement);
  const mktShare = marketingCostShare(s, preview);
  const mktDeptFx = departmentOperationalEffects(s);
  const adsPaid = s.rules?.freeAds
    ? 0
    : discountedMarketingSpend(
        s,
        Math.round(ads * playerMarketingFraction(f) * mktShare * (1 - (mktDeptFx.marketingCostDiscount || 0))),
      );
  return {
    ads,
    release,
    strategy,
    releaseFormats: multiFmt.formats,
    multiFormatMultiplier: multiFmt.multiplier,
    distribution,
    awareness: clamp(
      (f.awareness || 0) + 100 * (1 - Math.exp(-Math.sqrt(ads) / 40)),
    ),
    adsPaid,
    marketingShare: mktShare,
    footprint,
    estimate: f.original
      ? 0
      : releasePower(s, preview),
  };
}
export function command(state, action, d = {}) {
  const result = executeCommand(state, action, d);
  syncProducerPresidentTenures(result);
  return result;
}
function executeCommand(state, action, d = {}) {
  const result = perform(state, action, d);
  if (action !== "advance") publicAction(result, state, action, d);
  if (!result.rules || action.startsWith("sb") || action === "advance")
    return result;
  const f = result.films.find((x) => x.id === +d.id);
  if (!f) return result;
  if (action === "approve" && result.rules.instantPrep)
    return autoCast(result, f);
  if (
    ["write", "shoot", "post", "reshoot"].includes(action) &&
    {
      Writing: result.rules.instantScript,
      Filming: result.rules.instantShoot,
      Finishing: result.rules.instantPost,
    }[f.stage]
  )
    finish(result, f);
  return result;
}
function autoCast(s, f) {
  const pool = (role) =>
    s.people
      .filter((p) => p.role === role && free(s, p))
      .sort((a, b) => fee(a) - fee(b));
  const actors = pool("Actor"),
    director = pool("Director")[0];
  const plan = s.plans.find((r) => r.film === f.id);
  const preferred = (slot) =>
    actors.find((p) =>
      s.characters.some(
        (c) =>
          c.preferred === p.id &&
          c.parts.some((x) => x.plan === plan?.id && x.slot === slot),
      ),
    );
  const reserved = (i) =>
    s.people[reservations(s, f).find((r) => r.x.slot === i)?.a.person];
  const reservedSlots = reservations(s, f)
    .filter((r) => r.x.slot >= 1 && !r.x.started)
    .sort((a, b) => a.x.slot - b.x.slot);
  const cast = [];
  const used = new Set();
  for (const r of reservedSlots) {
    const p = s.people[r.a.person];
    if (p && !used.has(p.id) && free(s, p)) {
      used.add(p.id);
      cast.push({
        actor: p.id,
        role: r.x.role === "Cameo" ? "Cameo" : r.x.slot === 1 ? "Lead" : "Supporting",
      });
    }
  }
  for (let slot = 1; slot <= 2; slot++) {
    if (cast.length >= slot) continue;
    const pref = preferred(slot);
    const chosen =
      (pref && !used.has(pref.id) ? pref : null) ??
      actors.find((p) => !used.has(p.id));
    if (chosen) {
      used.add(chosen.id);
      cast.push({ actor: chosen.id, role: slot === 1 ? "Lead" : "Supporting" });
    }
  }
  check(
    cast.length >= 1 && (reserved(0) ?? director),
    "Hire or create a director and at least one available actor",
  );
  return command(s, "shoot", {
    id: f.id,
    director: (reserved(0) ?? director).id,
    cast,
    budget: f.budget,
    episodes: 8,
    cadence: "Weekly",
    weeks: 7,
  });
}
// A sandbox can allow concurrent jobs and later turn conflicts back on.
function releaseJob(s, f, p) {
  if (!p) return;
  const other = s.films.find(
    (x) => x !== f && x.stage === "Filming" && x.cast.includes(p.id),
  );
  p.job = other?.id || 0;
}
function releaseWriter(s, f) {
  if (f.writer === "PLAYER" || f.writer == null) return;
  const p = personOrPlayer(s, f.writer);
  if (!p) return;
  p.until = Math.max(
    s.week,
    f.previousUntil || 0,
    ...s.films
      .filter((x) => x !== f && x.stage === "Writing" && x.writer === p.id)
      .map((x) => s.week + x.left),
  );
}
function finish(s, f) {
  check(
    f &&
      !f.hold &&
      !f.event &&
      ["Writing", "Filming", "Finishing"].includes(f.stage),
    "Resolve pending decisions before skipping",
  );
  if (f.stage === "Writing") releaseWriter(s, f);
  f.left = 1;
  tick(s, f);
}
function skip(s, f, target) {
  check(f && !f.event && !f.hold);
  const path = [
    "Development",
    "Writing",
    "Review",
    "Casting",
    "Filming",
    "Post",
    "Finishing",
    "Marketing",
  ];
  const i = path.indexOf(f.stage);
  check(
    i >= 0 && i < 7 && (!target || path.indexOf(target) > i),
    "Choose a later stage",
  );
  let state = s;
  do {
    const id = f.id;
    if (f.stage === "Development") {
      const writer =
        state.people[
          reservations(state, f).find((r) => r.x.slot === -1)?.a.person
        ] ?? state.people.find((p) => p.role === "Writer" && free(state, p));
      check(writer, "No writer available");
      state = command(state, "write", {
        id,
        writer: writer.id,
        price: fee(writer),
        weeks: 6,
      });
    } else if (f.stage === "Review") state = command(state, "approve", { id });
    else if (f.stage === "Casting") state = autoCast(state, f);
    else if (f.stage === "Post")
      state = command(state, "post", {
        id,
        editing: 120,
        effects: 100,
        sound: 80,
        testing: 40,
        reshoots: 0,
      });
    else finish(state, f);
    f = state.films.find((x) => x.id === id);
  } while (target && path.indexOf(f.stage) < path.indexOf(target));
  return state;
}
function perform(state, action, d = {}) {
  const s = cloneWorld(state),
    f =
      s.films.find((x) => x.id === +d.id) ??
      (Number(d.id) <= -1000000 ? acquiredLibraryFilm(s, d.id) ?? undefined : undefined);
  s.loans = loans(s);
  initDistribution(s);
  if (action.startsWith("sb")) {
    check(s.mode === "Sandbox", "Sandbox only");
    if (action === "sbSkip") return skip(s, f, d.target);
    if (sandboxP4dAction(s, action, d)) return s;
    edit(s, f, action, d, pay);
    if (action === "sbBenchmark") track(s);
    if (action === "sbSettings" || action === "sbPlan")
      for (const film of s.films)
        if (film.stage === "Scheduled") film.estimate = releasePower(s, film);
    if (action === "sbFilm" && f?.stage === "Scheduled")
      f.estimate = releasePower(s, f);
    if (s.rules.solvent || s.rules.unlimited || s.cash >= reserve(s))
      s.bankrupt = false;
    return s;
  }
  check(!s.bankrupt, "Studio closed");
  const restore = guard(s);
  const at = (...stages) =>
    check(f && !f.hold && !f.event && stages.includes(f.stage));
  const brand = (id) => {
    check(s.brands[id], "Choose a franchise");
    check(!s.brands[id].deleted, "That franchise was deleted. Choose another franchise.");
    rights(s, +id);
    return +id;
  };
  if (empireAction(s, f, action, d, pay)) {
    restore();
    return s;
  }
  if (agreementAction(s, f, action, d, pay)) {
    restore();
    return s;
  }
  if (corporateAction(s, f, action, d, pay)) {
    if (action === "renameStudio") {
      const last = s.studioNameHistory?.at(-1);
      if (last) {
        recordCorporateLifeHistory(s, {
          kind: "milestone",
          title: last.from + " rebrands as " + last.to,
          detail:
            "The studio is now known as " +
            last.to +
            ". Earlier films, news, and annual reports keep the name used at the time.",
          cost: 0,
          moraleDelta: 0,
        });
        recordArchiveEvent(s, {
          category: "Milestone",
          title: last.from + " rebrands as " + last.to,
          detail: "Studio identity updated to " + last.to + ".",
          studio: last.to,
          key: "rebrand-" + last.week + "-" + last.to,
        });
      }
    }
    reconcileSubsidiaryLeadership(s);
    restore();
    return s;
  }
  if (qolAction(s, action, d)) {
    restore();
    return s;
  }
  if (careerAction(s, f, action, d)) {
    restore();
    return s;
  }
  if (staffProducersAction(s, f, action, d)) {
    restore();
    return s;
  }
  if (realEstateAction(s, action, d, pay, available(s))) {
    syncUnifiedFacilities(s);
    restore();
    return s;
  }
  if (novuxAction(s, f, action, d, pay, available(s))) {
    restore();
    return s;
  }
  if (moonshotAction(s, action, d, pay, available(s))) {
    restore();
    return s;
  }
  if (ipAction(s, action, d, pay, available(s))) {
    restore();
    return s;
  }
  if (tvAction(s, action, d, pay, available(s))) {
    restore();
    return s;
  }
  if (ownershipAction(s, action, d, pay, available(s))) {
    if (action === "launchIPO") setQuarterExpectation(s, { fresh: true });
    if (action === "payOwnershipDividend") reactToCapitalEvent(s, "dividend", Number(d.amount) || 0);
    if (action === "buybackShares") reactToCapitalEvent(s, "buyback", Number(d.amount) || 0);
    if (action === "executeFounderSale") {
      const sale = s.ownership?.secondarySales?.at(-1);
      reactToCapitalEvent(s, "founder-sale", sale?.proceeds || 0);
    }
    syncLifecycleStage(s);
    restore();
    return s;
  }
  if (publicMarketsAction(s, action, d, pay)) {
    restore();
    return s;
  }
  if (execSuiteAction(s, action, d, pay, available(s))) {
    restore();
    return s;
  }
  if (startupFinanceAction(s, action, d, pay)) {
    if (action === "applyForFinancing" && d.pathId === "inst_public_follow_on" && s.startup?.lastOutcome?.approved) {
      reactToCapitalEvent(s, "issuance", s.startup.lastOutcome.amount || 0);
    }
    restore();
    return s;
  }
  if (opexAction(s, action, d, pay, available(s))) {
    reconcileSubsidiaryLeadership(s, pay);
    restore();
    return s;
  }
  if (corporateLifeAction(s, action, d, pay, available(s))) {
    restore();
    return s;
  }
  if (sandboxP4dAction(s, action, d)) {
    reconcileSubsidiaryLeadership(s);
    restore();
    return s;
  }
  if (managementAction(s, action, d, pay, available(s))) {
    restore();
    return s;
  }
  if (personalWealthAction(s, action, d)) {
    restore();
    return s;
  }
  if (personalLifeAction(s, action, d)) {
    restore();
    return s;
  }
  if (personalCreditAction(s, action, d)) {
    restore();
    return s;
  }
  if (action === "captureArchiveNow") {
    captureAnnualArchive(s);
    restore();
    return s;
  }
  if (action === "planDate") {
    if (d.resolution && d.resolution !== "review") {
      releaseScheduleAction(s, "rescheduleRelease", { ...d, id: f.id }, pay);
    } else {
      planDate(s, f, future(s, d.wait), !!d.announce, d.theme);
      if (d.intlWait != null && d.intlWait !== "") f.intlRelease = future(s, d.intlWait);
      else if (f.release != null && (f.intlRelease == null || f.intlRelease === f.release))
        f.intlRelease = f.release;
    }
    if (f.release) f.estimate = releasePower(s, f);
    restore();
    return s;
  }
  if (
    action === "character" &&
    s.empire.ips.some((x) => x.brand === +d.brand && x.deal === "Sharing")
  )
    check(false, "Sharing only permits the licensed character");
  if (action === "character") rights(s, +d.brand);
  if (action === "announce") {
    const r = s.plans.find((x) => x.id === +d.id);
    if (r?.brand != null) rights(s, r.brand);
  }
  if (action === "plan" && d.brand !== "") rights(s, +d.brand);
  if (action === "link") {
    const plan = s.plans.find((x) => x.id === +d.id);
    if (plan?.brand != null) rights(s, plan.brand);
    const target = s.films.find((x) => x.id === +d.film);
    if (target?.cast)
      check(
        !s.characters.some(
          (c) =>
            c.parts.some((p) => p.plan === plan?.id) &&
            s.empire.ips.some((x) => x.brand === c.brand),
        ),
        "Link licensed characters before filming",
      );
    check(
      !target?.cast ||
        plan?.brand == null ||
        !s.empire.ips.some((x) => x.brand === plan.brand) ||
        target.brands.includes(plan.brand),
      "Attach licensed material before filming",
    );
  }
  if (action === "part") {
    const c = s.characters.find((x) => x.id === +d.id);
    if (c && rights(s, c.brand, c.name))
      check(
        !s.films.find(
          (x) => x.id === s.plans.find((r) => r.id === +d.plan)?.film,
        )?.cast,
        "Cast licensed characters before filming",
      );
  }
  if (studioAction(s, f, action, d, pay)) {
    if (action === "link") {
      const target = s.films.find((x) => x.id === +d.film);
      const plan = s.plans.find((x) => x.id === +d.id);
      if (plan.format && plan.format !== "Feature") {
        check(
          !target.cast || target.original,
          "Link a streaming production or link before filming",
        );
        if (!target.original)
          empireAction(
            s,
            target,
            "format",
            { format: plan.format === "Series" ? "Series" : "Film" },
            pay,
          );
        check(
          !!target.series === (plan.format === "Series"),
          "Choose a matching format",
        );
      }
    }
    if (action === "revisePlan") {
      const linked = s.films.find(
        (x) => x.id === s.plans.find((y) => y.id === +d.id)?.film,
      );
      if (linked?.stage === "Scheduled")
        linked.estimate = releasePower(s, linked);
    }
    restore();
    if (f?.stage === "Scheduled" && action === "press")
      f.estimate = releasePower(s, f);
    return s;
  }
  initUniverses(s);
  if (universeAction(s, f, action, d, pay)) return s;
  if (seasonCommand(s, f, action, d, pay)) return s;
  if (distributionAction(s, action, d, pay)) {
    const assigned = s.films.find((x) => x.id === +(d.filmId || d.id));
    if (assigned?.stage === "Scheduled" && assigned.release) assigned.estimate = releasePower(s, assigned);
    return s;
  }
  if (releaseScheduleAction(s, action, d, pay)) return s;
  if (commerce(s, f, action, d, pay)) {
    if (f?.stage === "Library") settle(s, f, pay);
    return s;
  }
  switch (action) {
    case "advance":
      advance(s, num(d.weeks, 1, 104));
      break;
    case "upgradeFacility":
      upgradeFacility(s, d.kind, pay, available(s));
      break;
    case "drawCredit": {
      const n = num(d.amount, 1, lineAvailable(s));
      pay(s, null, "Credit draw", n);
      s.drawn = (s.drawn || 0) + n;
      s.debt += n;
      break;
    }
    case "payCredit": {
      const n = num(d.amount, 1, s.drawn || 0);
      pay(s, null, "Credit payment", -n);
      s.drawn -= n;
      s.debt -= n;
      recordDebtRepaymentHistory(s, n);
      break;
    }
    case "drawCorporateCard": {
      drawCorporateCard(s, d.amount, pay);
      break;
    }
    case "payCorporateCard": {
      payCorporateCard(s, d.amount, pay);
      break;
    }
    case "requestCreditIncrease": {
      requestCreditIncrease(s);
      break;
    }
    case "releasePersonalGuarantee": {
      releasePersonalGuarantee(s);
      break;
    }
    case "borrow": {
      const n = num(d.amount, 1, credit(s));
      pay(s, null, "Loan", n);
      s.loans.push(term(n, s.week));
      s.debt += n;
      break;
    }
    case "repay": {
      const n = num(d.amount, 1, termDebtOf(s));
      let remaining = n;
      for (const loan of s.loans) {
        const payment = Math.min(remaining, loan.balance);
        loan.balance -= payment;
        remaining -= payment;
      }
      s.loans = s.loans.filter((x) => x.balance);
      pay(s, null, "Repayment", -n);
      s.debt -= n;
      recordDebtRepaymentHistory(s, n);
      break;
    }
    case "brand":
      s.brands.push({
        id: s.brands.length,
        title: name(d.title),
        description: String(d.description || "").trim().slice(0, 200),
        characters: String(d.characters || "").trim().slice(0, 200),
        canon: String(d.canon || "").trim().slice(0, 200),
        confidence: 50,
        recognition: 0,
        loyalty: 0,
        fatigue: 0,
        universe: d.universe !== "" && d.universe != null ? +d.universe : null,
        hiatus: false,
        hiatusSince: null,
        rebootCount: 0,
      });
      break;
    case "editBrand": {
      const b = s.brands[brand(d.id)];
      b.characters = name(d.characters);
      b.canon = name(d.canon);
      break;
    }
    case "attach":
      check(
        f &&
          (!f.cast || !s.empire.ips.some((x) => x.brand === +d.brand)) &&
          !f.distributionOnly &&
          !f.brands.length &&
          f.stage !== "Cancelled",
      );
      f.primaryBrand = brand(d.brand);
      assertBrandTargetable(s, f.primaryBrand);
      f.participatingBrands = [];
      syncFilmBrands(f);
      if (f.stage === "Library") updateBrands(s, f);
      log(s, f, "Joined " + s.brands[d.brand].title);
      break;
    case "setAudience": {
      check(f, "Choose a film");
      check(
        canEditFilmAudience(s, f),
        "This film's target audience cannot be changed",
      );
      const next = canonicalAudience(d.audience);
      check(next && AUDIENCES.includes(next), "Choose a target audience");
      const prev = filmAudience(f);
      f.audience = next;
      if (prev !== next) log(s, f, "Target audience set to " + next);
      if (f.stage === "Scheduled") f.estimate = releasePower(s, f);
      break;
    }
    case "buy":
    case "create": {
      const purchased = action === "buy",
        item = purchased ? s.market.find((x) => x.id === +d.id) : d;
      check(item && genres.includes(item.genre), "Script unavailable");
      const brandSet = new Set();
      if (Array.isArray(d.brands)) {
        for (const b of d.brands)
          if (b !== "" && b != null) brandSet.add(brand(b));
      }
      if (d.brand != null && d.brand !== "") brandSet.add(brand(d.brand));
      if (d.kind === "Crossover") {
        if (d.other != null && d.other !== "") brandSet.add(brand(d.other));
        for (const [k, v] of Object.entries(d)) {
          if (k.startsWith("crossover_") && v)
            brandSet.add(brand(k.slice("crossover_".length)));
        }
        check(brandSet.size >= 2, "Select at least two franchises");
      }
      const brands = [...brandSet];
      const primaryBrand =
        d.primaryBrand !== "" && d.primaryBrand != null
          ? brand(d.primaryBrand)
          : d.brand !== "" && d.brand != null
            ? brand(d.brand)
            : (brands[0] ?? null);
      for (const id of brands) assertBrandTargetable(s, id);
      if (primaryBrand != null) assertBrandTargetable(s, primaryBrand);
      const participatingBrands = brands.filter((id) => id !== primaryBrand);
      const orderedBrands = primaryBrand != null ? [primaryBrand, ...participatingBrands] : [];
      const filmUni =
        d.universe !== "" && d.universe != null
          ? +d.universe
          : primaryBrand != null
            ? (s.brands[primaryBrand]?.universe ?? null)
            : null;
      const x = {
        id: ++s.seq,
        title: name(item.title),
        genre: item.genre,
        secondary: d.secondary || "",
        audience: resolveAudience({
          audience: d.audience ?? (purchased ? item.audience : null),
          genre: item.genre,
          rating: d.rating || item.rating || "PG-13",
        }),
        rating: d.rating || item.rating || "PG-13",
        premise: name(item.premise, 1000),
        budget: num(item.budget, 200, s.rules ? 100000000 : 750000),
        target: +item.budget,
        brands: orderedBrands,
        primaryBrand,
        participatingBrands,
        universe: filmUni,
        sagaId: d.sagaId !== "" && d.sagaId != null ? +d.sagaId : null,
        phaseId: d.phaseId !== "" && d.phaseId != null ? +d.phaseId : null,
        postCredits: [],
        kind: d.kind || "Original",
        script: item.script || 0,
        revisions: 0,
        contracts: [],
        cost: 0,
        revenue: 0,
        dom: 0,
        int: 0,
        weekly: [],
        history: [],
        staffProducers: [],
      };
      s.films.push(x);
      if (!purchased && d.subsidiaryId !== "" && d.subsidiaryId != null) {
        assignFilmSubsidiary(s, x, d.subsidiaryId);
      }
      if (purchased) {
        x.writer = item.writer;
        pay(s, x, "Rights", -item.price);
        s.market = s.market.filter((y) => y !== item);
        log(s, x, "Rights acquired");
      }
      stage(s, x, purchased ? "Review" : "Development");
      if (d.streamingOriginal) {
        check(s.empire?.service, "Launch a streaming service first");
        empireAction(s, x, "format", { format: d.streamFormat === "Series" ? "Series" : "Film" }, pay);
      }
      break;
    }
    case "write": {
      at("Review", "Development");
      const weeks = Math.max(
        2,
        num(d.weeks, 2, 24) - (novuxProductionModifiers(s, f).preWeekCut || 0),
      );
      if (d.writer === "PLAYER") {
        if (d.coWriter !== "" && d.coWriter != null) {
          const co = s.people[+d.coWriter];
          check(hasRole(co, "Writer", s) && freeForFilm(s, co, f.id), "Choose an available co-writer");
          const coFee = s.rules?.freeCast ? 0 : cultureAdjustedTalentFee(s, co, "Writer", f, Math.ceil(fee(co, "Writer") * 0.65));
          pay(s, f, "Co-writer · " + co.name, -coFee);
          co.until = Math.max(co.until, s.week + weeks);
          f.coWriter = co.id;
        } else {
          delete f.coWriter;
        }
        if (f.stage === "Review") f.revisions++;
        f.writer = "PLAYER";
        const curRoles = filmFounderRoles(f);
        if (!curRoles.includes("Writer")) f.founderRoles = [...curRoles, "Writer"];
        stage(s, f, "Writing", weeks);
        break;
      }
      const p = s.people[d.writer],
        r = p && booking(s, f, p, -1, { commit: true }),
        price = r?.revision
          ? 0
          : (r?.x.price ?? num(d.price, 1, s.rules ? 1000000 : 100000));
      check(
        hasRole(p, "Writer", s) &&
          (r ||
            s.rules?.accept ||
            s.rules?.freeCast ||
            price >=
              cultureAdjustedTalentFee(
                s,
                p,
                "Writer",
                f,
                Math.ceil(
                  fee(p, "Writer") *
                    (0.85 -
                      (p.loyalty || 0) / 600 +
                      (d.exclusive ? 0.15 : 0) +
                      s.level * 0.05 +
                      (weeks < 5 ? 0.2 : 0)),
                ),
              )),
        "Offer rejected. Try a higher fee or allow more time.",
      );
      // Capture only the outside booking, never another player commission.
      const concurrent = s.films.filter(
        (x) => x.stage === "Writing" && x.writer === p.id,
      );
      f.previousUntil = concurrent.length
        ? Math.min(...concurrent.map((x) => x.previousUntil || 0))
        : p.until;
      hire(s, f, p, false, s.rules?.freeCast ? 0 : price, weeks, r, "Writer");
      signTerms(
        s,
        f,
        p,
        r?.revision
          ? { bonus: 0, backend: 0, exclusive: r.a.exclusive }
          : r
            ? {
                bonus: r.a.bonus,
                backend: r.a.backend,
                exclusive: r.a.exclusive,
              }
            : d,
      );
      if (d.coWriter !== "" && d.coWriter != null) {
        const co = s.people[+d.coWriter];
        check(
          hasRole(co, "Writer", s) && co.id !== p.id && freeForFilm(s, co, f.id),
          "Choose an available co-writer",
        );
        const coFee = s.rules?.freeCast ? 0 : cultureAdjustedTalentFee(s, co, "Writer", f, Math.ceil(fee(co, "Writer") * 0.65));
        pay(s, f, "Co-writer · " + co.name, -coFee);
        co.until = Math.max(co.until, s.week + weeks);
        f.coWriter = co.id;
      } else {
        delete f.coWriter;
      }
      if (f.stage === "Review") f.revisions++;
      f.writer = p.id;
      stage(s, f, "Writing", weeks);
      break;
    }
    case "approve":
      at("Review");
      check(
        !reservations(s, f).some(({ x }) => x.slot === -1 && !x.started),
        "Commission or release the reserved writer first",
      );
      stage(s, f, "Casting");
      reactToGreenlight(s, f);
      break;
    case "hold":
      check(f && ["Review", "Development", "Casting"].includes(f.stage));
      f.hold = !f.hold;
      log(s, f, f.hold ? "On hold" : "Resumed");
      break;
    case "cancel": {
      check(f && active(f) && !f.release);
      for (const p of s.people) if (p.job === f.id) releaseJob(s, f, p);
      if (f.stage === "Writing") releaseWriter(s, f);
      if (f.partner) {
        pay(s, f, "Festival advance repayment", -f.offer);
        log(s, f, "Festival advance returned");
      }
      f.remaining = 0;
      delete f.entry;
      f.event = null;
      f.hold = false;
      for (const t of f.contracts) if (t.usedOption && s.people[t.id]) s.people[t.id].options++;
      releaseRoles(s, f);
      stage(s, f, "Cancelled");
      roadmapWeek(s, false);
      break;
    }
    case "queueShoot": {
      at("Casting");
      const { cast, castMeta, budget, coDirector } = quote(s, d);
      const weeks = num(d.weeks, 3, 52);
      const conflicts = checkSchedulingConflicts(
        s,
        [...cast.map((p) => p.id), ...(coDirector && !coDirector.isPlayer ? [coDirector.id] : [])],
      );
      const startWeek = Math.max(
        s.week + 1,
        num(
          d.startWeek != null && d.startWeek !== ""
            ? d.startWeek
            : Math.max(s.week + 1, conflicts.earliestFreeWeek),
          s.week + 1,
          s.week + 104,
        ),
      );
      f.budget = budget;
      f.queuedShoot = { ...d, id: f.id, weeks };
      applyStaffProducersFromForm(s, f, d);
      f.queuedCast = [
        ...cast.map((p) => p.id),
        ...(coDirector && !coDirector.isPlayer ? [coDirector.id] : []),
      ];
      f.castMeta = castMeta;
      f.queueStart = startWeek;
      f.queueWeeks = weeks;
      stage(s, f, "Queued", startWeek - s.week);
      news(s, f.title + " queued to begin filming " + date(s, startWeek));
      break;
    }
    case "shoot": {
      at("Casting", "Queued");
      if (!s.rules?.noCapacity)
        check(
          activeFilming(s) < filmingCapacity(s),
          "Studio filming capacity full (" +
            activeFilming(s) +
            "/" +
            filmingCapacity(s) +
            "). Expand soundstages or production crews, or wait for a shoot to wrap.",
        );
      const {
        cast,
        castMeta,
        fees,
        total,
        budget,
        remaining,
        producer,
        producerFee,
        coDirector,
        coFee,
      } = quote(s, d);
      if (s.rules?.unlimited && total > available(s))
        pay(s, null, "Sandbox capital", total - available(s));
      check(total <= available(s), "Cannot cover filming and fees");
      f.budget = budget;
      const bondFee = completionBondFee(s, budget);
      if (bondFee > 0) pay(s, f, "Completion bond", -bondFee);
      delete f.queuedShoot;
      delete f.queuedCast;
      delete f.queueStart;
      delete f.queueWeeks;
      if (producer) {
        pay(s, f, "Producer · " + producer.name, -producerFee);
        f.producer = producer.id;
        producer.job = f.id;
      } else {
        delete f.producer;
      }
      applyStaffProducersFromForm(s, f, d);
      const vs = virtualStageInfo(s);
      f.virtualTier = vs.tier;
      clearShoot(s, f, pay);
      if (f.series) {
        f.episodes = num(d.episodes, 1);
        f.perEpisode = +d.budget;
        f.cadence = d.cadence === "Weekly" ? "Weekly" : "Binge";
        f.showrunner = filmFounderRoles(f).includes("Showrunner") ? "PLAYER" : f.writer;
      }

      if (f.series) f.target *= f.episodes;
      f.cast = cast.map((p) => p.id);
      f.castMeta = castMeta;
      hireQuotedCoDirector(s, f, d, coDirector, coFee);
      // Preserve franchise continuity on crossovers & shared-universe appearances
      // without overwriting primaryBrand.
      for (const meta of castMeta) {
        if (!meta.characterId) continue;
        const ch = s.characters.find((c) => c.id === meta.characterId);
        if (ch && ch.brand != null && ch.brand !== primaryBrandOf(f)) {
          if (f.kind === "Crossover" || (s.brands[ch.brand]?.universe != null && s.brands[ch.brand]?.universe === f.universe)) {
            if (!Array.isArray(f.participatingBrands)) f.participatingBrands = [];
            if (!f.participatingBrands.includes(ch.brand)) {
              f.participatingBrands.push(ch.brand);
              syncFilmBrands(f);
            }
          }
        }
      }
      if (cast[0]?.isPlayer) {
        f.directorIsPlayer = true;
        const curRoles = filmFounderRoles(f);
        if (!curRoles.includes("Director")) f.founderRoles = [...curRoles, "Director"];
      }
      cast.forEach((p, i) => {
        if (p.isPlayer) return;
        const meta = i > 0 ? castMeta[i - 1] : null;
        const r = booking(s, f, p, i, {
          commit: true,
          role: meta?.role,
          characterId: meta?.characterId,
          character: meta?.character,
        });
        hire(s, f, p, !r && !!d.multi && !p.options, fees[i], 0, r, i === 0 ? "Director" : "Actor");
        signTerms(
          s,
          f,
          p,
          r
            ? {
                bonus: r.a.bonus,
                backend: r.a.backend,
                exclusive: r.a.exclusive,
              }
            : d,
        );
      });
      syncRoles(s, f);
      evaluateCastingReception(s, f);
      f.remaining = remaining;
      f.chemistry = castChemistry(s, f.cast.slice(1), roll);
      const deagingFit = novuxProductionModifiers(s, f).deagingFitBonus || 0;
      if (deagingFit) {
        const olderStar = (f.cast || []).slice(1).some((id) => {
          const p = id === "PLAYER" ? null : s.people[id];
          return p && (p.age || 0) >= 50;
        });
        if (olderStar) f.chemistry = Math.min(40, (f.chemistry || 0) + deagingFit);
      }
      f.bonus = 0;
      const baseWeeks = num(d.weeks, 3, 52);
      const shootFacFx = projectFacilityModifiers(s, { genre: f.genre, phase: "filming", usesVirtualProduction: (vs.tier || 0) > 0 });
      const weekReduction = Math.min(
        FACILITY_MODIFIER_CAPS.maxShootWeekReduction,
        Math.max(vs.weekReduction || 0, Math.floor(baseWeeks * (shootFacFx.speedBonus || 0))),
      );
      const shootWeeks = Math.max(
        3,
        baseWeeks - weekReduction - (novuxProductionModifiers(s, f).shootWeekCut || 0),
      );
      const rentalFilm = cultureAdjustedProductionCost(s, filmingRentalFee(s));
      if (rentalFilm > 0)
        pay(s, f, filmingRentalLabel(s) || "Rented stages & contracted crew", -rentalFilm);
      stage(s, f, "Filming", shootWeeks);
      break;
    }
    case "replaceActor": {
      at("Filming");
      const slot = num(d.slot, 1, f.cast.length - 1);
      const oldId = f.cast[slot];
      const old = oldId === "PLAYER" ? null : s.people[oldId],
        p = s.people[+d.actor];
      check(
        hasRole(p, "Actor", s) &&
          p !== old &&
          !f.cast.includes(p.id) &&
          (!old || !f.contracts.some((t) => t.id === old.id && t.control)),
        "Actor cannot be replaced",
      );
      check(free(s, p), "Talent is already booked");
      if (old) {
        for (const fired of f.contracts) {
          if (fired.id !== old.id) continue;
          fired.bonus = fired.backend = fired.box = 0;
          fired.control = false;
          if (fired.usedOption) {
            old.options++;
            fired.usedOption = false;
          }
        }
        releaseRoles(s, f, old.id);
        releaseJob(s, f, old);
      }
      const meta = f.castMeta?.[slot - 1];
      const r = booking(s, f, p, slot, {
        commit: true,
        role: meta?.role,
        characterId: meta?.characterId,
        character: meta?.character,
      });
      const roleScale = meta?.role === "Cameo" ? 0.45 : 1;
      const price = s.rules?.freeCast
        ? 0
        : discountedTalentQuote(s, r?.x.price ?? Math.ceil(fee(p) * roleScale));
      hire(s, f, p, false, price, 0, r);
      signTerms(
        s,
        f,
        p,
        r
          ? {
              bonus: r.a.bonus,
              backend: r.a.backend,
              exclusive: r.a.exclusive,
            }
          : d,
      );
      if (old) old.loyalty = clamp((old.loyalty || 0) - 10);
      f.cast[slot] = p.id;
      syncRoles(s, f);
      f.chemistry = castChemistry(s, f.cast.slice(1), roll);
      if (!s.rules?.noDelay) {
        f.left += 2;
        f.duration += 2;
      }
      f.delayed = s.week + 1;
      announce(
        s,
        "creative",
        f.id,
        p.name + " replaces " + (old ? old.name : s.producer || "President") + " on " + f.title,
        "The production has adjusted its casting.",
      );
      break;
    }
    case "replaceDirector": {
      at("Filming");
      const oldId = f.cast[0];
      const old = oldId === "PLAYER" ? null : s.people[oldId],
        p = s.people[d.director];
      check(
        hasRole(p, "Director", s) &&
          p !== old &&
          p.id !== f.coDirector &&
          !f.authority &&
          !f.replaced &&
          (!old || !f.contracts.some((t) => t.id === old.id && t.control)),
        "Director is protected",
      );
      check(free(s, p), "Talent is already booked");
      if (old) {
        for (const fired of f.contracts) {
          if (fired.id !== old.id) continue;
          fired.bonus = fired.backend = fired.box = 0;
          fired.control = false;
          if (fired.usedOption) {
            old.options++;
            fired.usedOption = false;
          }
        }
        releaseRoles(s, f, old.id);
        releaseJob(s, f, old);
      } else if (oldId === "PLAYER") {
        f.directorIsPlayer = false;
      }
      const r = booking(s, f, p, 0, { commit: true });
      const price = s.rules?.freeCast
        ? 0
        : discountedTalentQuote(s, r?.x.price ?? cultureAdjustedTalentFee(s, p, "Director", f, fee(p, "Director")));
      hire(s, f, p, false, price, 0, r);
      signTerms(
        s,
        f,
        p,
        r
          ? {
              bonus: r.a.bonus,
              backend: r.a.backend,
              exclusive: r.a.exclusive,
            }
          : d,
      );
      if (old) old.loyalty = clamp((old.loyalty || 0) - 12);
      f.cast[0] = p.id;
      f.left += 2;
      f.delayed = s.week + 1;
      f.replaced = true;
      announce(
        s,
        "creative",
        f.id,
        p.name + " replaces " + (old ? old.name : s.producer || "President") + " on " + f.title,
        "The production has added two weeks to its schedule.",
      );
      break;
    }
    case "dropCoDirector": {
      at("Filming");
      check(f.coDirector != null, "No co-director is attached");
      const coId = f.coDirector;
      const co = coId === "PLAYER" ? null : s.people[coId];
      if (co) {
        for (const fired of f.contracts) {
          if (fired.id !== co.id) continue;
          fired.bonus = fired.backend = fired.box = 0;
          fired.control = false;
          if (fired.usedOption) {
            co.options++;
            fired.usedOption = false;
          }
        }
        releaseRoles(s, f, co.id);
        releaseJob(s, f, co);
        co.loyalty = clamp((co.loyalty || 0) - 8);
      } else if (coId === "PLAYER" && f.cast?.[0] !== "PLAYER") {
        const curRoles = filmFounderRoles(f);
        f.founderRoles = curRoles.filter((r) => r !== "Director");
      }
      delete f.coDirector;
      announce(
        s,
        "creative",
        f.id,
        (co ? co.name : s.producer || "President") + " steps down as co-director on " + f.title,
        "The production will continue with its lead director.",
      );
      break;
    }
    case "resolve": {
      if (d.choice === "delay" || d.choice === "replace")
        f.delayed = s.week + 1;
      check(f?.event);
      check(
        d.choice !== "cut" ||
          (f.authority !== "Director" && !f.contracts.some((x) => x.control)),
        "Creative control prevents cuts",
      );
      check(!(s.rules?.noExit && d.choice === "replace"));
      if (d.choice === "pay") {
        pay(s, f, "Intervention", -f.event.price);
        f.bonus += 5;
      } else if (d.choice === "replace") {
        check(f.event.text === "Lead threatens to walk");
        const slot = num(d.slot ?? f.event.slot ?? 1, 1, f.cast.length - 1);
        const p = s.people[+d.actor];
        check(
          hasRole(p, "Actor", s) && !f.cast.slice(1).includes(p.id),
          "Choose an actor outside the current cast",
        );
        check(freeForFilm(s, p, f.id), "Talent is already booked");
        const departed = f.cast[slot] === "PLAYER" ? null : s.people[f.cast[slot]];
        if (departed) {
          releaseJob(s, f, departed);
          for (const previous of f.contracts) {
            if (previous.id !== departed.id) continue;
            previous.bonus = previous.backend = previous.box = 0;
            previous.control = false;
            if (previous.usedOption) {
              previous.usedOption = false;
              departed.options++;
            }
          }
          releaseRoles(s, f, departed.id);
        }
        const meta = f.castMeta?.[slot - 1];
        const r = booking(s, f, p, slot, {
          commit: true,
          role: meta?.role,
          characterId: meta?.characterId,
          character: meta?.character,
        });
        const roleScale = meta?.role === "Cameo" ? 0.45 : 1;
        const price = s.rules?.freeCast
          ? 0
          : (r?.x.price ?? Math.ceil(fee(p) * roleScale));
        hire(s, f, p, false, price, 0, r);
        signTerms(
          s,
          f,
          p,
          r
            ? {
                bonus: r.a.bonus,
                backend: r.a.backend,
                exclusive: r.a.exclusive,
              }
            : {},
        );
        departed.loyalty = clamp((departed.loyalty || 0) - 10);
        news(s, departed.name + " leaves " + f.title);
        f.cast[slot] = p.id;
        syncRoles(s, f);
        f.chemistry = castChemistry(s, f.cast.slice(1), roll);
        if (!s.rules?.noDelay) {
          f.left += 2;
          f.duration += 2;
        }
      } else if (d.choice === "delay") {
        if (!s.rules?.noDelay) {
          f.left += 2;
          f.duration += 2;
        }
      } else {
        check(d.choice === "cut");
        f.bonus -= 10;
      }
      if (d.choice === "cut")
        for (const id of f.cast)
          if (s.people[id]) s.people[id].loyalty = clamp((s.people[id].loyalty || 0) - 4);
      log(s, f, f.event.text + " · " + d.choice);
      f.event = null;
      break;
    }
    case "post": {
      at("Post");
      if (!s.rules?.noCapacity)
        check(
          activePost(s) < postCapacity(s),
          "Post-production capacity full (" +
            activePost(s) +
            "/" +
            postCapacity(s) +
            "). Expand post-production facilities or wait for a film to finish.",
        );
      let total = 0,
        boost = 0,
        discountSaved = 0;
      const postBenefits = operatingDivisionBenefits(s);
      const postDiscount = postBenefits.postSpendDiscount || 0;
      const novuxPostPreview = novuxProductionModifiers(s, f);
      const novuxPostDisc = novuxPostPreview.postCostDisc || 0;
      for (const key of [
        "editing",
        "effects",
        "sound",
        "reshoots",
        "testing",
      ]) {
        const n = num(d[key]);
        let charged =
          postDiscount && POST_HOUSE_DISCOUNT_KEYS.includes(key)
            ? discountedPostSpend(n, postDiscount)
            : n;
        if (key === "sound") charged = discountedSoundPostSpend(s, charged);
        if (novuxPostDisc && ["editing", "effects", "sound"].includes(key))
          charged = Math.max(0, Math.round(charged * (1 - novuxPostDisc)));
        pay(s, f, key, -charged);
        f[key] = n;
        total += n;
        discountSaved += Math.max(0, n - charged);
        if (key !== "testing")
          boost +=
            Math.min(6, Math.sqrt(n / f.budget) * 17) *
            (key === "effects" && ["Action","Fantasy","Sci-Fi","Superhero","Disaster","War","Historical Epic","Animation"].includes(f.genre) ? 1.6 : 1);
      }
      const novuxPost = novuxProductionModifiers(s, f);
      const rePost = projectFacilityModifiers(s, { genre: f.genre, phase: "post" });
      const prodFx = departmentOperationalEffects(s);
      const craftBonus = Math.round((novuxPost.qualityBonus || 0) * 0.4 + (rePost.qualityBonus || 0) * 0.4 + ownedFacilityCraftBonus(s) + (prodFx.productionCraftBonus || 0));
      const rentalPost = cultureAdjustedProductionCost(s, postRentalFee(s));
      if (rentalPost > 0) pay(s, f, "Outside post-production house rental", -rentalPost);
      f.quality = f.override?.quality ?? clamp(f.cut + boost + craftBonus - 10 + (postBenefits.postQualityBonus || 0));
      recordPostHouseFilmFinished(s, discountSaved);
      if (runtimeSubmitted(d.runtime)) applyChosenRuntime(s, f, d.runtime);
      const basePostWeeks = 2 + Math.ceil(total / 2000) + (f.reshoots ? 2 : 0);
      const postReduction = Math.min(
        FACILITY_MODIFIER_CAPS.maxPostWeekReduction,
        Math.floor(basePostWeeks * (rePost.speedBonus || 0)),
      );
      stage(
        s,
        f,
        "Finishing",
        Math.max(2, basePostWeeks - postReduction - (novuxPost.postWeekCut || 0)),
      );
      break;
    }
    case "testScreen": {
      at("Marketing");
      check(!f.entry, "Wait for the festival decision");
      const count = f.testScreening?.count || 0;
      check(count < 2, "Maximum of two test screenings per cut");
      const cost = num(d.cost != null && d.cost !== "" ? d.cost : 150, 50, 2000);
      pay(s, f, "Test screening", -cost);
      const spread = Math.max(6, Math.round(28 - Math.sqrt(cost) * 0.55));
      const score = clamp(
        (f.quality || 55) + Math.round((random(s) - 0.5) * spread),
      );
      const criticEstimate = clamp(
        Math.round(0.7 * (f.quality || 55) + 0.3 * (f.script || 55)) +
          Math.round((random(s) - 0.5) * spread),
      );
      const metrics = [
        ["Script", f.script || 50],
        ["Performances", Math.min(100, 50 + (f.chemistry || 0))],
        ["Visuals", Math.min(100, 45 + Math.sqrt((f.effects || 0) / Math.max(1, f.budget || 1)) * 120)],
        ["Pacing", Math.min(100, 45 + Math.sqrt((f.editing || 0) / Math.max(1, f.budget || 1)) * 120)],
      ];
      metrics.sort((a, b) => Number(a[1]) - Number(b[1]));
      const weakestArea = String(metrics[0][0]);
      const notes =
        score >= 82
          ? "Test audiences responded enthusiastically; minor polish only."
          : score >= 65
            ? "Solid audience reception; strengthening " +
              weakestArea.toLowerCase() +
              " could elevate word of mouth."
            : "Mixed test screening; targeted reshoots focused on " +
              weakestArea.toLowerCase() +
              " are recommended.";
      f.testing = Math.max(f.testing || 0, cost);
      f.feedback = score;
      f.testScreening = {
        week: s.week,
        score,
        criticEstimate,
        weakestArea,
        notes,
        count: count + 1,
      };
      log(
        s,
        f,
        "Test screening #" +
          (count + 1) +
          " · audience estimate " +
          score +
          "/100 (" +
          weakestArea +
          " flagged)",
      );
      break;
    }
    case "reshoot": {
      at("Marketing");
      check(!f.entry, "Wait for the festival decision");
      const count = f.reshootCount || (f.extra ? 1 : 0);
      check(
        (f.testing || f.testScreening || d.focus) && count < 2,
        "Additional shoot unavailable",
      );
      const scaleKind = d.scale === "Targeted" ? "Targeted" : "Extensive";
      const focus = ["Script", "Performances", "Visuals", "Pacing"].includes(
        d.focus,
      )
        ? d.focus
        : f.testScreening?.weakestArea || "Pacing";
      const rate = scaleKind === "Targeted" ? 0.08 : 0.15;
      const weeks = scaleKind === "Targeted" ? 2 : 3;
      const reshootFx = novuxProductionModifiers(s, f);
      const cost = Math.max(
        1,
        Math.ceil(f.budget * rate * (1 - (reshootFx.reshootCostDisc || 0))),
      );
      pay(s, f, "Additional photography (" + focus + ")", -cost);
      f.extra = true;
      f.reshootCount = count + 1;
      const matchedWeakness =
        f.testScreening?.weakestArea && f.testScreening.weakestArea === focus
          ? 2
          : 0;
      const gain =
        (scaleKind === "Targeted" ? 2 + roll(s, 6) : 3 + roll(s, 9)) +
        matchedWeakness +
        (reshootFx.reshootQualityBonus || 0);
      f.quality = f.override?.quality ?? clamp((f.quality || 50) + gain);
      if (focus === "Script") f.script = clamp((f.script || 50) + Math.ceil(gain * 0.7));
      if (focus === "Performances") f.chemistry = Math.min(40, (f.chemistry || 0) + Math.ceil(gain * 0.6));
      if (focus === "Visuals") f.effects = (f.effects || 0) + Math.round(cost * 0.4);
      (f.reshootHistory ??= []).push({
        week: s.week,
        scale: scaleKind,
        focus,
        cost,
        gain,
      });
      stage(s, f, "Finishing", weeks);
      break;
    }
    case "shelveFilm": {
      at("Marketing", "Scheduled");
      check(!f.entry, "Wait for the festival decision");
      const writeOff = d.writeOff === true || d.writeOff === "true" || d.writeOff === "on";
      f.release = null;
      f.confirmed = null;
      f.left = 0;
      f.shelvedWeek = s.week;
      f.writtenOff = writeOff;
      if (writeOff) {
        const creditAmt = Math.round((f.cost || 0) * 0.22);
        if (creditAmt > 0) pay(s, f, "Tax write-off", creditAmt, true);
        s.rep = clamp(s.rep - 4);
        s.trust = clamp((s.trust ?? 50) - 6);
        for (const id of new Set(filmCareerIds(f))) {
          const p = s.people[id];
          if (p) p.loyalty = clamp((p.loyalty || 0) - 12);
        }
        announce(
          s,
          "business",
          f.id,
          s.studio + " shelves “" + f.title + "” for tax write-off",
          "The completed film has been permanently vaulted.",
        );
      } else {
        s.trust = clamp((s.trust ?? 50) - 2);
        for (const id of new Set(filmCareerIds(f))) {
          const p = s.people[id];
          if (p) p.loyalty = clamp((p.loyalty || 0) - 4);
        }
      }
      stage(s, f, "Shelved");
      break;
    }
    case "unshelveFilm": {
      at("Shelved");
      check(!f.writtenOff, "Written-off films cannot be released");
      const weeksShelved = Math.max(0, s.week - (f.shelvedWeek || s.week));
      if (weeksShelved > 52) {
        f.buzz = clamp((f.buzz || 0) * 0.5);
      }
      delete f.shelvedWeek;
      stage(s, f, "Marketing");
      news(s, f.title + " removed from vault and cleared for release planning");
      break;
    }
    case "market": {
      at("Marketing");
      if (f.original)
        check(
          future(s, d.wait) >= s.empire.service.launch,
          "Schedule after platform launch",
        );
      if (f.original)
        check(d.strategy === "Streaming", "Choose streaming for an original");
      check(!f.entry, "Wait for festival selection");
      check(!f.indieSale && f.stage !== "Sold", "This film was sold at the Indie Auction");
      if (f.rightsExpireWeek != null && s.week >= f.rightsExpireWeek)
        check(false, "These distribution rights have expired");
      if (f.distributionOnly && f.theatricalRights === false && d.strategy !== "Streaming")
        check(false, "This deal does not include theatrical rights");
      if (
        d.strategy === "Streaming" &&
        f.distributionOnly &&
        f.streamingRights === false &&
        !f.ipRights?.ownership
      )
        check(false, "This deal does not include streaming rights");
      check(
        d.strategy !== "Streaming" ||
          !["opening", "weekly", "total"].some((k) => f.override?.[k] != null),
        "Choose a theatrical release for directed grosses",
      );
      planDate(s, f, future(s, d.wait), true);
      if (d.intlWait != null && d.intlWait !== "") f.intlRelease = future(s, d.intlWait);
      else f.intlRelease = f.release;
      const booked = forecast(s, f, d);
      Object.assign(f, {
        ads: booked.ads,
        release: booked.release,
        strategy: booked.strategy,
        releaseFormats: booked.releaseFormats,
        multiFormatMultiplier: booked.multiFormatMultiplier,
        distribution: booked.distribution,
        awareness: booked.awareness,
        estimate: booked.estimate,
      });
      if (d.strategy !== "Streaming" && !f.original) {
        if (d.agreementId != null && d.agreementId !== "") assignFilmDistribution(s, f.id, d.agreementId);
        else if (d.agreementId === "" || d.agreementId === "self") assignFilmDistribution(s, f.id, "self");
        bookTheatricalRelease(s, f, f.release);
        f.estimate = releasePower(s, f);
      }
      const mktFrac = playerMarketingFraction(f) * marketingCostShare(s, f);
      const mktDeptFx = departmentOperationalEffects(s);
      f.adsPaid = s.rules?.freeAds
        ? 0
        : discountedMarketingSpend(
            s,
            Math.round(f.ads * mktFrac * (1 - (mktDeptFx.marketingCostDiscount || 0))),
          );
      const distPaid = Math.round(f.distribution * mktFrac * (1 - (mktDeptFx.distributionOpsDiscount || 0) * 0.5));
      pay(s, f, "Marketing", -f.adsPaid);
      pay(s, f, "Distribution", -distPaid);
      f.confirmed = f.release;
      stage(s, f, "Scheduled", f.release - s.week);
      break;
    }
    case "license":
      at("Library");
      check(
        !f.distributionOnly &&
          f.onAir == null &&
          !f.deals?.some((o) => s.week < o.end) &&
          s.week >= f.license,
        "Rights still under contract",
      );
      pay(
        s,
        f,
        "Licensing",
        Math.round(((100 + gross(f) * 0.025) * f.audienceScore) / 100),
      );
      f.legacyUntil = f.license = s.week + 52;
      f.offers = [];
      settle(s, f, pay);
      log(s, f, "Licensed for one year");
      break;
    default:
      throw Error("Unknown action");
  }
  if (action !== "advance") restore();
  return s;
}
// Signups accrue after premiere. Use the two ratings available at release.
const reception = (f) => 0.75 * f.audienceScore + 0.25 * f.critics;
function updateBrands(s, f) {
  const primaryId = primaryBrandOf(f);
  for (const id of f.brands) {
    const b = s.brands[id];
    if (!b) continue;
    const isPrimary = id === primaryId;
    const recent = s.films.filter(
      (x) =>
        x !== f &&
        primaryBrandOf(x) === id &&
        x.release <= s.week &&
        s.week - x.release < 36,
    ).length;
    if (isPrimary) {
      b.critical = f.critics;
      b.momentum = clamp(f.original ? reception(f) : 50 + profit(f) / 200);
      b.confidence = clamp((b.confidence ?? 50) + (f.audienceScore - 55) / 4);
      b.recognition = clamp(b.recognition + 8 + Math.sqrt(gross(f)) / 8);
      b.loyalty = clamp(
        b.loyalty + skill(s, "Creative") * 3 + (f.audienceScore - 50) * 0.6,
      );
      b.fatigue = clamp(b.fatigue + recent * 16 + (65 - f.audienceScore) * 0.7);
      b.lastReleaseWeek = s.week;
      b.hiatus = false;
      b.hiatusSince = null;
    } else {
      // Participating crossover franchise gets spillover recognition without full blame or double-counting
      b.recognition = clamp(b.recognition + Math.round((8 + Math.sqrt(gross(f)) / 8) * 0.35));
      b.confidence = clamp((b.confidence ?? 50) + ((f.audienceScore - 55) / 4) * 0.35);
      b.fatigue = clamp(b.fatigue + Math.max(0, Math.round(((65 - f.audienceScore) * 0.7) * 0.25)));
    }
  }
  updateUniverseOnRelease(s, f);
}
function record(s, f, n) {
  const domesticShare =
    f.historicalDomRatio != null
      ? f.historicalDomRatio
      : 0.46 - 0.16 * Math.min(1, (f.budget || 0) / 180000);
  const dom = Math.round(n * domesticShare),
    intl = f.company == null ? boostedInternationalGross(s, n - dom) : n - dom,
    worldwide = dom + intl,
    prev = f.weekly.at(-1)?.total;
  f.dom += dom;
  f.int += intl;
  f.weekly.push({
    dom,
    int: intl,
    total: worldwide,
    change: prev ? Math.round((worldwide / prev - 1) * 100) : 0,
  });
}
function careers(s, f, ids, delta) {
  for (const id of new Set(ids)) {
    const p = s.people[id];
    if (!p) continue;
    ensurePersonRoles(s, p);
    p.credits.push(f.title);
    const filmGross = gross(f);
    p.gross += filmGross;
    const heldRoles = filmRolesForPerson(f, id);
    const activeRoles = heldRoles.length ? heldRoles : [p.role];
    p.roleStats ??= {};
    p.roleSkills ??= {};
    for (const r of activeRoles) {
      p.roleStats[r] ??= { credits: 0, gross: 0, wins: 0, nominations: 0 };
      p.roleStats[r].credits += 1;
      p.roleStats[r].gross += filmGross;
      p.roleSkills[r] = clamp((p.roleSkills[r] ?? p.skill) + 1);
    }
    p.skill = clamp(p.roleSkills[p.role] ?? p.skill + 1);
    const franchiseLift = delta > 0 && f.brands?.length ? 2 : 0;
    p.pop = clamp(p.pop + delta + franchiseLift);
    p.rep = clamp(p.rep + delta * 0.8);
    const quote = Math.round(p.fee * (1 + delta / 90));
    const market = askingFee(p.role, p.pop, p.skill, p.rep);
    p.fee = Math.min(
      FEE_CAP,
      Math.max(
        20,
        quote,
        delta > 0 ? Math.min(market, Math.ceil(p.fee * 1.6)) : 0,
      ),
    );
  }
}
function rivalsTick(s) {
  scheduleRivals(s);
  // Defer unopened titles. Already released films keep their original
  // calendar and finish their runs without missing weekly receipts.
  if (s.rules?.noStudios || s.rules?.noReleases) {
    for (const x of s.competition)
      if (x.release >= s.week) {
        x.release++;
        for (const spot of x.spots || []) spot.week++;
      }
  }
  for (const x of s.competition) {
    const company = resolveBuyer(s, x.company);
    if (!company) continue;
    // Charge rival production spending smoothly before/on release (no free blockbusters!)
    if (!x.done && s.week <= x.release && !x.indieAuctionFilmId && !x.acquiredIndie) {
      chargeRivalProductionTick(s, x, company);
    }
    // Reconsider once when another studio announces a competing release (procedural films only).
    if (
      !x.historicalLive &&
      !s.rules?.noReleases &&
      !s.rules?.noStudios &&
      !company.interval &&
      !x.reconsidered &&
      x.release === s.week + 3 &&
      x.spots?.length &&
      s.films.some((f) => f.announced === x.release)
    ) {
      x.reconsidered = true;
      const now = windowInfo(s, x, x.release),
        later = windowInfo(s, x, x.release + 2);
      const threshold = company.focus === "Blockbusters" ? 0.22 : 0.1;
      if (later.score > now.score + threshold) {
        x.release += 2;
        dated(s, x, x.release - 2);
        for (const spot of x.spots) if (spot.week > s.week) spot.week += 2;
        news(
          s,
          company.label + " moves " + x.title + " to " + date(s, x.release),
        );
      }
    }
    if (
      !s.rules?.noStudios &&
      !s.rules?.noReleases &&
      x.spots?.[0]?.week === s.week
    )
      x.power = Math.round(x.power * 1.08);
    if (x.release > s.week || x.done) continue;
    if (!x.weekly.length)
      x.power = Math.round(x.power * windowInfo(s, x, x.release).score);
    // Dynamic competition during theatrical legs when fresh releases hit the same window
    let legsCompMult = 1;
    if (x.weekly.length > 0 && !s.rules?.noCompetition) {
      const wkInfo = windowInfo(s, x, s.week);
      if (wkInfo.penalty > 1.05) {
        legsCompMult = Math.max(0.72, 1 / (1 + (wkInfo.penalty - 1) * 0.45));
      }
    }
    const rivalEv = eventModifiers(s, { subject: "rival", genre: x.genre });
    const n = Math.round(
      x.power * rivalEv.theatricalMult * legsCompMult * (x.retention ?? 0.57) ** x.weekly.length,
    ),
      c = resolveBuyer(s, x.company);
    record(s, x, n);
    c.gross += n;
    const netShare = Math.round(n * 0.45);
    x.revenue += netShare;
    if (typeof c.workingCapital === "number") c.workingCapital += netShare;
    if (typeof c.capital === "number") c.capital += netShare;
    c.totalStudioRevenue = (c.totalStudioRevenue || 0) + netShare;
    if (x.indieAuctionFilmId) {
      const sold = s.films.find((film) => film.id === x.indieAuctionFilmId);
      if (sold) syncSoldFilmGross(sold, x, s);
      if (x.royaltyPct) settleIndieAuctionRoyalty(s, x, n, pay);
    }
    if (
      x.release === s.week &&
      n > 6500 &&
      !c.brands.some(
        (b) =>
          x.title.startsWith(b.title) ||
          franchiseKey(b.title) === franchiseKey(normalizeFranchiseName(x.title)),
      )
    ) {
      // Name the franchise after the series, not the installment that broke out
      // ("Now You See Me", not "Now You See Me 2").
      c.brands.push({ title: normalizeFranchiseName(x.title), n: 1 });
      if (n >= 15000)
        publish(
          s,
          story(
            s,
            x,
            "Franchises",
            "launch",
            61,
            [
              c.label + " builds a franchise around “" + x.title + "”",
              "“" + x.title + "” launches a new series for " + c.label,
            ],
            [
              c.label +
                " has designated its " +
                x.genre.toLowerCase() +
                " release as the start of a franchise.",
            ],
          ),
        );
      news(s, c.label + " establishes the " + x.title + " franchise");
    }
    if (n < 160) {
      x.done = true;
      delete x.productionCostTarget;
      x.licenseRevenue = Math.round(x.power * 0.04);
      x.revenue += x.licenseRevenue;
      if (typeof c.workingCapital === "number") c.workingCapital += x.licenseRevenue;
      if (typeof c.capital === "number") c.capital += x.licenseRevenue;
      c.totalStudioRevenue = (c.totalStudioRevenue || 0) + x.licenseRevenue;
      if (x.indieAuctionFilmId) {
        if (x.royaltyPct && x.licenseRevenue) settleIndieAuctionRoyalty(s, x, x.licenseRevenue, pay);
        const sold = finishSoldIndieFilm(s, x);
        if (sold) settleFounderFilmCareer(s, sold);
      }
      const rivalBrand = c.brands.find(
        (b) =>
          b.title === x.rivalBrand ||
          x.title === b.title ||
          x.title.startsWith(b.title + " "),
      );
      if (rivalBrand) {
        const finalGross = gross(x);
        rivalBrand.lastWeek = s.week;
        rivalBrand.lastGross = finalGross;
        rivalBrand.peakGross = Math.max(rivalBrand.peakGross || 0, finalGross);
        if (x.title !== rivalBrand.title) {
          rivalBrand.fatigue = clamp(
            (rivalBrand.fatigue || 0) + 14 + Math.max(0, rivalBrand.n - 2) * 5,
          );
          if (
            finalGross < rivalBrand.peakGross * 0.55 ||
            x.audienceScore < 50
          ) {
            rivalBrand.misses = (rivalBrand.misses || 0) + 1;
          } else {
            rivalBrand.misses = 0;
          }
          if (
            rivalBrand.n >= 7 ||
            rivalBrand.misses >= 3 ||
            rivalBrand.fatigue >= 85
          ) {
            rivalBrand.retired = true;
            news(
              s,
              c.label +
                " retires the " +
                rivalBrand.title +
                " franchise after " +
                rivalBrand.n +
                " films",
            );
          } else if (
            rivalBrand.fatigue >= 62 ||
            (rivalBrand.n >= 4 && rivalBrand.misses >= 2)
          ) {
            rivalBrand.hiatusUntil = s.week + 104 + roll(s, 52);
            rivalBrand.fatigue = Math.max(20, rivalBrand.fatigue - 28);
            news(
              s,
              c.label + " puts the " + rivalBrand.title + " franchise on hiatus",
            );
          }
        }
      }
      collaborate(s, x);
      news(s, c.label + " licenses " + x.title + " to Beam");
      careers(s, x, x.crew, x.power > 6500 ? 4 : -1);
      recordActorGenreAffinities(s, x);
    }
  }
}
// Settle the producer share with every remittance so cash earmarked
// for another rights holder is never available for a new shoot.
function remit(s, f, channel, amount) {
  const playerShare = Math.round(amount * playerRevenueFraction(f));
  pay(s, f, channel, playerShare);
  const rate = filmProducerShare(f);
  if (!rate) return;
  const due = Math.round((f.revenue - (f.partner ? f.offer : 0)) * rate);
  pay(s, f, "Producer share", -(due - (f.remitted || 0)), true);
  f.remitted = due;
  const rights = s.distribution?.rights?.find((r) => r.filmId === f.id);
  if (rights) rights.revenueCollected = (rights.revenueCollected || 0) + playerShare;
}
function run(s, f) {
  const stream = f.strategy === "Streaming",
    prev = f.weekly.at(-1);
  if (!prev) {
    f.critics =
      f.override?.critics ??
      clamp(0.7 * f.quality + 0.3 * f.script + roll(s, 29) - 14);
    f.audienceScore =
      f.override?.audienceScore ??
      clamp(
        f.quality + (f.adaptation || 0) + roll(s, 39) - 19 + f.chemistry * 0.35,
      );
    if (isDocumentary(f) && f.override?.critics == null)
      f.critics = clamp(f.critics + documentaryProfile.criticBonus);
    log(
      s,
      f,
      "Opened · critics " + f.critics + " / audience " + f.audienceScore,
    );
  }
  const opening = prev
    ? 0
    : Math.round(
        releasePower(s, f) *
          (0.55 + random(s) * 0.72) *
          (0.68 + f.critics * 0.006 + f.audienceScore * 0.002),
      );
  if (f.original) {
    f.onAir = Math.max(s.week, s.empire.service.launch);
    f.exclusiveHome = true;
    announce(
      s,
      "original",
      f.id,
      f.title + " joins " + s.empire.service.name,
      "Audiences rated the original " + f.audienceScore + " out of 100.",
      -1,
      f.manual,
    );
  } else if (stream) {
    const streamLift = 1 + (novuxProductionModifiers(s, f).streamRevLift || 0);
    remit(s, f, "Streaming", Math.round(opening * streamLift));
  }
  else {
    const maxLegs = f.strategy === "Limited" ? 0.89 : 0.865;
    const cumGross = gross(f);
    const saturation =
      cumGross > 2550000
        ? Math.max(0.48, 1 - (cumGross - 2550000) / 2400000)
        : 1;
    const legs =
      Math.min(
        maxLegs,
        0.18 +
          Math.min(0.07, (f.honors || 0) * 0.018 + (f.nods || 0) * 0.005) +
          f.audienceScore * 0.0058 +
          (f.strategy === "Limited" ? 0.09 : 0) +
          random(s) * 0.1 +
          (isDocumentary(f) ? documentaryProfile.legsBonus : 0),
      ) * saturation;
    let n = prev
      ? Math.round(
          prev.total *
            legs *
            (1 + (seasonal(s, f, s.week).season - 1) * 0.09) *
            (f.weekly.length < 4 &&
            prev.total < 150000 &&
            f.audienceScore > 75 &&
            random(s) < 0.35
              ? 1.65
              : 1),
        )
      : opening;
    const o = f.override;
    if (o) {
      const i = f.weekly.length;
      n = o.weekly?.[i - o.start] ?? n;
      if (!i) n = o.opening ?? n;
      if (o.total != null) {
        const left = o.total - gross(f);
        n =
          i === 31 || i >= Math.max(1, (o.weekly?.length || 0) + (o.start || 0))
            ? left
            : Math.min(left, n);
      }
    }
    record(s, f, n);
    if (!prev) news(s, f.title + " opens to " + money(n) + " worldwide");
    const rentalLift = departmentOperationalEffects(s).theatricalRentalLift || 0;
    const booked = attachedAgreement(s, f);
    const week = f.weekly.at(-1);
    if (!booked || booked.legacy || f.legacyDistribution) {
      const rentalShare = 0.45 + rentalLift;
      const baseReceipts = theatricalReceiptsForRights(f, n, week?.dom, week?.int, rentalShare);
      const economics = theatricalFormatEconomics(s, f, n, rentalShare);
      const unadjusted = Math.round(n * rentalShare);
      const receipts =
        (f.releaseFormats || []).length && unadjusted > 0
          ? Math.round(baseReceipts * (economics.studioReceipts / unadjusted))
          : baseReceipts;
      remit(s, f, "Theatrical rentals", receipts);
    } else {
      settleTheatricalWeek(s, f, n, pay, remit, rentalLift);
    }
    const minRun = minTheatricalRunWeeks(s, f);
    if (
      o?.total != null
        ? gross(f) < o.total
        : (n > Math.max(60, f.weekly[0].total * 0.035) ||
            f.weekly.length < (o?.start || 0) + (o?.weekly?.length || 0) ||
            f.weekly.length < minRun) &&
          f.weekly.length < 32
    )
      return;
  }
  if (f.stage === "In theaters" || f.weekly?.length) completeTheatricalRun(s, f);
  settle(s, f, pay);
  collaborate(s, f);
  if (f.revenue > f.cost * 3)
    news(s, f.title + " breaks out at over three times cost");
  if (!f.original)
    news(
      s,
      f.title + (profit(f) > 0 ? " turns a profit" : " closes at a loss"),
    );
  const success = f.original ? f.audienceScore >= 70 : profit(f) > 0;
  s.rep = clamp(s.rep + (success ? 6 : -3) + (f.critics - 55) / 8);
  careers(s, f, filmCareerIds(f), releaseDelta(f));
  recordActorGenreAffinities(s, f);
  settleFounderFilmCareer(s, f);
  maybeApplyStaffProducerAssist(s, f);
  recordStaffProducerCredits(s, f);
  settlePresidentFilmComp(s, f);
  recordNovuxSphereProof(s, f);
  recordMoonshotFilmUse(s, f);
  updateBrands(s, f);
  f.license = s.week + 8;
  offers(s, f);
  stage(s, f, "Library");
}
function tick(s, f) {
  if (f && filmHasReleased(s, f)) stampFilmReleaseLabel(s, f);
  if (f.hold || f.event || !active(f)) return false;
  const p = s.people[f.writer];
  switch (f.stage) {
    case "Queued": {
      if (f.left > 0) f.left--;
      if (s.week < (f.queueStart || 0)) return false;
      const capOk =
        s.rules?.noCapacity || activeFilming(s) < filmingCapacity(s);
      const castReady = (f.queuedCast || []).every((id) =>
        id === "PLAYER" || free(s, s.people[id]),
      );
      if (!capOk || !castReady || !f.queuedShoot) return false;
      try {
        const d = f.queuedShoot;
        const {
          cast,
          castMeta,
          fees,
          total,
          budget,
          remaining,
          producer,
          producerFee,
          coDirector,
          coFee,
        } = quote(s, d);
        if (!s.rules?.unlimited && total > available(s)) return false;
        if (s.rules?.unlimited && total > available(s))
          pay(s, null, "Sandbox capital", total - available(s));
        f.budget = budget;
        const queuedBond = completionBondFee(s, budget);
        if (queuedBond > 0) pay(s, f, "Completion bond", -queuedBond);
        delete f.queuedShoot;
        delete f.queuedCast;
        delete f.queueStart;
        delete f.queueWeeks;
        if (producer) {
          pay(s, f, "Producer · " + producer.name, -producerFee);
          f.producer = producer.id;
          producer.job = f.id;
        }
        applyStaffProducersFromForm(s, f, d);
        const vs = virtualStageInfo(s);
        f.virtualTier = vs.tier;
        clearShoot(s, f, pay);
        f.cast = cast.map((p) => p.id);
        f.castMeta = castMeta;
        hireQuotedCoDirector(s, f, d, coDirector, coFee);
        cast.forEach((p, i) => {
          if (p.isPlayer) return; // The President is not hired or booked like outside talent.
          const meta = i > 0 ? castMeta[i - 1] : null;
          const r = booking(s, f, p, i, {
            commit: true,
            role: meta?.role,
            characterId: meta?.characterId,
            character: meta?.character,
          });
          hire(s, f, p, !r && !!d.multi && !p.options, fees[i], 0, r);
          signTerms(
            s,
            f,
            p,
            r
              ? {
                  bonus: r.a.bonus,
                  backend: r.a.backend,
                  exclusive: r.a.exclusive,
                }
              : d,
          );
        });
        if (cast[0]?.isPlayer) {
          f.directorIsPlayer = true;
          const curRoles = filmFounderRoles(f);
          if (!curRoles.includes("Director")) f.founderRoles = [...curRoles, "Director"];
        }
        syncRoles(s, f);
        f.remaining = remaining;
        f.chemistry = castChemistry(s, f.cast.slice(1), roll);
        const queuedDeagingFit = novuxProductionModifiers(s, f).deagingFitBonus || 0;
        if (queuedDeagingFit) {
          const olderStar = (f.cast || []).slice(1).some((id) => {
            const p = id === "PLAYER" ? null : s.people[id];
            return p && (p.age || 0) >= 50;
          });
          if (olderStar) f.chemistry = Math.min(40, (f.chemistry || 0) + queuedDeagingFit);
        }
        f.bonus = 0;
        const baseWeeks = num(d.weeks, 3, 52);
        const shootFacFx = projectFacilityModifiers(s, { genre: f.genre, phase: "filming", usesVirtualProduction: (vs.tier || 0) > 0 });
        const weekReduction = Math.min(
          FACILITY_MODIFIER_CAPS.maxShootWeekReduction,
          Math.max(vs.weekReduction || 0, Math.floor(baseWeeks * (shootFacFx.speedBonus || 0))),
        );
        const shootWeeks = Math.max(
          3,
          baseWeeks - weekReduction - (novuxProductionModifiers(s, f).shootWeekCut || 0),
        );
        const rentalFilm = cultureAdjustedProductionCost(s, filmingRentalFee(s));
        if (rentalFilm > 0)
          pay(s, f, filmingRentalLabel(s) || "Rented stages & contracted crew", -rentalFilm);
        stage(s, f, "Filming", shootWeeks);
        return true;
      } catch {
        return false;
      }
    }
    case "Writing": {
      if (--f.left) return false;
      complete(s, f, true);
      const writerIsPlayer = f.writer === "PLAYER" || f.writer == null;
      const p = writerIsPlayer
        ? presidentPerson(s)
        : personOrPlayer(s, f.writer) || { skill: 72, genre: f.genre };
      const writerFit = writerIsPlayer ? presidentFit(s, f, genreFit) : genreFit(p, f);
      const co = f.coWriter != null ? s.people[f.coWriter] : null;
      const coBonus = co
        ? Math.min(
            12,
            Math.max(0, Math.round((co.skill - 40) * 0.14 + genreFit(co, f) * 5)),
          )
        : 0;
      if (co && !co.credits.includes(f.title)) co.credits.push(f.title);
      f.script = clamp(
        skill(s, "Creative") * 4 +
          p.skill * 0.68 +
          coBonus +
          Math.min(14, f.duration) +
          12 * writerFit +
          Math.min(9, 3 * f.revisions) +
          roll(s, 21) -
          7,
      );
      if (isOriginalNonSequelFilm(f)) {
        const scriptBonus = cultureSimulationEffects(s).originalScriptBonus || 0;
        if (scriptBonus) f.script = clamp(Math.round(f.script + scriptBonus));
      }
      f.draftComplete = true;
      stage(s, f, "Review");
      return true;
    }
    case "Filming": {
      const cast = f.cast.map((id) => personOrPlayer(s, id)),
        bill = Math.ceil(f.remaining / f.left);
      f.remaining -= bill;
      pay(s, f, "Photography", -bill, true);
      if (!--f.left) {
        if (f.announced && f.budget >= 10000)
          publish(
            s,
            story(
              s,
              f,
              "Productions",
              "wrap",
              54,
              [
                "“" + f.title + "” wraps principal photography",
                s.studio + " finishes shooting “" + f.title + "”",
              ],
              [
                "Filming has finished on the " +
                  f.genre.toLowerCase() +
                  " production " +
                  (f.announced > s.week
                    ? "ahead of its scheduled " +
                      date(s, f.announced) +
                      " release"
                    : "after its original target week") +
                  ".",
              ],
            ),
          );
        complete(s, f, false);
        cast.forEach((x) => releaseJob(s, f, x));
        releaseCoDirectorJob(s, f);
        const { skillScore, fitScore } = castActingScore(s, f, genreFit);
        const prod =
          f.producer != null
            ? findProducer(s, f.producer)
            : null;
        if (prod) {
          prod.credits ??= [];
          if (prod.job === f.id) prod.job = null;
          if (!prod.credits.includes(f.title)) prod.credits.push(f.title);
        }
        const prodBonus = prod
          ? Math.max(
              0,
              Math.round((prod.skill - 65) * 0.2 + genreFit(prod, f) * 2),
            )
          : 0;
        const virtualBonus = VIRTUAL_STAGES[f.virtualTier || 0]?.qualityBonus || 0;
        // President producing craft: contributes whenever the President produces
        // or executive-produces, including when other producers are attached.
        const founderRolesNow = filmFounderRoles(f);
        const presidentProdBonus =
          founderRolesNow.includes("Producer") || founderRolesNow.includes("Executive Producer")
            ? Math.max(0, Math.round((presidentTalents(s).producing - 65) * 0.2))
            : 0;
        f.cut =
          0.34 * f.script +
          0.28 *
            (cast[0]?.isPlayer ? presidentTalents(s).directing : cast[0].skill) *
            (1 +
              GENRE_AFFINITY_BOOST *
                Math.max(
                  0,
                  cast[0]?.isPlayer ? presidentFit(s, f, genreFit) : genreFit(cast[0], f),
                )) +
          fitScore +
          skillScore +
          f.chemistry * 0.45 +
          f.bonus +
          prodBonus +
          presidentProdBonus +
          virtualBonus +
          Math.min(
            10,
            Math.log2(
              f.budget /
                Math.max(f.target, 400 + (isDocumentary(f) ? 0 : genres.indexOf(f.genre)) ** 2 * 150),
            ) * 8,
          ) +
          Math.min(6, f.duration - 5);
        if (f.coDirector != null) {
          const leadSkill = cast[0]?.isPlayer
            ? presidentTalents(s).directing
            : (cast[0]?.skill ?? 50);
          const coSkill =
            f.coDirector === "PLAYER"
              ? presidentTalents(s).directing
              : (s.people[f.coDirector]?.skill ?? 50);
          f.cut += coDirectorQualityLift(leadSkill, coSkill);
        }
        maybeApplyStaffProducerAssist(s, f);
        recordStaffProducerCredits(s, f);
        stage(s, f, "Post");
        return true;
      }
      const cultureRisk = cultureIncidentRiskMultiplier(s);
      const overrunFx = novuxProductionModifiers(s, f);
      const incidentRisk = cultureRisk * (1 - (overrunFx.overrunRiskCut || 0));
      if (
        !s.rules?.noIncident &&
        scale(s, "frequency") * incidentRisk > 0 &&
        !f.incident &&
        (!skill(s, "Production") ||
          roll(s.empire, 100) > skill(s, "Production") * 18) &&
        ((f.left === Math.floor(f.duration / 2) &&
          (scale(s, "frequency") * incidentRisk >= 1 || random(s) < scale(s, "frequency") * incidentRisk)) ||
          random(s) <
            (castIncidentFactor(cast) * scale(s, "frequency") * incidentRisk) / 500)
      ) {
        f.incident = true;
        const nonPlayerCast = castEntries(f).filter((e) => e.personId !== "PLAYER");
        const text = [
          "Storm damages the set",
          "Director disputes the ending",
          "Lead threatens to walk",
          "Overtime exceeds budget",
          "A stunning new location opens",
        ].filter(
          (x) =>
            !(
              ((s.rules?.noExit || nonPlayerCast.length === 0) && x.startsWith("Lead")) ||
              (s.rules?.noOverrun && x.startsWith("Overtime"))
            ),
        );
        const picked = text[roll(s, text.length)];
        const leadEntry =
          nonPlayerCast.find((e) => e.role === "Lead") || nonPlayerCast[0];
        const overrunPrice = Math.ceil(
          f.budget * 0.1 * (picked.startsWith("Overtime") ? 1 - (overrunFx.overrunCostCut || 0) : 1),
        );
        f.event = {
          text: picked,
          ...(picked === "Lead threatens to walk" && leadEntry
            ? { slot: leadEntry.slot }
            : {}),
          price: Math.max(1, overrunPrice),
        };
        log(s, f, f.event.text);
        return true;
      }
      break;
    }
    case "Finishing":
      if (!--f.left) {
        if (f.testing)
          f.feedback = clamp(
            f.quality + (random(s) - 0.5) * Math.max(12, 45 - f.testing / 4),
          );
        f.finished = s.week;
        stage(s, f, "Marketing");
        return true;
      }
      break;
    case "Scheduled":
      if (!--f.left) {
        f.actualRelease = s.week;
        stage(s, f, f.strategy === "Streaming" ? "Streaming" : "In theaters");
        run(s, f);
        applyPostCredits(s, f);
        return true;
      }
      break;
    case "In theaters":
      // A library film back in theaters on a re-release runs its own multi-week
      // engagement; never re-run the original release (scores, settlement, credits).
      if (isActiveReRelease(f)) return tickReRelease(s, f, pay);
      run(s, f);
      return !active(f);
  }
  return false;
}
function advance(s, n) {
  check(
    s.rules?.unlimited || s.rules?.solvent || isPreFundingProtected(s) || available(s) >= 0,
    "Cover the cash shortfall in Finances before advancing.",
  );
  check(!s.films.some((f) => f.event), "Resolve the production alert first");
  if (!s.legacy) track(s);
  const nextEvent = n === 104;
  while (n--) {
    const protect = guard(s);
    syncProducerPresidentTenures(s);
    s.week++;
    // Structural OpEx + loan interest are charged strictly once per week inside opexWeek(s, pay)
    const facUpkeep = facilityWeeklyUpkeep(s);
    if (facUpkeep > 0) pay(s, null, "Facilities upkeep", -facUpkeep, true);
    const vaultFee = Math.round(15 * (1 - (novuxProductionModifiers(s).vaultCostDisc || 0)));
    for (const sf of s.films) {
      if (sf.stage === "Shelved" && !sf.writtenOff) {
        pay(s, sf, "Vault storage", -vaultFee, true);
        sf.buzz = clamp((sf.buzz || 0) * 0.96);
      }
    }
    serviceDebt(s, pay);
    if (s.week % 52 === 0) {
      s.people.forEach((p) => p.age++);
      if (!s.rules?.noRetire) retire(s);
    }
    if (s.week % 8 === 0) {
      refresh(s);
      if (s.market.length) news(s, "New screenplays listed");
      // Documentary demand stays seed-derived so that specialty slot does not consume RNG.
      // Romance and the original mainstream genres roll demand normally.
      s.demand = s.demand.map((v, i) =>
        genres[i] === DOCUMENTARY
          ? 70 + (((s.seed + i * 2654435761) >>> ((i % 7) * 4)) % 61)
          : 70 + roll(s, 61),
      );
      news(
        s,
        genres[s.demand.indexOf(Math.max(...s.demand))] +
          " leads audience demand",
      );
      s.brands.forEach((b) => (b.fatigue = Math.max(0, b.fatigue - 3)));
    }
    universeRecoveryTick(s);
    agreementWeek(s, pay);
    distributionWeek(s, pay);
    const dateStop = checkDates(s);
    rivalsTick(s);
    for (const f of s.films) commerceWeek(s, f, pay);
    for (const f of acquiredLibraryFilms(s)) commerceWeek(s, f, pay, { acquiredCatalog: true });
    const productionStop = s.films.map((f) => tick(s, f)).some(Boolean);
    const convention = roadmapWeek(s);
    const stop =
      seasonWeek(s, pay) ||
      productionStop ||
      convention ||
      (s.week % 52 === 51 &&
        s.films.some(
          (x) => x.release <= s.week && s.week - x.release < 52 && !x.entered,
        ));
    for (const f of s.films) if (f.stage === "Library") settle(s, f, pay);
    empireWeek(s, pay);
    corporateWeek(s, pay);
    realEstateWeek(s, pay);
    novuxWeek(s, pay);
    moonshotWeek(s, pay);
    ipWeek(s, pay);
    tvWeek(s, pay);
    opexWeek(s, pay);
    // Personal lifestyle + personal asset upkeep come strictly out of personal cash.
    personalLifeWeek(s);
    personalCollegeWeek(s);
    personalCreditWeek(s);
    corporateLifeWeek(s);
    ownershipWeek(s, pay);
    publicMarketsWeek(s);
    startupFinanceWeek(s);
    creditFacilitiesWeek(s, pay);
    execSuiteWeek(s, pay);
    industryEventsWeek(s);
    executiveWeek(s);
    milestones(s);
    track(s);
    evolveFilmRatings(s);
    weeklyCoverage(s);
    if (s.week % 52 === 0) meeting(s, commitment);
    archiveWeek(s);
    protect();
    if (!s.rules?.solvent && !s.rules?.unlimited && !isPreFundingProtected(s) && available(s) < 0) {
      for (const film of s.films.filter((x) => x.stage === "Filming"))
        for (const id of film.cast) {
          const p = s.people[id];
          if (p) p.loyalty = clamp((p.loyalty || 0) - 5);
        }
      if (credit(s) + lineAvailable(s) < -available(s)) {
        s.bankrupt = true;
        publish(s, {
          source: "closure",
          section: "Business",
          angle: "closure",
          score: 98,
          refs: ["s-1"],
          heads: [s.studio + " closes its doors"],
          body: [
            "The studio has ceased operations after exhausting its credit.",
            "It released " +
              s.films.filter((x) => x.release <= s.week).length +
              " films during its run.",
          ],
        });
        news(s, "Credit exhausted. Studio closed.");
        break;
      }
      news(s, "Cash shortfall. Arrange financing before next week.");
      break;
    }
    if (
      stop ||
      dateStop ||
      (!s.films.some((f) => f.left || f.stage === "In theaters") &&
        nextEvent &&
        (s.week % 8 === 0 ||
          s.markets.some((x) => x.end === s.week + 4 && !x.sold)))
    )
      break;
  }
}
