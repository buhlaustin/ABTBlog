import { studioDisplayNameAt } from "./history.js";
import { check, news, sum, date, monthIndex } from "./world.js";
import { loans, interest, installment, due } from "./finance.js";
import { facilityWeeklyUpkeep, filmingCapacity, postCapacity, activeFilming, activePost } from "./production.js";
import { skill } from "./empire.js";
import { initCorporate, autoLicenseFlag, filmAutoLicenseEnabled } from "./corporate.js";
import {
  listCalendarEntries,
  unscheduledCompletedFilms,
  inspectReschedule,
  filmDomesticWeek,
} from "./release-schedule.js";
import { blocked, offers, channels } from "./commerce.js";
import { competition } from "./network.js";
import { canCollectChannel } from "./festival.js";
import { isSoldStudioFilm } from "./sold-film.js";

export const MARKETING_TIERS = ["Tentpole", "Standard", "Minimal", "Awards"];
export const PRIORITIES = ["High", "Normal", "Low"];
export const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// ---- 1. Bulk Production Management ----

export function bulkProductionAction(s, d) {
  initCorporate(s);
  const rawIds = Array.isArray(d.filmIds)
    ? d.filmIds
    : typeof d.filmIds === "string"
      ? d.filmIds.split(",").filter(Boolean)
      : [];
  const ids = rawIds.map((x) => +x).filter((x) => Number.isFinite(x) && x > 0);
  check(ids.length > 0, "Select at least one film for bulk action");
  const films = ids
    .map((id) => s.films.find((f) => f.id === id))
    .filter(Boolean);
  check(films.length > 0, "No matching films found");

  const op = d.op;
  let updated = 0;
  for (const f of films) {
    if (op === "setPriority") {
      check(PRIORITIES.includes(d.priority), "Invalid priority");
      f.priority = d.priority;
      updated++;
    } else if (op === "setMarketingTier") {
      check(MARKETING_TIERS.includes(d.tier), "Invalid marketing tier");
      f.marketingTier = d.tier;
      updated++;
    } else if (op === "toggleAutoLicense") {
      f.autoLicense = autoLicenseFlag(d.enabled);
      updated++;
    } else if (op === "toggleHold") {
      if (!isSoldStudioFilm(f) && !["Library", "Cancelled", "In theaters", "Shelved"].includes(f.stage)) {
        const wantHold =
          d.hold != null
            ? d.hold === true || d.hold === "true" || d.hold === "1"
            : !f.hold;
        f.hold = wantHold;
        updated++;
      }
    } else {
      check(false, "Unknown bulk operation");
    }
  }
  news(
    s,
    "Bulk production update (" + op + ") applied to " + updated + " film(s)",
  );
  return { op, updated };
}

export function productionBottlenecks(s) {
  const activeFilms = (s.films || []).filter(
    (f) => !isSoldStudioFilm(f) && !["Library", "Cancelled", "Shelved"].includes(f.stage),
  );
  const issues = [];
  const filmCapFull = activeFilming(s) >= filmingCapacity(s);
  const postCapFull = activePost(s) >= postCapacity(s);

  for (const f of activeFilms) {
    if (f.event) {
      issues.push({
        filmId: f.id,
        title: f.title,
        stage: f.stage,
        severity: "urgent",
        reason: "Pending production decision required",
      });
    }
    if (f.hold) {
      issues.push({
        filmId: f.id,
        title: f.title,
        stage: f.stage,
        severity: "warning",
        reason: "Production is currently on hold",
      });
    }
    if (f.stage === "Script" && filmCapFull) {
      issues.push({
        filmId: f.id,
        title: f.title,
        stage: f.stage,
        severity: "warning",
        reason: "Filming capacity full (" + activeFilming(s) + "/" + filmingCapacity(s) + ")",
      });
    }
    if (f.stage === "Filming" && postCapFull && (f.left || 0) <= 2) {
      issues.push({
        filmId: f.id,
        title: f.title,
        stage: f.stage,
        severity: "warning",
        reason: "Post-production capacity full (" + activePost(s) + "/" + postCapacity(s) + ")",
      });
    }
    if (f.stage === "Release" && !f.release) {
      issues.push({
        filmId: f.id,
        title: f.title,
        stage: f.stage,
        severity: "info",
        reason: "Ready for release date scheduling",
      });
    }
  }
  return issues;
}

// ---- 2. Visual Release Calendar ----

export function buildVisualReleaseCalendar(s, opts = {}) {
  const baseYear = (s.year || 2026) + Math.floor((s.week || 0) / 52);
  const targetYear = opts.year != null ? +opts.year : baseYear;
  const yearOffset = targetYear - (s.year || 2026);
  const startWeek = yearOffset * 52;
  const endWeek = startWeek + 52;
  const filters = opts.filters || {};
  const entries = listCalendarEntries(s, filters);

  const months = MONTHS.map((label, m) => ({
    monthIndex: m,
    label,
    quarter: Math.floor(m / 3) + 1,
    playerReleases: [],
    rivalReleases: [],
    commitments: [],
    extras: [],
    totalCount: 0,
    density: "Low",
    hasConflict: false,
    conflicts: [],
  }));

  const inYear = (week) => week != null && week >= startWeek && week < endWeek;

  for (const entry of entries) {
    if (entry.kind === "unscheduled") continue;
    if (entry.kind === "commitment") {
      const overlaps = entry.week < endWeek && (entry.endWeek ?? entry.week) >= startWeek;
      if (!overlaps) continue;
      const mark = Math.min(11, Math.max(0, monthIndex(Math.max(entry.week, startWeek))));
      months[mark].commitments.push({
        id: entry.id,
        title: entry.title,
        partner: entry.partner,
        week: entry.week,
        endWeek: entry.endWeek,
        date: date(s, entry.week),
        formats: entry.formats || [],
        formatSummary: entry.formatSummary || "",
      });
      continue;
    }
    if (!inYear(entry.week)) continue;
    const m = Math.min(11, Math.max(0, monthIndex(entry.week)));
    if (entry.side === "rival") {
      months[m].rivalReleases.push({
        id: entry.id,
        title: entry.title,
        week: entry.week,
        date: date(s, entry.week),
        studio: entry.studio,
        genre: entry.genre,
        major: false,
      });
    } else if (entry.kind === "franchise") {
      months[m].extras.push(entry);
      months[m].playerReleases.push({
        id: entry.id,
        title: entry.title,
        week: entry.week,
        date: date(s, entry.week),
        genre: entry.genre,
        stage: entry.stage,
        franchise: entry.franchise,
        kind: entry.kind,
        window: entry.window,
        subsidiaryId: entry.subsidiaryId,
        festival: entry.festival,
        partner: entry.partner,
        status: entry.status,
      });
    } else {
      months[m].playerReleases.push({
        id: entry.id,
        title: entry.title,
        week: entry.week,
        date: date(s, entry.week),
        genre: entry.genre,
        stage: entry.stage,
        coProd: null,
        franchise: entry.franchise,
        kind: entry.kind,
        window: entry.window,
        subsidiaryId: entry.subsidiaryId,
        studio: entry.studio,
        festival: entry.festival,
        partner: entry.partner,
        status: entry.status,
        formats: entry.formats || [],
      });
    }
  }

  const rivalFilms = (s.rules?.noStudios ? [] : s.competition || []).filter(
    (x) => x.release != null && x.release >= startWeek && x.release < endWeek,
  );

  for (const cell of months) {
    cell.totalCount = cell.playerReleases.length + cell.rivalReleases.length;
    cell.density =
      cell.totalCount >= 5
        ? "Blockbuster Clash"
        : cell.totalCount >= 3
          ? "Crowded"
          : cell.totalCount >= 2
            ? "Moderate"
            : "Low";

    for (const pf of cell.playerReleases) {
      const sameWeekPlayer = cell.playerReleases.filter(
        (other) => other.id !== pf.id && Math.abs(other.week - pf.week) <= 1,
      );
      const closeRivals = rivalFilms.filter(
        (rf) => Math.abs(rf.release - pf.week) <= 1,
      );
      if (sameWeekPlayer.length) {
        cell.hasConflict = true;
        cell.conflicts.push(
          pf.title +
            " overlaps own release " +
            sameWeekPlayer.map((o) => o.title).join(", "),
        );
      }
      if (closeRivals.length) {
        cell.hasConflict = true;
        cell.conflicts.push(
          pf.title +
            " faces " +
            closeRivals.length +
            " rival release(s) within ±1 wk",
        );
      }
      if (typeof pf.id === "number") {
        const film = (s.films || []).find((f) => f.id === pf.id);
        if (film && film.release != null && film.release > s.week) {
          const inspection = inspectReschedule(s, film, { week: film.release });
          if (!inspection.ok && inspection.reasons?.length) {
            cell.hasConflict = true;
            cell.conflicts.push(pf.title + " · " + inspection.reasons[0]);
          }
        }
      }
    }
  }

  const quarters = [1, 2, 3, 4].map((q) => {
    const qMonths = months.filter((m) => m.quarter === q);
    return {
      quarter: q,
      label: "Q" + q + " " + targetYear,
      months: qMonths,
      playerCount: sum(qMonths, (m) => m.playerReleases.length),
      rivalCount: sum(qMonths, (m) => m.rivalReleases.length),
      conflictCount: qMonths.filter((m) => m.hasConflict).length,
    };
  });

  const playerFilms = (s.films || []).filter((f) => {
    const week = filmDomesticWeek(f);
    return week != null && f.stage !== "Cancelled" && f.stage !== "Shelved" && week >= startWeek && week < endWeek;
  });

  const unscheduled = unscheduledCompletedFilms(s).filter((f) => {
    if (filters.genre && filters.genre !== "all" && f.genre !== filters.genre) return false;
    if (filters.subsidiary && filters.subsidiary !== "all") {
      if (filters.subsidiary === "parent" && f.subsidiaryId != null) return false;
      if (filters.subsidiary !== "parent" && String(f.subsidiaryId ?? "") !== String(filters.subsidiary))
        return false;
    }
    if (filters.status && !["all", "unscheduled"].includes(filters.status)) return false;
    if (filters.studio === "rivals") return false;
    return true;
  });

  return {
    year: targetYear,
    months,
    quarters,
    totalPlayerReleases: playerFilms.length,
    totalRivalReleases: months.reduce((n, m) => n + m.rivalReleases.length, 0),
    totalConflicts: months.filter((m) => m.hasConflict).length,
    unscheduled,
    commitments: entries.filter((e) => e.kind === "commitment"),
    entries,
    filters,
  };
}

// ---- 3. Contract Expiration Notifications ----

export function getContractExpirationAlerts(s, horizonWeeks = 26) {
  const alerts = [];
  const w = s.week || 0;

  // 1. Talent Agreements (multi-picture / first-look / exclusive deals)
  for (const a of s.agreements || []) {
    if (a.status !== "Active") continue;
    const p = s.people?.[a.person];
    const pName = p?.name || "Talent #" + a.person;
    if (a.end != null && a.end > w && a.end - w <= horizonWeeks) {
      const weeksLeft = a.end - w;
      alerts.push({
        id: "agreement-" + a.id,
        kind: "Talent Agreement",
        severity: weeksLeft <= 12 ? "urgent" : "warning",
        title: pName + " · " + (a.kind || "Contract"),
        detail:
          "Expires in " +
          weeksLeft +
          " wk (" +
          date(s, a.end) +
          ")" +
          (a.pictures ? " · " + (a.used || 0) + "/" + a.pictures + " films" : ""),
        weeksLeft,
        targetPage: 20, // Contracts
        refId: a.id,
      });
    } else if (a.pictures && a.pictures - (a.used || 0) === 1) {
      alerts.push({
        id: "agreement-last-" + a.id,
        kind: "Talent Agreement",
        severity: "warning",
        title: pName + " · Final picture remaining",
        detail: (a.used || 0) + " of " + a.pictures + " contracted films used",
        weeksLeft: Math.max(1, (a.end || w + 20) - w),
        targetPage: 20,
        refId: a.id,
      });
    }
  }

  // 2. Exclusive talent locks on s.people
  for (const p of s.people || []) {
    if (p.exclusive > w && p.exclusive - w <= horizonWeeks) {
      const weeksLeft = p.exclusive - w;
      // Avoid duplicating if already covered by an active agreement for same person
      if (alerts.some((al) => al.kind === "Talent Agreement" && al.title.startsWith(p.name)))
        continue;
      alerts.push({
        id: "exclusive-" + p.id,
        kind: "Exclusive Deal",
        severity: weeksLeft <= 12 ? "urgent" : "warning",
        title: p.name + " (" + p.role + ") exclusivity",
        detail: "Exclusive lock ends in " + weeksLeft + " wk (" + date(s, p.exclusive) + ")",
        weeksLeft,
        targetPage: 3, // Talent
        refId: p.id,
      });
    }
  }

  // 3. IP Rights & Production Deadlines
  for (const ip of s.empire?.ips || []) {
    if (!ip.deal || ip.deal === "Purchase") continue;
    const expiry =
      ip.end > w && ip.deadline > w
        ? Math.min(ip.end, ip.deadline)
        : Math.max(ip.end || 0, ip.deadline || 0);
    if (expiry > w && expiry - w <= horizonWeeks) {
      const weeksLeft = expiry - w;
      const isDeadline = ip.deadline === expiry;
      alerts.push({
        id: "ip-" + ip.id,
        kind: "IP Rights",
        severity: weeksLeft <= 12 ? "urgent" : "warning",
        title: ip.title + " · " + (isDeadline ? "Production deadline" : "License expiry"),
        detail:
          (isDeadline ? "Must begin shoot within " : "Rights expire in ") +
          weeksLeft +
          " wk (" +
          date(s, expiry) +
          ")",
        weeksLeft,
        targetPage: 21, // IP Marketplace
        refId: ip.id,
      });
    }
  }

  // 4. Expiring Film Licensing Deals (when auto-licensing is off)
  for (const f of s.films || []) {
    if (f.stage !== "Library") continue;
    if (filmAutoLicenseEnabled(s, f)) continue;
    for (const deal of f.deals || []) {
      if (deal.end > w && deal.end - w <= 12) {
        const weeksLeft = deal.end - w;
        alerts.push({
          id: "license-" + f.id + "-" + deal.channel,
          kind: "Licensing Deal",
          severity: weeksLeft <= 4 ? "urgent" : "warning",
          title: f.title + " · " + deal.channel,
          detail:
            deal.buyer +
            " deal expires in " +
            weeksLeft +
            " wk (" +
            date(s, deal.end) +
            ")",
          weeksLeft,
          targetPage: 17, // Licensing
          refId: f.id,
        });
      }
    }
  }

  return alerts.sort((a, b) => a.weeksLeft - b.weeksLeft);
}

// ---- 4. Upcoming Financial Commitments Calendar ----

export function getFinancialCommitments(s, horizonWeeks = 26) {
  const c = initCorporate(s);
  const w = s.week || 0;
  const items = [];

  // Fixed weekly costs (overhead, interest, facilities, exec salaries)
  const weeklyOverhead =
    10 - Math.round(2 * skill(s, "Finance")) + (s.level || 0) * 5 + (interest(s) || 0);
  const weeklyFacilities = facilityWeeklyUpkeep(s) || 0;
  const weeklyStaff = sum(
    (s.empire?.staff || []).filter((p) => p.hired),
    (p) => Math.round((p.salary || 0) / 52),
  );
  const weeklyCeo = c.execComp?.ceoSalary
    ? Math.max(1, Math.round(c.execComp.ceoSalary / 52))
    : 0;
  const weeklyFixed = weeklyOverhead + weeklyFacilities + weeklyStaff + weeklyCeo;

  for (let offset = 1; offset <= horizonWeeks; offset++) {
    const targetWeek = w + offset;
    if (weeklyFixed > 0) {
      items.push({
        week: targetWeek,
        date: date(s, targetWeek),
        category: "Operating & Payroll",
        label: "Overhead, interest, facilities & exec payroll",
        amount: weeklyFixed,
      });
    }
  }

  // Scheduled term loan installments
  for (const loan of loans(s)) {
    let paidSim = loan.paid;
    let balSim = loan.balance;
    while (balSim > 0 && paidSim < 72) {
      const dueWeek = loan.start + 4 * (paidSim + 1);
      if (dueWeek > w + horizonWeeks) break;
      const amt = installment({ ...loan, paid: paidSim, balance: balSim });
      if (dueWeek > w && amt > 0) {
        items.push({
          week: dueWeek,
          date: date(s, dueWeek),
          category: "Debt Service",
          label: "Term loan principal installment",
          amount: amt,
        });
      }
      balSim -= amt;
      paidSim++;
    }
  }

  // Active production tranches (f.remaining spread across remaining shoot weeks)
  for (const f of s.films || []) {
    if (f.remaining > 0 && !isSoldStudioFilm(f) && !["Library", "Cancelled", "Shelved"].includes(f.stage)) {
      const weeksLeft = Math.max(1, f.left || 4);
      const perWeek = Math.ceil(f.remaining / weeksLeft);
      let rem = f.remaining;
      for (let i = 1; i <= Math.min(weeksLeft, horizonWeeks) && rem > 0; i++) {
        const tranche = Math.min(rem, perWeek);
        items.push({
          week: w + i,
          date: date(s, w + i),
          category: "Production Tranche",
          label: f.title + " (" + f.stage + ")",
          amount: tranche,
          filmId: f.id,
        });
        rem -= tranche;
      }
    }
    // Scheduled marketing spots
    for (const sp of f.spots || []) {
      if (sp.week > w && sp.week <= w + horizonWeeks && (sp.cost || 0) > 0) {
        items.push({
          week: sp.week,
          date: date(s, sp.week),
          category: "Marketing",
          label: f.title + " · " + sp.kind,
          amount: sp.cost,
          filmId: f.id,
        });
      }
    }
  }

  // Talent agreement scheduled stipends / guarantees
  for (const a of s.agreements || []) {
    if (a.status !== "Active" || !a.salary) continue;
    const pName = s.people?.[a.person]?.name || "Talent";
    const endW = Math.min(w + horizonWeeks, a.end || w + horizonWeeks);
    for (let tw = w + 1; tw <= endW; tw++) {
      if ((tw - (a.start || 0)) % 13 === 0) {
        items.push({
          week: tw,
          date: date(s, tw),
          category: "Talent Guarantee",
          label: pName + " · quarterly retainer",
          amount: Math.max(1, Math.round(a.salary / 4)),
        });
      }
    }
  }

  items.sort((a, b) => a.week - b.week);

  const sumWithin = (wks) =>
    sum(
      items.filter((x) => x.week <= w + wks),
      (x) => x.amount,
    );

  // Aggregate by 4-week month buckets for compact UI display
  const buckets = [];
  for (let start = 1; start <= horizonWeeks; start += 4) {
    const end = Math.min(horizonWeeks, start + 3);
    const slice = items.filter((x) => x.week >= w + start && x.week <= w + end);
    const byCat = {};
    for (const it of slice) {
      byCat[it.category] = (byCat[it.category] || 0) + it.amount;
    }
    buckets.push({
      label: date(s, w + start) + " – " + date(s, w + end),
      startWeek: w + start,
      endWeek: w + end,
      total: sum(slice, (x) => x.amount),
      byCategory: byCat,
    });
  }

  return {
    horizonWeeks,
    totalHorizonOutflow: sum(items, (x) => x.amount),
    byPeriod: {
      next4Weeks: sumWithin(4),
      next13Weeks: sumWithin(13),
      next26Weeks: sumWithin(26),
    },
    buckets,
    items,
  };
}

// ---- 5. Automatic Licensing Renewals ----

function licensingStage(f) {
  return f.stage === "Library" || (f.stage === "In theaters" && f.activeReRelease != null);
}

function openLicensingChannels(s, f) {
  return channels.filter(
    (channel) => !blocked(s, f, channel) && canCollectChannel(f, channel),
  );
}

function unblockedOffers(s, f) {
  return (f.offers || []).filter((o) => o && !blocked(s, f, o.channel));
}

function signAutoLicenseOffer(s, f, pay, c, best) {
  const idx = (f.offers || []).indexOf(best);
  if (idx >= 0) f.offers.splice(idx, 1);

  const buyer = competition(s).find((x) => x.name === best.buyer);
  if (buyer) {
    (buyer.leases ??= []).push({
      title: f.title,
      end: s.week + best.duration,
      shared: !best.exclusive,
    });
  }
  (f.deals ??= []).push({
    ...best,
    start: s.week,
    end: s.week + best.duration,
    autoRenewed: true,
  });
  pay(s, f, "Auto-License · " + best.channel + " · " + best.buyer, best.upfront);
  f.offers = (f.offers || []).filter((x) => !blocked(s, f, x.channel));

  const logEntry = {
    week: s.week,
    filmId: f.id,
    title: f.title,
    channel: best.channel,
    buyer: best.buyer,
    upfront: best.upfront,
    duration: best.duration,
  };
  c.autoLicenseLog.push(logEntry);
  if (c.autoLicenseLog.length > 250) c.autoLicenseLog.shift();
  return logEntry;
}

export function processAutoLicensingWeek(s, f, pay) {
  if (!f || !licensingStage(f)) return null;
  const c = initCorporate(s);
  if (!filmAutoLicenseEnabled(s, f)) return null;
  if (s.week < (f.license || 0) || s.week < (f.legacyUntil || 0)) return null;
  if (f.offers?.length) f.offers = unblockedOffers(s, f);
  if (!openLicensingChannels(s, f).length) return null;

  const renewed = [];
  for (let i = 0; i < channels.length; i++) {
    let available = unblockedOffers(s, f);
    if (!available.length) {
      if (!openLicensingChannels(s, f).length) break;
      offers(s, f);
      available = unblockedOffers(s, f);
      if (!available.length) break;
    }
    available.sort((a, b) => (b.upfront || 0) - (a.upfront || 0));
    renewed.push(signAutoLicenseOffer(s, f, pay, c, available[0]));
  }

  if (!renewed.length) return null;
  if (renewed.length === 1) {
    const best = renewed[0];
    news(
      s,
      "Auto-renewed " + f.title + " · " + best.channel + " with " + best.buyer,
    );
  } else {
    news(
      s,
      "Auto-renewed " +
        f.title +
        " · " +
        renewed.length +
        " channels (" +
        renewed.map((r) => r.channel).join(", ") +
        ")",
    );
  }
  return renewed.length === 1 ? renewed[0] : renewed;
}

export function qolAction(s, a, d) {
  if (a === "bulkProduction") {
    bulkProductionAction(s, d);
    return true;
  }
  return false;
}
