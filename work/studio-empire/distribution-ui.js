import {
  initDistribution,
  listAgreements,
  availableExhibitors,
  availableDistributors,
  negotiateOffers,
  distributionSummary,
  THEATRICAL_AGREEMENT_KINDS,
  STREAMING_LICENSE_KIND,
  DEAL_TYPE_LABELS,
  DEAL_TYPE_HINTS,
  EXCLUSIVITY_MODES,
  EXCLUSIVITY_LABELS,
  MARKETING_RESPONSIBILITIES,
  MARKETING_LABELS,
  FORMAT_EXCLUSIVITY_MODES,
  FORMAT_EXCLUSIVITY_LABELS,
  formatCommitmentSummary,
  agreementFormatTerms,
  exhibitorMarketTerms,
  distributorMarketTerms,
  selfMarketTerms,
  selfDistributionReach,
  findExhibitor,
  findDistributor,
  attachedAgreement,
  agreementsForFilm,
  eligibleFilmsForDistribution,
  filmEligibleForDistributionAssignment,
  getAgreement,
  agreementOutlook,
  paginateList,
  BOOKING_PAGE_SIZE,
  listBookings,
  listSelfDistributionBookings,
  optionActivationState,
  soldFilmBuyerName,
} from "./distribution.js";
import { simDate } from "./history.js";
import { money as formatMoney } from "./currency.js";
import { effectiveDistributionFee } from "./operating-division-benefits.js";

let previewStudio = null;
import {
  PREMIUM_FORMATS,
  THIRD_PARTY_FORMATS,
  NOVUX_FORMATS,
  FORMAT_CATALOG,
  FORMAT_FIELD_NAMES,
  STANDARD_THEATRICAL_FORMAT,
  formatAvailability,
} from "./novux.js";
import { date } from "./world.js";

const moneyShare = (n) => Math.round((n || 0) * 100) + "%";

let distributionTab = "overview";
let selectedAgreementId = null;
let agreementBookingPage = 1;
let selfBookingPage = 1;
let marketYear = 2016;

export function setDistributionTab(tab) {
  distributionTab = tab || "overview";
  selectedAgreementId = null;
}

export function getDistributionTab() {
  return distributionTab;
}

export function setSelectedAgreement(id) {
  selectedAgreementId = id == null || id === "" ? null : +id;
  agreementBookingPage = 1;
  distributionTab = "overview";
}

export function setAgreementBookingPage(page) {
  agreementBookingPage = Math.max(1, Number(page) || 1);
}

export function setSelfBookingPage(page) {
  selfBookingPage = Math.max(1, Number(page) || 1);
}

function unusedLockedOptions(a) {
  return (a.slots || []).filter((slot) => slot.kind === "option" && slot.status === "option-locked" && !slot.filmId).length;
}

function optionSlotLabel(slot) {
  if (slot.kind !== "option") return slot.kind;
  if (slot.status === "option-locked") return "Option locked";
  if (slot.status === "option-open") return "Option active";
  if (slot.status === "exercised") return "Option in use";
  if (slot.status === "fulfilled") return "Option fulfilled";
  if (slot.status === "expired") return "Option expired";
  return slot.status;
}

function agreementActionsHtml(s, a, h) {
  const { btn, esc } = h;
  const optionState = optionActivationState(s, a);
  const canRenew = a.status === "Active" || a.status === "Expired" || a.status === "Fulfilled";
  return (
    '<div class="agreement-card-actions">' +
    (optionState.ok ? btn("Activate option", "distActivateOption", a.id, "gold") : "") +
    (canRenew ? btn("Renew agreement", "distRenew", a.id) : "") +
    (!optionState.ok && (a.optionFilms || unusedLockedOptions(a) || optionState.openUnused)
      ? '<p class="agreement-action-note">' + esc(optionState.reason) + "</p>"
      : "") +
    "</div>"
  );
}

const HISTORICAL_AGREEMENT_STATUSES = new Set(["Fulfilled", "Terminated", "Expired"]);

function agreementRecency(a) {
  const histWeek = (a.history || []).reduce((max, row) => Math.max(max, row.week || 0), 0);
  return Math.max(a.endWeek || 0, histWeek, a.signedWeek || a.startWeek || 0, a.id || 0);
}

function historicalMetaLabel(s, a) {
  const filmsDelivered = (a.filmIds || []).length || (a.fulfillment || []).length || 0;
  if (a.status === "Fulfilled") {
    return filmsDelivered + (filmsDelivered === 1 ? " film delivered" : " films delivered");
  }
  if (a.signedWeek != null || a.startWeek != null || a.endWeek != null) {
    const start = a.signedWeek != null || a.startWeek != null ? date(s, a.signedWeek ?? a.startWeek) : "—";
    const end = a.endWeek != null ? date(s, a.endWeek) : "—";
    return start + " – " + end;
  }
  return filmsDelivered + (filmsDelivered === 1 ? " film delivered" : " films delivered");
}

function agreementListHtml(s, h) {
  const { esc, money, btn } = h;
  const rows = listAgreements(s, { status: "Active" });
  if (!rows.length) {
    return '<p class="agreement-empty">No active agreements. Self-distribution remains available for every finished film.</p>';
  }
  return (
    '<div class="agreement-list">' +
    rows
      .map(
        (a) =>
          '<article class="agreement-list-card">' +
          btn(esc(a.title), "distAgreement", a.id) +
          "<p>" +
          esc(a.counterparty?.name || "Partner") +
          " · " +
          esc(DEAL_TYPE_LABELS[a.kind] || a.kind) +
          " · " +
          esc(a.status) +
          " · " +
          moneyShare(a.terms?.studioShare) +
          " studio · " +
          (a.filmIds || []).length +
          " / " +
          ((a.slots || []).length || 0) +
          " films · " +
          unusedLockedOptions(a) +
          " unused option" +
          (unusedLockedOptions(a) === 1 ? "" : "s") +
          " · expires " +
          date(s, a.endWeek) +
          (a.financing?.grant?.amount ? " · grant " + money(a.financing.grant.amount) : "") +
          " · " +
          esc(formatCommitmentSummary(a) || "Standard 2D") +
          "</p>" +
          agreementActionsHtml(s, a, h) +
          "</article>",
      )
      .join("") +
    "</div>"
  );
}

function historicalAgreementDetailsHtml(s, a, h) {
  const { esc, money, btn } = h;
  const filmsDelivered = (a.filmIds || []).length || (a.fulfillment || []).length || 0;
  const slots = (a.slots || []).length || 0;
  return (
    '<div class="historical-agreement-details">' +
    "<p>" +
    esc(a.title) +
    " · " +
    moneyShare(a.terms?.studioShare) +
    " studio · " +
    filmsDelivered +
    " / " +
    slots +
    " films · " +
    unusedLockedOptions(a) +
    " unused option" +
    (unusedLockedOptions(a) === 1 ? "" : "s") +
    (a.endWeek != null ? " · term ends " + date(s, a.endWeek) : "") +
    (a.financing?.grant?.amount ? " · grant " + money(a.financing.grant.amount) : "") +
    " · " +
    esc(formatCommitmentSummary(a) || "Standard 2D") +
    "</p>" +
    '<div class="historical-agreement-actions">' +
    btn("Open agreement", "distAgreement", a.id) +
    agreementActionsHtml(s, a, h) +
    "</div></div>"
  );
}

function historicalAgreementsHtml(s, h) {
  const { esc } = h;
  const rows = listAgreements(s)
    .filter((a) => HISTORICAL_AGREEMENT_STATUSES.has(a.status))
    .slice()
    .sort((a, b) => agreementRecency(b) - agreementRecency(a) || (b.id || 0) - (a.id || 0));
  if (!rows.length) return "";
  return (
    '<div class="historical-agreement-list">' +
    rows
      .map((a) => {
        const statusClass = "historical-status-" + String(a.status || "").toLowerCase();
        return (
          '<details class="historical-agreement-row">' +
          '<summary class="historical-agreement-summary">' +
          '<span class="historical-agreement-partner">' +
          esc(a.counterparty?.name || "Partner") +
          "</span>" +
          '<span class="historical-agreement-scope">' +
          esc(DEAL_TYPE_LABELS[a.kind] || a.kind) +
          "</span>" +
          '<span class="historical-agreement-status ' +
          statusClass +
          '">' +
          esc(a.status) +
          "</span>" +
          '<span class="historical-agreement-meta">' +
          esc(historicalMetaLabel(s, a)) +
          "</span>" +
          "</summary>" +
          historicalAgreementDetailsHtml(s, a, h) +
          "</details>"
        );
      })
      .join("") +
    "</div>"
  );
}

function bookingRows(s, bookings, h) {
  const { esc } = h;
  return bookings.map((b) => {
    const film = (s.films || []).find((f) => f.id === b.filmId);
    const a = listAgreements(s).find((x) => x.id === b.agreementId);
    const formats = (b.formats || film?.releaseFormats || []).filter(Boolean);
    const screens =
      (b.domesticScreens != null ? b.domesticScreens.toLocaleString() + " domestic" : "") +
      (b.internationalScreens ? " / " + b.internationalScreens.toLocaleString() + " international" : "") +
      (b.domesticScreens == null ? String(b.screens || 0) : "");
    return [
      esc(film?.title || "Film " + b.filmId),
      esc(
        a?.counterparty?.name ||
          soldFilmBuyerName(film) ||
          (b.legacy ? "Existing arrangement" : "Self-distribution"),
      ),
      date(s, b.releaseWeek),
      screens,
      esc((formats.length ? formats.join(" + ") : "Standard 2D") + (b.formatSummary ? " · " + b.formatSummary : "")),
      esc(b.status),
    ];
  });
}

function paginatedBookingsHtml(s, bookings, page, action, h) {
  const { table, btn } = h;
  if (!bookings.length) return "<p>No theatrical bookings recorded yet.</p>";
  const paged = paginateList(bookings, page, BOOKING_PAGE_SIZE);
  return (
    table("Film|Partner|Release|Screens|Formats|Status", bookingRows(s, paged.items, h)) +
    '<div class="booking-pager">' +
    (paged.page > 1 ? btn("Previous", action, paged.page - 1) : '<button type="button" disabled>Previous</button>') +
    "<span>Page " +
    paged.page +
    " of " +
    paged.pages +
    " · " +
    paged.total +
    " bookings</span>" +
    (paged.page < paged.pages ? btn("Next", action, paged.page + 1) : '<button type="button" disabled>Next</button>') +
    "</div>"
  );
}

function kpiCard(label, value, note = "") {
  return (
    '<div class="agreement-kpi"><small>' +
    label +
    "</small><strong>" +
    value +
    "</strong>" +
    (note ? "<span>" + note + "</span>" : "") +
    "</div>"
  );
}

function meterHtml(used, total) {
  const pct = total > 0 ? Math.max(0, Math.min(100, Math.round((used / total) * 100))) : 0;
  return '<div class="commitment-meter" aria-hidden="true"><span style="width:' + pct + '%"></span></div>';
}

function commitmentCard(label, value, body = "") {
  return (
    '<article class="commitment-card"><small>' +
    label +
    "</small><strong>" +
    value +
    "</strong>" +
    body +
    "</article>"
  );
}

function formatBreakdownHtml(a, esc) {
  const ft = agreementFormatTerms(a);
  if (!ft) {
    return commitmentCard("Formats", "Standard 2D", "<p>No premium format commitments on this agreement.</p>");
  }
  const premium = (ft.formats || []).filter((fmt) => fmt !== "Standard 2D");
  const rows = (premium.length ? premium : ft.formats || [])
    .map((fmt) => {
      const screens = ft.guaranteedScreens?.[fmt];
      return (
        "<li><span>" +
        esc(fmt) +
        "</span><b>" +
        (screens ? screens.toLocaleString() + " screens" : "Included") +
        "</b></li>"
      );
    })
    .join("");
  const notes = [];
  if (ft.premiumStudioShare != null) notes.push(Math.round(ft.premiumStudioShare * 100) + "% premium share");
  if (ft.exclusivity && ft.exclusivity !== "none") {
    notes.push(
      (ft.exclusivity === "opening" ? ft.exclusivityWeeks + "-week opening " : "Run ") + "format exclusivity",
    );
  }
  return commitmentCard(
    "Formats",
    premium.length ? premium.join(" + ") : "Standard 2D",
    (rows ? '<ul class="format-breakdown">' + rows + "</ul>" : "") +
      (notes.length ? "<p>" + esc(notes.join(" · ")) + "</p>" : ""),
  );
}

function agreementDetailHtml(s, a, h) {
  const { panel, stats, btn, esc, money } = h;
  const outlook = agreementOutlook(s, a);
  const perf = outlook.performance;
  const terms = a.terms || {};
  const bookings = listBookings(s, { agreementId: a.id }).slice().sort((x, y) => (y.releaseWeek || 0) - (x.releaseWeek || 0));
  const territories = [
    a.territories?.domestic !== false && terms.domestic !== false ? "Domestic" : null,
    a.territories?.international || terms.international ? "International" : null,
  ]
    .filter(Boolean)
    .join(" / ") || "Domestic";
  const optionState = optionActivationState(s, a);
  const optionSlots = (a.slots || []).filter((slot) => slot.kind === "option");
  const guaranteedSlots = (a.slots || []).filter((slot) => slot.kind === "guaranteed");
  const extraSlots = (a.slots || []).filter((slot) => slot.kind === "optional");
  const guaranteedUsed = guaranteedSlots.filter((slot) => slot.filmId || slot.status === "fulfilled").length;
  const optionsUsed = optionSlots.filter((slot) => slot.filmId || ["exercised", "fulfilled", "option-open"].includes(slot.status)).length;
  const extraUsed = extraSlots.filter((slot) => slot.filmId || slot.status === "fulfilled").length;
  const fee = effectiveDistributionFee(s, terms.distributionFee || 0, a);
  const studioNote = fee
    ? "Net studio share after the exhibitor split and distributor fee"
    : "Net studio share after the exhibitor split";
  const optionPanel =
    '<div class="agreement-action-bar">' +
    "<p>" +
    esc(optionState.reason) +
    "</p>" +
    (optionState.ok ? btn("Activate option", "distActivateOption", a.id, "gold") : "") +
    "</div>" +
    (optionSlots.length
      ? '<div class="option-chip-row">' +
        optionSlots
          .map((slot) => {
            const film = slot.filmId ? (s.films || []).find((f) => f.id === slot.filmId) : null;
            return (
              '<span class="option-chip option-chip-' +
              esc(slot.status) +
              '">Picture ' +
              slot.n +
              " · " +
              esc(optionSlotLabel(slot)) +
              (film ? " · " + esc(film.title) : "") +
              "</span>"
            );
          })
          .join("") +
        "</div>"
      : "<p>This agreement has no option pictures.</p>") +
    ((a.performanceOptions || []).some((rule) => !rule.triggered)
      ? "<p>A box-office threshold can also open remaining locked options automatically after a qualifying release.</p>"
      : "");
  const historyRows = (a.history || []).slice(-8).reverse();
  const commitments =
    '<div class="commitment-grid">' +
    commitmentCard(
      "Film slate",
      guaranteedUsed + " / " + (a.guaranteedFilms || guaranteedSlots.length || 0) + " guaranteed",
      meterHtml(guaranteedUsed, a.guaranteedFilms || guaranteedSlots.length || 0) +
        "<p>" +
        (a.optionFilms || optionSlots.length || 0) +
        " option picture" +
        ((a.optionFilms || optionSlots.length || 0) === 1 ? "" : "s") +
        " that must be activated before use · " +
        optionsUsed +
        " opened or used. " +
        (a.optionalFilms || extraSlots.length || 0) +
        " extra picture" +
        ((a.optionalFilms || extraSlots.length || 0) === 1 ? "" : "s") +
        " can be added without an option · " +
        extraUsed +
        " used.</p>",
    ) +
    commitmentCard(
      "Screens",
      (terms.guaranteedDomesticScreens || 0).toLocaleString() +
        " domestic · " +
        (terms.guaranteedInternationalScreens || 0).toLocaleString() +
        " international",
      meterHtml(
        (terms.guaranteedDomesticScreens || 0) + (terms.guaranteedInternationalScreens || 0),
        terms.networkCapacity || terms.guaranteedScreens || 1,
      ) +
        "<p>" +
        (terms.networkCapacity || terms.guaranteedScreens || 0).toLocaleString() +
        " partner network capacity. Guaranteed screens are the floor for one film, not the full circuit.</p>",
    ) +
    commitmentCard(
      "Delivery",
      (terms.bookingNoticeWeeks || 0) + " weeks notice",
      "<p>" + (terms.minRunWeeks || 0) + "-week minimum theatrical run.</p>",
    ) +
    commitmentCard(
      "Marketing",
      esc(MARKETING_LABELS[terms.marketing] || terms.marketing || "Studio pays"),
      "<p>" +
        (terms.marketingMinimum ? "Minimum campaign " + money(terms.marketingMinimum) : "No minimum campaign spend") +
        ".</p>",
    ) +
    formatBreakdownHtml(a, esc) +
    commitmentCard(
      "Financing",
      a.financing?.grant?.amount || a.financing?.advance?.amount
        ? [a.financing?.grant?.amount ? "Grant " + money(a.financing.grant.amount) : "", a.financing?.advance?.amount ? "Advance " + money(a.financing.advance.amount) : ""]
            .filter(Boolean)
            .join(" · ")
        : "No grant or advance",
      "<p>" +
        (a.financing?.revolver?.limit
          ? "Revolving credit " + money(a.financing.revolver.limit)
          : "No revolving credit on this agreement") +
        ".</p>",
    ) +
    "</div>";
  return (
    '<section class="agreement-profile">' +
    '<div class="agreement-profile-header">' +
    btn("← Back to Agreements", "distAgreementBack", "", "studio-back") +
    '<div class="agreement-profile-title"><h3>' +
    esc(a.title) +
    '</h3><div class="agreement-badge-row">' +
    '<span class="agreement-badge">' +
    esc(a.status) +
    "</span>" +
    '<span class="agreement-badge">' +
    esc(a.counterparty?.name || "Partner") +
    "</span>" +
    '<span class="agreement-badge">' +
    esc(DEAL_TYPE_LABELS[a.kind] || a.kind) +
    "</span></div></div></div>" +
    (a.lastActionFeedback ? '<p class="agreement-feedback">' + esc(a.lastActionFeedback) + "</p>" : "") +
    '<div class="agreement-kpis">' +
    kpiCard("Territory", territories) +
    kpiCard("Expires", date(s, a.endWeek)) +
    kpiCard("Studio receipts", moneyShare(terms.studioShare), studioNote) +
    kpiCard("Exhibitor share", moneyShare(terms.exhibitorShare), "Theaters keep this share of ticket sales") +
    kpiCard(
      "Distributor fee",
      moneyShare(fee),
      fee ? "Taken from the studio’s film rental before receipts" : "No outside distributor fee on this deal",
    ) +
    "</div>" +
    panel("Contractual commitments", commitments) +
    panel(
      "Partner satisfaction and renewal outlook",
      '<div class="agreement-kpis agreement-kpis-compact">' +
        kpiCard("Satisfaction", outlook.satisfaction + " · " + outlook.satisfactionLabel) +
        kpiCard("Renewal likelihood", outlook.renewalLikelihood + "%") +
        kpiCard("Successful films", String(outlook.successfulFilms)) +
        "</div>" +
        "<ul class=\"outlook-drivers\">" +
        outlook.drivers.map((d) => "<li>" + esc(d) + "</li>").join("") +
        "</ul>" +
        "<p>" +
        esc(outlook.renewalOffer.reason) +
        "</p>" +
        (outlook.renewalOffer.improved
          ? "<p>Renewal offer: " +
            Math.round(outlook.renewalOffer.studioShare * 100) +
            "% studio share and " +
            outlook.renewalOffer.guaranteedScreens.toLocaleString() +
            " guaranteed screens.</p>"
          : "") +
        '<div class="agreement-action-bar">' +
        (a.status === "Active" || a.status === "Expired" || a.status === "Fulfilled"
          ? btn("Renew agreement", "distRenew", a.id, "gold")
          : "<p>This agreement cannot be renewed while it is " + esc(String(a.status || "unavailable").toLowerCase()) + ".</p>") +
        (a.status === "Active" ? btn("End agreement", "distEnd", a.id) : "") +
        "</div>",
    ) +
    panel("Option pictures", optionPanel) +
    panel(
      "Agreement history",
      historyRows.length
        ? "<ul class=\"agreement-history\">" +
          historyRows.map((row) => "<li>" + date(s, row.week) + " · " + esc(row.text) + "</li>").join("") +
          "</ul>"
        : "<p>No agreement events recorded yet.</p>",
    ) +
    panel(
      "Performance history",
      stats([
        ["Aggregate gross", money(perf.aggregateGross)],
        ["Studio receipts", money(perf.studioReceipts)],
        ["Partner revenue", money(perf.partnerRevenue)],
        ["Films delivered", perf.filmsDelivered + " / " + perf.filmsCommitted],
        ["Average performance", money(perf.averagePerformance)],
      ]),
    ) +
    panel("Release bookings", paginatedBookingsHtml(s, bookings, agreementBookingPage, "distBookingPage", h)) +
    "</section>"
  );
}

function selfDistributionHtml(s, h) {
  const { panel, stats, esc, money } = h;
  const reach = selfDistributionReach(s);
  const bookings = listSelfDistributionBookings(s)
    .slice()
    .sort((x, y) => (y.releaseWeek || 0) - (x.releaseWeek || 0));
  const films = bookings
    .map((b) => (s.films || []).find((f) => f.id === b.filmId))
    .filter(Boolean);
  const released = films.filter((f) => ["In theaters", "Library", "Streaming"].includes(f.stage) || f.actualRelease != null);
  const aggregateGross = released.reduce((n, f) => n + (f.dom || 0) + (f.int || 0), 0);
  return (
    panel(
      "Self-Distribution",
      "<p>Release films without an outside distributor. Theaters still keep their ticket split, and each film books only the screens exhibitors will give that title.</p>" +
        stats([
          ["Tier", reach.tier],
          ["Domestic studio share", Math.round(reach.studioShare * 100) + "%"],
          ["International studio share", Math.round(reach.studioShare * 100) + "%"],
          ["Exhibitor split", Math.round(reach.exhibitorShare * 100) + "%"],
          ["Distributor fee", "0%"],
          ["Domestic capacity", reach.domesticScreens.toLocaleString() + (reach.domesticScreens === 1 ? " screen" : " screens")],
          ["International capacity", reach.internationalScreens.toLocaleString() + (reach.internationalScreens === 1 ? " screen" : " screens")],
          ["Worldwide capacity", reach.worldwideScreens.toLocaleString() + (reach.worldwideScreens === 1 ? " screen" : " screens")],
        ]) +
        "<p>Next growth: " +
        esc(reach.nextGrowth) +
        ".</p>",
    ) +
    panel(
      "Self-distribution performance",
      stats([
        ["Films released", released.length],
        ["Aggregate gross", money(aggregateGross)],
        ["Open bookings", bookings.filter((b) => b.status === "Booked" || b.status === "Released").length],
      ]),
    ) +
    panel("Self-distributed release bookings", paginatedBookingsHtml(s, bookings, selfBookingPage, "distSelfBookingPage", h))
  );
}

function formatClauseFields(s, { sandbox = false, draft = null } = {}) {
  const ft = draft?.formatTerms || null;
  const selectedFormats = new Set(ft?.formats || []);
  const pills = [
    '<label class="format-pill"><input type="checkbox" name="format_standard" checked> ' + STANDARD_THEATRICAL_FORMAT + "</label>",
  ];
  for (const fmt of THIRD_PARTY_FORMATS) {
    const avail = formatAvailability(s, fmt);
    if (!avail.available && !sandbox) {
      pills.push(
        '<label class="format-pill is-locked"><input type="checkbox" disabled> ' +
          fmt +
          " · theaters from " +
          FORMAT_CATALOG[fmt].fromYear +
          "</label>",
      );
      continue;
    }
    pills.push(
      '<label class="format-pill"><input type="checkbox" name="' +
        FORMAT_FIELD_NAMES[fmt] +
        '" data-format-toggle="' +
        fmt +
        '"' +
        (selectedFormats.has(fmt) ? " checked" : "") +
        "> " +
        fmt +
        (avail.available ? "" : " · opens in " + FORMAT_CATALOG[fmt].fromYear) +
        "</label>",
    );
  }
  for (const fmt of NOVUX_FORMATS) {
    const avail = formatAvailability(s, fmt);
    if (!avail.available && !sandbox) {
      pills.push(
        '<label class="format-pill is-locked"><input type="checkbox" disabled> ' +
          fmt +
          " · unlock in Research &amp; Development</label>",
      );
      continue;
    }
    pills.push(
      '<label class="format-pill"><input type="checkbox" name="' +
        FORMAT_FIELD_NAMES[fmt] +
        '" data-format-toggle="' +
        fmt +
        '"' +
        (selectedFormats.has(fmt) ? " checked" : "") +
        "> " +
        fmt +
        (avail.available ? "" : " · not unlocked yet") +
        "</label>",
    );
  }
  const screens = PREMIUM_FORMATS.map((fmt) => {
    const spec = FORMAT_CATALOG[fmt];
    return (
      '<label class="format-screen-field" data-format-screens="' +
      fmt +
      '" hidden>' +
      fmt +
      ' guaranteed screens <input type="number" name="' +
      spec.screenKey +
      '" value="' +
      (ft?.guaranteedScreens?.[fmt] || 0) +
      '" min="0" max="5000"></label>'
    );
  }).join("");
  return (
    '<div class="format-clauses">' +
    "<p>Include IMAX, Dolby Cinema, 3D, 4DX, and any unlocked Novux formats on this deal. Standard 2D can stay wide while a premium format has an exclusive opening window.</p>" +
    '<div class="format-pill-row">' +
    pills.join("") +
    "</div>" +
    '<div class="format-screen-grid">' +
    screens +
    "</div>" +
    '<div class="deal-section-grid deal-section-grid-3">' +
    '<label>Premium format studio share % <input type="number" name="premiumStudioShare" value="' +
    (ft?.premiumStudioShare != null ? Math.round(ft.premiumStudioShare * 100) : "") +
    '" min="0" max="100" placeholder="Same as studio share"></label>' +
    '<label>Format exclusivity <select name="formatExclusivity">' +
    FORMAT_EXCLUSIVITY_MODES.map((m) => '<option value="' + m + '"' + ((ft?.exclusivity || "none") === m ? " selected" : "") + ">" + (FORMAT_EXCLUSIVITY_LABELS[m] || m) + "</option>").join("") +
    "</select></label>" +
    '<label>Exclusive format window (weeks) <input type="number" name="formatExclusivityWeeks" value="' +
    (ft?.exclusivityWeeks || 2) +
    '" min="0" max="12"></label>' +
    "</div>" +
    (sandbox
      ? "<p><small>Sandbox can write Novux format clauses before R&amp;D is finished. Films still need the matching unlock, or a theater format such as IMAX, before those screens can play.</small></p>"
      : "<p><small>IMAX, Dolby Cinema, 3D, and 4DX can be booked without Novux R&amp;D. Unlock NovuxVision, Novux VR, or Novux Immersion to add those proprietary formats.</small></p>") +
    "</div>"
  );
}

function dealSection(title, body, cols = 2) {
  return (
    '<section class="deal-section"><h4>' +
    title +
    '</h4><div class="deal-section-grid' +
    (cols === 3 ? " deal-section-grid-3" : "") +
    '">' +
    body +
    "</div></section>"
  );
}

export function syncFormatClauseFields(form) {
  if (!form) return;
  for (const field of form.querySelectorAll("[data-format-screens]")) {
    const fmt = field.getAttribute("data-format-screens");
    const toggle = form.querySelector('[data-format-toggle="' + fmt + '"]');
    const on = Boolean(toggle && toggle.checked && !toggle.disabled);
    field.hidden = !on;
    const input = field.querySelector("input");
    if (input && !on) input.value = "0";
  }
}

function filmChoices(s) {
  return eligibleFilmsForDistribution(s).map((f) => [f.id, f.title + " · " + f.stage]);
}

function entityChoices(s) {
  const rows = [["", s.studio + " (parent)"]];
  for (const sub of s.corporate?.subsidiaries || []) {
    if (sub.active === false) continue;
    rows.push([
      sub.id,
      sub.kind === "Distribution Arm" ? sub.name + " · Distribution Arm" : sub.name,
    ]);
  }
  return rows;
}

function dealTypeChoices() {
  return THEATRICAL_AGREEMENT_KINDS.filter((kind) => kind !== "self" && kind !== STREAMING_LICENSE_KIND).map((kind) => [
    kind,
    DEAL_TYPE_LABELS[kind],
  ]);
}

function exclusivityChoices() {
  return EXCLUSIVITY_MODES.map((mode) => [mode, EXCLUSIVITY_LABELS[mode] || mode]);
}

function marketingChoices() {
  return MARKETING_RESPONSIBILITIES.map((mode) => [mode, MARKETING_LABELS[mode] || mode]);
}

function partnerSelect(label, name, rows, { enabled = false, esc = (x) => x, selected = "" } = {}) {
  const options = [["", "N/A"], ...rows]
    .map(([id, text]) => '<option value="' + esc(id) + '"' + ((enabled && String(id) === String(selected)) || (!enabled && id === "") ? " selected" : "") + ">" + esc(text) + "</option>")
    .join("");
  return (
    '<label data-deal-field="' +
    name +
    '"' +
    (enabled ? "" : ' class="is-na"') +
    ">" +
    label +
    '<select name="' +
    name +
    '"' +
    (enabled ? "" : " disabled") +
    ">" +
    options +
    "</select></label>"
  );
}

function cinemaChainPicker(s, esc, { enabled = false, selected = [] } = {}) {
  const chains = availableExhibitors(s);
  const picked = new Set((selected || []).map(String));
  return (
    '<div class="deal-chain-picks' +
    (enabled ? "" : " is-na") +
    '" data-deal-field="chains">' +
    "<p>Cinema chains</p>" +
    '<p class="deal-na-value"' +
    (enabled ? " hidden" : "") +
    ">N/A</p>" +
    '<div class="deal-chain-list"' +
    (enabled ? "" : " hidden") +
    ">" +
    chains
      .map((c) => {
        const terms = exhibitorMarketTerms(c, s);
        return (
          '<label><input type="checkbox" name="chain_' +
          esc(c.id) +
          '" value="1" data-screens="' +
          c.screens +
          '" data-share="' +
          Math.round((terms.studioShare || 0.55) * 100) +
          '" data-notice="' +
          (c.bookingNoticeWeeks || 8) +
          '"' +
          (enabled ? "" : " disabled") +
          (enabled && picked.has(String(c.id)) ? " checked" : "") +
          "> " +
          esc(c.name) +
          "</label>"
        );
      })
      .join("") +
    "</div></div>"
  );
}

function dealTypeHint(kind) {
  return (
    '<p class="deal-type-hint" data-deal-hint>' +
    (DEAL_TYPE_HINTS[kind] || DEAL_TYPE_HINTS.exhibition) +
    "</p>"
  );
}

function dealPartnerFields(s, h, kind, draft = null) {
  const { esc } = h;
  const exhibitorsOn = kind === "exhibition";
  const distributorOn = kind === "third-party";
  const partnerOn = kind === "co-distribution";
  const distributors = availableDistributors(s).map((d) => [d.id, d.name]);
  return (
    dealTypeHint(kind) +
    cinemaChainPicker(s, esc, { enabled: exhibitorsOn, selected: draft?.cinemaChains || [] }) +
    partnerSelect("Distributor", "distributor", distributors, { enabled: distributorOn, esc, selected: draft?.distributor || "" }) +
    partnerSelect("Co-distribution partner", "partner", distributors, { enabled: partnerOn, esc, selected: draft?.partner || "" })
  );
}

function defaultDealTerms(kind) {
  if (kind === "exhibition") return exhibitorMarketTerms([], marketYear);
  return distributorMarketTerms(null, marketYear);
}

export function currentAgreementDateDefaults(s) {
  const now = simDate(s, s.week);
  return {
    signedYear: now.year,
    signedMonth: now.month,
    endYear: now.year + 4,
  };
}

function monthChoices() {
  return [
    [1, "January"],
    [2, "February"],
    [3, "March"],
    [4, "April"],
    [5, "May"],
    [6, "June"],
    [7, "July"],
    [8, "August"],
    [9, "September"],
    [10, "October"],
    [11, "November"],
    [12, "December"],
  ];
}

function hintedField(h, label, key, value, min, max, hint) {
  return (
    '<div class="deal-field">' +
    h.field(label, key, value, min, max) +
    (hint ? '<small class="deal-field-hint" data-hint-for="' + key + '">' + hint + "</small>" : "") +
    "</div>"
  );
}

const OPEN_SCREEN_FIELD_MAX = 1000000;

export function screenGuaranteeInputMax(capacity, currentValue) {
  const current = Math.max(0, Math.round(Number(currentValue) || 0));
  const cap = Math.max(0, Math.round(Number(capacity) || 0));
  if (cap > 0) return Math.max(cap, current, 1);
  return Math.max(OPEN_SCREEN_FIELD_MAX, current, 1);
}

function screenFieldCapacity(snap, field) {
  if (!snap?.ready) return 0;
  if (field === "guaranteedDomesticScreens") return snap.domesticScreens || 0;
  if (field === "guaranteedScreens") return snap.worldwideScreens || 0;
  if (field === "guaranteedTheaters") return snap.theaters || 0;
  return 0;
}

export function syncScreenGuaranteeFieldMaxes(form, kind, selection) {
  if (!form) return;
  const snap = partnerCapacitySnapshot(kind, selection);
  for (const key of ["guaranteedDomesticScreens", "guaranteedScreens", "guaranteedTheaters"]) {
    const input = form.querySelector('input[name="' + key + '"]');
    if (!input) continue;
    input.max = String(screenGuaranteeInputMax(screenFieldCapacity(snap, key), input.value));
  }
}

function partnerCapacitySnapshot(kind, { chains = [], distributor = null } = {}) {
  if (kind === "exhibition") {
    if (!chains.length) {
      return {
        ready: false,
        title: "Cinema chain capacity",
        empty: "Select one or more cinema chains to see their combined screens, theaters, and typical terms.",
      };
    }
    const terms = exhibitorMarketTerms(chains, marketYear);
    const screens = chains.reduce((n, c) => n + (c.screens || 0), 0);
    return {
      ready: true,
      title: chains.map((c) => c.name).join(" + "),
      terms,
      domesticScreens: terms.networkDomesticCapacity || 0,
      internationalScreens: terms.networkInternationalCapacity || 0,
      worldwideScreens: terms.networkCapacity || screens,
      theaters: Math.max(1, Math.round((terms.networkCapacity || screens) / 3.2)),
    };
  }
  if (!distributor) {
    return {
      ready: false,
      title: kind === "co-distribution" ? "Co-distribution partner capacity" : "Distributor capacity",
      empty: "Select a partner to see their screens, theaters, fee, and typical terms.",
    };
  }
  const terms = distributorMarketTerms(distributor, marketYear);
  return {
    ready: true,
    title: distributor.name,
    terms,
    domesticScreens: terms.networkDomesticCapacity || distributor.domesticScreens || 0,
    internationalScreens: terms.networkInternationalCapacity || distributor.internationalScreens || 0,
    worldwideScreens: terms.networkCapacity || 0,
    theaters: Math.max(1, Math.round((terms.networkCapacity || 0) / 1.35)),
  };
}

function partnerCapacityHtml(kind, selection = {}) {
  const snap = partnerCapacitySnapshot(kind, selection);
  if (!snap.ready) {
    return (
      '<div class="partner-capacity-card" data-partner-capacity>' +
      "<p><strong>" +
      snap.title +
      "</strong></p><p>" +
      snap.empty +
      "</p></div>"
    );
  }
  const terms = snap.terms;
  return (
    '<div class="partner-capacity-card" data-partner-capacity>' +
    "<p><strong>" +
    snap.title +
    " capacity</strong></p>" +
    '<dl class="partner-offer-grid">' +
    "<div><dt>Domestic screens</dt><dd>" +
    snap.domesticScreens.toLocaleString() +
    "</dd></div>" +
    "<div><dt>International screens</dt><dd>" +
    snap.internationalScreens.toLocaleString() +
    "</dd></div>" +
    "<div><dt>Worldwide screens</dt><dd>" +
    snap.worldwideScreens.toLocaleString() +
    "</dd></div>" +
    "<div><dt>Theaters</dt><dd>" +
    snap.theaters.toLocaleString() +
    "</dd></div>" +
    "<div><dt>Typical studio share</dt><dd>" +
    Math.round((terms.studioShare || 0) * 100) +
    "%</dd></div>" +
    "<div><dt>Distributor fee</dt><dd>" +
    Math.round(
      effectiveDistributionFee(previewStudio, terms.distributionFee || 0, {
        territories: { international: Boolean(terms.international !== false && (snap.internationalScreens || 0) > 0) },
        terms,
      }) * 100,
    ) +
    "%</dd></div>" +
    "<div><dt>Booking notice</dt><dd>" +
    (terms.bookingNoticeWeeks || 0) +
    " weeks</dd></div>" +
    "<div><dt>Typical minimum run</dt><dd>" +
    (terms.minRunWeeks || 0) +
    " weeks</dd></div>" +
    "</dl>" +
    "<p>Partner capacity: " +
    snap.domesticScreens.toLocaleString() +
    " domestic / " +
    snap.worldwideScreens.toLocaleString() +
    " worldwide screens across " +
    snap.theaters.toLocaleString() +
    " theaters. Guaranteed screens are a contractual floor for one film, not the partner’s full circuit.</p>" +
    "</div>"
  );
}

function capacityHint(kind, selection, field) {
  const snap = partnerCapacitySnapshot(kind, selection);
  if (!snap.ready) return "Choose a partner to see the matching capacity and typical range.";
  const terms = snap.terms;
  if (field === "guaranteedDomesticScreens") {
    return (
      "Partner capacity: " +
      snap.domesticScreens.toLocaleString() +
      " domestic screens. Typical guarantee: " +
      (terms.guaranteedDomesticScreens || 0).toLocaleString() +
      "."
    );
  }
  if (field === "guaranteedScreens") {
    return (
      "Partner capacity: " +
      snap.domesticScreens.toLocaleString() +
      " domestic / " +
      snap.worldwideScreens.toLocaleString() +
      " worldwide screens across " +
      snap.theaters.toLocaleString() +
      " theaters. International screens are worldwide minus domestic."
    );
  }
  if (field === "guaranteedTheaters") {
    return "Partner circuit: about " + snap.theaters.toLocaleString() + " theaters. Typical guarantee: " + (terms.guaranteedTheaters || 0).toLocaleString() + ".";
  }
  if (field === "bookingNoticeWeeks") return "This partner typically asks for " + (terms.bookingNoticeWeeks || 0) + " weeks of booking notice.";
  if (field === "minRunWeeks") return "Typical minimum theatrical run with this partner: " + (terms.minRunWeeks || 0) + " weeks.";
  return "";
}

function thresholdPreviewText(value, moneyFn = formatMoney) {
  const n = Math.max(0, Number(value) || 0);
  if (!n) return "Leave this at 0 if you want to activate option pictures yourself. A threshold can also open remaining locked options automatically after a film reaches that worldwide gross.";
  return "Locked option pictures also open automatically after a film reaches " + moneyFn(n) + " worldwide.";
}

function dealPreviewHtml() {
  return '<div class="deal-preview-card" data-deal-preview><p><strong>Deal preview</strong></p><p>Choose a partner to preview the pictures, screens, split, and term.</p></div>';
}

function commitmentFieldsHtml(s, h, terms, { sandbox = false, kind = "exhibition", draft = null } = {}) {
  const datesNow = currentAgreementDateDefaults(s);
  const dates = sandbox
    ? hintedField(h, "Signed year", "signedYear", datesNow.signedYear, 1900, 2200, "Defaults to the current game year.") +
      '<div class="deal-field"><label>Signed month<select name="signedMonth">' +
      monthChoices()
        .map(([id, label]) => '<option value="' + id + '"' + (id === datesNow.signedMonth ? " selected" : "") + ">" + label + "</option>")
        .join("") +
      '</select></label><small class="deal-field-hint">Defaults to the current game month. The day of the month is not used.</small></div>' +
      hintedField(h, "Ends year", "endYear", datesNow.endYear, 1900, 2200, "Defaults to four years after the current game year.")
    : "";
  const domesticOn = draft ? draft.domestic !== false : true;
  const internationalOn = draft ? Boolean(draft.international) : true;
  const capacitySelection = draft
    ? {
        chains: (draft.cinemaChains || []).map((id) => findExhibitor(id)).filter(Boolean),
        distributor: draft.distributor ? findDistributor(draft.distributor) : draft.partner ? findDistributor(draft.partner) : null,
      }
    : {};
  const capacitySnap = partnerCapacitySnapshot(kind, capacitySelection);
  const domesticScreensValue = draft?.guaranteedDomesticScreens || terms.guaranteedDomesticScreens || 1200;
  const worldwideScreensValue = draft?.guaranteedScreens || terms.guaranteedScreens;
  const theatersValue = draft?.guaranteedTheaters || terms.guaranteedTheaters;
  return (
    partnerCapacityHtml(kind, capacitySelection) +
    dates +
    hintedField(
      h,
      "Guaranteed domestic screens",
      "guaranteedDomesticScreens",
      domesticScreensValue,
      1,
      screenGuaranteeInputMax(screenFieldCapacity(capacitySnap, "guaranteedDomesticScreens"), domesticScreensValue),
      capacityHint(kind, capacitySelection, "guaranteedDomesticScreens"),
    ) +
    hintedField(
      h,
      "Guaranteed worldwide screens",
      "guaranteedScreens",
      worldwideScreensValue,
      1,
      screenGuaranteeInputMax(screenFieldCapacity(capacitySnap, "guaranteedScreens"), worldwideScreensValue),
      capacityHint(kind, capacitySelection, "guaranteedScreens"),
    ) +
    hintedField(
      h,
      "Guaranteed theaters",
      "guaranteedTheaters",
      theatersValue,
      1,
      screenGuaranteeInputMax(screenFieldCapacity(capacitySnap, "guaranteedTheaters"), theatersValue),
      capacityHint(kind, capacitySelection, "guaranteedTheaters"),
    ) +
    hintedField(h, "Minimum run (weeks)", "minRunWeeks", draft?.minRunWeeks || (sandbox ? 5 : 4), 1, 32, capacityHint(kind, {}, "minRunWeeks")) +
    hintedField(h, "Booking notice (weeks)", "bookingNoticeWeeks", draft?.bookingNoticeWeeks ?? terms.bookingNoticeWeeks, 0, 26, capacityHint(kind, {}, "bookingNoticeWeeks")) +
    h.select("Exclusivity", "exclusivity", exclusivityChoices(), draft?.exclusivity || (sandbox ? "first-release" : undefined)) +
    hintedField(h, "Guaranteed pictures", "guaranteedFilms", draft?.guaranteedFilms || 1, 1, 12, "Pictures the studio must deliver on this agreement.") +
    hintedField(h, "Option pictures", "optionFilms", draft?.optionFilms ?? (sandbox ? 4 : 0), 0, 12, "Locked extra pictures. Activate an option on the agreement to use one, or set a box-office threshold to open them automatically.") +
    hintedField(h, "Extra pictures without an option", "optionalFilms", draft?.optionalFilms || 0, 0, 12, "Additional pictures that can be booked without activating an option.") +
    hintedField(
      h,
      "Worldwide gross that opens options ($K)",
      "performanceThreshold",
      draft?.performanceThreshold ?? (sandbox ? 50000 : 0),
      0,
      10000000,
      thresholdPreviewText(draft?.performanceThreshold ?? (sandbox ? 50000 : 0), h.money || formatMoney),
    ) +
    '<div class="deal-rights-row"><label><input type="checkbox" name="domestic"' +
    (domesticOn ? " checked" : "") +
    "> Domestic rights</label><label><input type=\"checkbox\" name=\"international\"" +
    (internationalOn ? " checked" : "") +
    "> International rights</label></div>" +
    dealPreviewHtml()
  );
}

// When a film can use agreements signed by different entities (its lead label, co-labels, or the
// parent studio), name the signing entity on each choice so they can be told apart.
export function agreementEntitySuffix(s, applicable, a) {
  const entities = new Set((applicable || []).map((x) => String(x.entityId ?? "")));
  if (entities.size < 2) return "";
  if (a.entityId == null || a.entityId === "") return " · Parent";
  const sub = (s.corporate?.subsidiaries || []).find((x) => x && String(x.id) === String(a.entityId));
  return sub?.name ? " · " + sub.name : "";
}

export function filmDistributionChoices(s, f) {
  const attached = attachedAgreement(s, f);
  const rows = [["", "Default Self-Distribution"]];
  const applicable = agreementsForFilm(s, f);
  for (const a of applicable) {
    rows.push([String(a.id), a.title + " · " + (a.counterparty?.name || "Partner") + agreementEntitySuffix(s, applicable, a)]);
  }
  if (attached && !rows.some(([id]) => id === String(attached.id))) {
    rows.push([String(attached.id), attached.title + " · " + (attached.counterparty?.name || "Partner")]);
  }
  return rows;
}

export function filmDistributionAssignmentHtml(s, f, h) {
  if (!filmEligibleForDistributionAssignment(s, f)) return "";
  const { form, select, btn, esc } = h;
  const attached = attachedAgreement(s, f);
  const reach = selfDistributionReach(s);
  const current = attached
    ? attached.title + " · " + (attached.counterparty?.name || "Partner")
    : "Default Self-Distribution · up to " +
      reach.domesticScreens.toLocaleString() +
      " domestic / " +
      reach.worldwideScreens.toLocaleString() +
      " worldwide screens";
  const slot = attached ? (attached.slots || []).find((x) => x.filmId === f.id) : null;
  const warning =
    slot?.kind === "guaranteed"
      ? "<p>This film is filling a guaranteed slot on " +
        esc(attached.title) +
        ". Returning to self-distribution leaves that commitment open.</p>"
      : "";
  return (
    "<p>Current assignment: <strong>" +
    esc(current) +
    "</strong></p>" +
    warning +
    form(
      "distAssign",
      select("Distribution assignment", "agreementId", filmDistributionChoices(s, f), attached ? String(attached.id) : "") +
        '<input type="hidden" name="filmId" value="' +
        f.id +
        '">',
      "Save distribution assignment",
      f.id,
    ) +
    (attached
      ? btn("Return to Self-Distribution", "distDetach", f.id)
      : "")
  );
}

export function syncDistributionDealForm(form, { seedDefaults = true } = {}) {
  if (!form) return;
  const kindSel = form.querySelector('select[name="kind"]');
  if (!kindSel) return;
  const kind = kindSel.value;
  const hint = form.querySelector("[data-deal-hint]");
  if (hint) hint.textContent = DEAL_TYPE_HINTS[kind] || "";

  const chainsOn = kind === "exhibition";
  const distributorOn = kind === "third-party";
  const partnerOn = kind === "co-distribution";
  const feeOn = kind !== "self";

  const chainBox = form.querySelector('[data-deal-field="chains"]');
  if (chainBox) {
    chainBox.classList.toggle("is-na", !chainsOn);
    const na = chainBox.querySelector(".deal-na-value");
    const list = chainBox.querySelector(".deal-chain-list");
    if (na) na.hidden = chainsOn;
    if (list) list.hidden = !chainsOn;
    chainBox.querySelectorAll('input[type="checkbox"]').forEach((box) => {
      box.disabled = !chainsOn;
      if (!chainsOn) box.checked = false;
    });
  }

  const setSelect = (name, enabled) => {
    const sel = form.querySelector('select[name="' + name + '"]');
    const label = form.querySelector('[data-deal-field="' + name + '"]');
    if (!sel) return;
    sel.disabled = !enabled;
    if (!enabled) sel.value = "";
    if (label) label.classList.toggle("is-na", !enabled);
  };
  setSelect("distributor", distributorOn);
  setSelect("partner", partnerOn);

  const fee = form.querySelector('input[name="distributionFee"]');
  if (fee) {
    fee.disabled = !feeOn;
    if (!feeOn) fee.value = "0";
    fee.closest("label")?.classList.toggle("is-na", !feeOn);
  }

  if (seedDefaults) applyDealMarketDefaults(form, kind);
  syncFormatClauseFields(form);
  refreshDealFormContext(form);
}

function selectedDealPartners(form, kind) {
  if (kind === "exhibition") {
    const chains = [...form.querySelectorAll('[data-deal-field="chains"] input[type="checkbox"]:checked')]
      .map((box) => findExhibitor(box.name.slice(6)))
      .filter(Boolean);
    return { chains, distributor: null };
  }
  if (kind === "third-party") {
    return { chains: [], distributor: findDistributor(form.querySelector('select[name="distributor"]')?.value) };
  }
  if (kind === "co-distribution") {
    return { chains: [], distributor: findDistributor(form.querySelector('select[name="partner"]')?.value) };
  }
  return { chains: [], distributor: null };
}

function refreshDealFormContext(form) {
  const kind = form.querySelector('select[name="kind"]')?.value || "exhibition";
  const selection = selectedDealPartners(form, kind);
  const capacity = form.querySelector("[data-partner-capacity]");
  if (capacity) capacity.outerHTML = partnerCapacityHtml(kind, selection);
  for (const key of ["guaranteedDomesticScreens", "guaranteedScreens", "guaranteedTheaters", "bookingNoticeWeeks", "minRunWeeks"]) {
    const hint = form.querySelector('[data-hint-for="' + key + '"]');
    if (hint) hint.textContent = capacityHint(kind, selection, key);
  }
  syncScreenGuaranteeFieldMaxes(form, kind, selection);
  const threshold = form.querySelector('input[name="performanceThreshold"]');
  const thresholdHint = form.querySelector('[data-hint-for="performanceThreshold"]');
  if (thresholdHint) thresholdHint.textContent = thresholdPreviewText(threshold?.value || 0);
  const preview = form.querySelector("[data-deal-preview]");
  if (preview) preview.outerHTML = liveDealPreviewHtml(form, kind, selection);
}

function liveDealPreviewHtml(form, kind, selection) {
  const snap = partnerCapacitySnapshot(kind, selection);
  const partner = snap.ready ? snap.title : "No partner selected";
  const guaranteed = form.querySelector('input[name="guaranteedFilms"]')?.value || "1";
  const options = form.querySelector('input[name="optionFilms"]')?.value || "0";
  const extras = form.querySelector('input[name="optionalFilms"]')?.value || "0";
  const screens = form.querySelector('input[name="guaranteedScreens"]')?.value || "0";
  const domesticScreens = form.querySelector('input[name="guaranteedDomesticScreens"]')?.value || "0";
  const internationalOn = Boolean(form.querySelector('input[name="international"]')?.checked);
  const domesticOn = form.querySelector('input[name="domestic"]') ? Boolean(form.querySelector('input[name="domestic"]').checked) : true;
  const internationalScreens = internationalOn
    ? Math.max(0, Number(screens || 0) - (domesticOn ? Number(domesticScreens || 0) : 0))
    : 0;
  const share = form.querySelector('input[name="studioShare"]')?.value || "0";
  const endYear = form.querySelector('input[name="endYear"]')?.value;
  return (
    '<div class="deal-preview-card" data-deal-preview>' +
    "<p><strong>Deal preview</strong></p>" +
    "<p>" +
    partner +
    " · " +
    guaranteed +
    " guaranteed, " +
    options +
    " option, " +
    extras +
    " extra pictures · " +
    Number(domesticScreens || 0).toLocaleString() +
    " domestic / " +
    internationalScreens.toLocaleString() +
    " international / " +
    Number(screens || 0).toLocaleString() +
    " worldwide guaranteed screens · " +
    share +
    "% studio share" +
    (endYear ? " · ends " + endYear : "") +
    ".</p></div>"
  );
}

function applyDealMarketDefaults(form, kind) {
  const share = form.querySelector('input[name="studioShare"]');
  const exhibitorShare = form.querySelector('input[name="exhibitorShare"]');
  const screens = form.querySelector('input[name="guaranteedScreens"]');
  const domesticScreens = form.querySelector('input[name="guaranteedDomesticScreens"]');
  const theaters = form.querySelector('input[name="guaranteedTheaters"]');
  const notice = form.querySelector('input[name="bookingNoticeWeeks"]');
  const fee = form.querySelector('input[name="distributionFee"]');
  let terms = selfMarketTerms();
  if (kind === "exhibition") {
    const selected = [...form.querySelectorAll('[data-deal-field="chains"] input[type="checkbox"]:checked')]
      .map((box) => findExhibitor(box.name.slice(6)))
      .filter(Boolean);
    terms = exhibitorMarketTerms(selected, marketYear);
  } else if (kind === "third-party") {
    const dist = findDistributor(form.querySelector('select[name="distributor"]')?.value);
    terms = distributorMarketTerms(dist, marketYear);
  } else if (kind === "co-distribution") {
    const dist = findDistributor(form.querySelector('select[name="partner"]')?.value);
    terms = distributorMarketTerms(dist, marketYear);
  }
  if (share) share.value = String(Math.round((terms.studioShare || 0.45) * 100));
  if (exhibitorShare) exhibitorShare.value = String(Math.round((terms.exhibitorShare || 0.55) * 100));
  if (screens) screens.value = String(terms.guaranteedScreens || 3000);
  if (domesticScreens) domesticScreens.value = String(terms.guaranteedDomesticScreens || Math.round((terms.guaranteedScreens || 3000) * 0.45));
  if (theaters) theaters.value = String(terms.guaranteedTheaters || 2500);
  if (notice) notice.value = String(terms.bookingNoticeWeeks ?? 6);
  const minRun = form.querySelector('input[name="minRunWeeks"]');
  if (minRun && terms.minRunWeeks) minRun.value = String(terms.minRunWeeks);
  if (fee && kind !== "self") fee.value = String(Math.round((terms.distributionFee || 0) * 100));
  const domestic = form.querySelector('input[name="domestic"]');
  const international = form.querySelector('input[name="international"]');
  if (domestic && terms.territories) domestic.checked = terms.territories.includes("domestic") || terms.territories.includes("canada") || !terms.territories.length;
  if (international && terms.territories) international.checked = terms.territories.some((t) => t !== "domestic" && t !== "canada");
}

export function syncDistributionDealForms(root = document) {
  root.querySelectorAll('form[data-action="distNegotiate"], form[data-action="distSandboxCreate"]').forEach((form) => {
    if (form.querySelector('input[name="renewedFromId"]')) {
      form.dataset.dealReady = "1";
      form.dataset.renewal = "1";
      return;
    }
    if (!form.dataset.dealReady) {
      form.dataset.dealReady = "1";
      syncDistributionDealForm(form);
    } else {
      syncDistributionDealForm(form, { seedDefaults: false });
    }
  });
}

function negotiateAgreementHtml(s, h, films, entities) {
  const { form, field, select } = h;
  const draft = s.distribution?.pendingRenewal || null;
  const negotiateKind = draft?.kind || "exhibition";
  const negotiateTerms = draft
    ? {
        studioShare: (draft.studioShare || 0) / 100,
        exhibitorShare: (draft.exhibitorShare || 0) / 100,
        distributionFee: (draft.distributionFee || 0) / 100,
        guaranteedScreens: draft.guaranteedScreens,
        guaranteedDomesticScreens: draft.guaranteedDomesticScreens,
        guaranteedTheaters: draft.guaranteedTheaters,
        bookingNoticeWeeks: draft.bookingNoticeWeeks,
      }
    : defaultDealTerms(negotiateKind);
  return (
    (draft
      ? '<p class="renewal-banner">' + h.esc(draft.banner || "Renewing this agreement — partner is open to improved terms") + "</p>"
      : "") +
    form(
      "distNegotiate",
      (draft ? '<input type="hidden" name="renewedFromId" value="' + h.esc(draft.agreementId) + '">' : "") +
        dealSection(
          "Deal & Counterparty",
          select("Deal type", "kind", dealTypeChoices(), negotiateKind) +
            dealPartnerFields(s, h, negotiateKind, draft) +
            select("Studio label", "entityId", entities, draft?.entityId ?? undefined),
        ) +
        dealSection(
          "Dates, Territories & Commitments",
          commitmentFieldsHtml(s, h, negotiateTerms, { sandbox: false, kind: negotiateKind, draft }),
        ) +
        dealSection(
          "Revenue Split, Fees & Financing",
          field("Studio ticket share %", "studioShare", draft?.studioShare ?? Math.round(negotiateTerms.studioShare * 100), 0, 100) +
            field("Exhibitor share %", "exhibitorShare", draft?.exhibitorShare ?? Math.round(negotiateTerms.exhibitorShare * 100), 0, 100) +
            field("Distribution fee %", "distributionFee", draft?.distributionFee ?? Math.round((negotiateTerms.distributionFee || 0) * 100), 0, 50) +
            select("Marketing paid by", "marketing", marketingChoices(), draft?.marketing) +
            field("Advance ($K)", "advance", draft?.advance || 0, 0, 1000000),
        ) +
        dealSection("Premium Format Clauses (Optional)", formatClauseFields(s, { draft }), 3) +
        (films.length ? dealSection("Attach a film", select("Attach film", "filmId", [["", "None"], ...films])) : ""),
      draft ? "Sign renewal" : "Sign agreement",
    )
  );
}

export function distributionPanel(s, h) {
  previewStudio = s;
  initDistribution(s);
  marketYear = simDate(s, s.week).year;
  const { panel, stats, table, form, field, select, btn, esc, money } = h;
  const summary = distributionSummary(s);
  const offers = negotiateOffers(s);
  const films = filmChoices(s);
  const entities = entityChoices(s);
  const reach = selfDistributionReach(s);
  const overview = stats([
    ["Active agreements", summary.activeAgreements],
    ["Open bookings", summary.bookings],
    ["Festival rights", summary.festivalRights],
    ["Credit drawn", money(summary.facilitiesDrawn)],
  ]);
  const selfReachCard =
    '<div class="self-reach-card">' +
    "<p><strong>Default Self-Distribution Reach</strong></p>" +
    "<p>" +
    esc(reach.tier) +
    " capability · " +
    reach.domesticScreens.toLocaleString() +
    (reach.domesticScreens === 1 ? " domestic screen · " : " domestic screens · ") +
    reach.worldwideScreens.toLocaleString() +
    (reach.worldwideScreens === 1 ? " worldwide screen · " : " worldwide screens · ") +
    Math.round(reach.studioShare * 100) +
    "% studio ticket share · " +
    Math.round(reach.exhibitorShare * 100) +
    "% exhibitor split · 0% distributor fee · " +
    reach.bookingNoticeWeeks +
    " week booking notice.</p>" +
    "<p>This is the most screens your studio can service. Each self-distributed film still books only what exhibitors will give that title. A Direct Exhibition agreement can guarantee more screens, a negotiated split, and a minimum run.</p>" +
    "<p>Self-distribution removes the outside distributor fee. Theaters still keep their ticket split, and the studio still pays normal distribution and delivery costs.</p>" +
    "<p>Next growth: " +
    esc(reach.nextGrowth) +
    ".</p></div>";
  const deals = agreementListHtml(s, h);
  const historical = historicalAgreementsHtml(s, h);

  const facilities = (s.distribution.facilities || []).length
    ? table(
        "Facility|Limit|Drawn|Due|Actions",
        s.distribution.facilities.map((f) => [
          esc(f.name),
          money(f.limit),
          money(f.drawn),
          date(s, f.repayByWeek),
          f.status === "Open"
            ? btn("Draw", "distDraw", f.id) + " " + (f.drawn ? btn("Repay", "distRepay", f.id) : "")
            : esc(f.status),
        ]),
      ) +
      (s.distribution.facilities.some((f) => f.status === "Open")
        ? form(
            "distDraw",
            field("Draw amount ($K)", "amount", 100, 1, 1000000) +
              select(
                "Facility",
                "facilityId",
                s.distribution.facilities.filter((f) => f.status === "Open").map((f) => [f.id, f.name]),
              ),
            "Draw credit",
          ) +
          form(
            "distRepay",
            field("Repay amount ($K)", "amount", 100, 1, 1000000) +
              select(
                "Facility",
                "facilityId",
                s.distribution.facilities.filter((f) => f.drawn > 0).map((f) => [f.id, f.name]),
              ),
            "Repay credit",
          )
        : "")
    : "<p>No distribution credit facilities are open.</p>";

  const negotiate = negotiateAgreementHtml(s, h, films, entities);

  const attach = films.length && listAgreements(s, { status: "Active" }).length
    ? form(
        "distAttach",
        select(
          "Agreement",
          "agreementId",
          listAgreements(s, { status: "Active" }).map((a) => [a.id, a.title]),
        ) + select("Film", "filmId", films),
        "Attach film",
      )
    : "";

  const offerTable =
    '<div class="partner-offer-list">' +
    offers
      .map(
        (o) =>
          '<article class="partner-offer">' +
          "<h4>" +
          esc(o.title) +
          "</h4>" +
          "<p>" +
          esc(o.typeLabel || DEAL_TYPE_LABELS[o.kind] || o.kind) +
          " · " +
          esc(o.territory || "—") +
          "</p>" +
          '<dl class="partner-offer-grid">' +
          "<div><dt>Network capacity</dt><dd>" +
          (o.networkCapacity || 0).toLocaleString() +
          " screens</dd></div>" +
          "<div><dt>Guaranteed screens</dt><dd>" +
          (o.guaranteedScreens || 0).toLocaleString() +
          "</dd></div>" +
          "<div><dt>Domestic reach</dt><dd>" +
          (o.typicalDomesticScreens || o.guaranteedDomesticScreens || 0).toLocaleString() +
          "</dd></div>" +
          "<div><dt>International reach</dt><dd>" +
          (o.typicalInternationalScreens || o.guaranteedInternationalScreens || 0).toLocaleString() +
          "</dd></div>" +
          "<div><dt>Exhibitor share</dt><dd>" +
          (o.exhibitorShare || 0) +
          "%</dd></div>" +
          "<div><dt>Distributor fee</dt><dd>" +
          (o.distributionFee || 0) +
          "%</dd></div>" +
          "<div><dt>Studio receipts</dt><dd>" +
          o.studioShare +
          "%</dd></div>" +
          "<div><dt>Booking notice</dt><dd>" +
          o.bookingNoticeWeeks +
          " weeks</dd></div>" +
          "</dl></article>",
      )
      .join("") +
    "</div>";

  const sandbox =
    s.mode === "Sandbox" ? sandboxDistributionBuilder(s, h) : "";
  const tabs = [
    ["overview", "Overview & Agreements"],
    ["partners", "Available Partners"],
    ["negotiate", "Negotiate Agreement"],
    ["credit", "Distribution Credit"],
    ["self", "Self-Distribution"],
  ];
  if (s.mode === "Sandbox") tabs.push(["custom", "Custom Agreement"]);
  const activeTab = tabs.some(([id]) => id === distributionTab) ? distributionTab : "overview";
  const subNav =
    '<div class="sub-tabs distribution-tabs" role="tablist" aria-label="Distribution Deals views">' +
    tabs
      .map(([id, label]) => btn(label, "distTab", id, activeTab === id ? "selected" : ""))
      .join("") +
    "</div>";

  const selected = selectedAgreementId ? getAgreement(s, selectedAgreementId) : null;
  let body = "";
  if (activeTab === "partners") {
    body = panel(
      "Available partners this year",
      "<p>Network capacity is the partner’s full circuit. Guaranteed screens are the contractual floor for one film. Domestic and international reach are typical wide-release bookings, not a promise of every screen.</p>" +
        offerTable,
    );
  } else if (activeTab === "negotiate") {
    body = panel(s.distribution?.pendingRenewal ? "Renew agreement" : "Negotiate a new agreement", negotiate);
  } else if (activeTab === "custom") {
    body = sandbox;
  } else if (activeTab === "credit") {
    body = panel("Distribution credit", facilities);
  } else if (activeTab === "self") {
    body = selfDistributionHtml(s, h);
  } else if (selected) {
    body = agreementDetailHtml(s, selected, h);
  } else {
    body =
      panel(
        "Theatrical distribution",
        "<p>Book cinema chains, outside distributors, or release films yourself. Signed terms set the studio’s ticket share, screen count, minimum run, how far ahead a date must be booked, and any IMAX, Dolby Cinema, 3D, 4DX, or Novux format commitments.</p>" +
          overview +
          selfReachCard,
      ) +
      panel("Current agreements", "<p>Open an agreement to review commitments, partner satisfaction, performance, and bookings.</p>" + deals + attach) +
      (historical ? panel("Historical Agreements", historical) : "");
  }

  return subNav + body;
}

export function sandboxDistributionBuilder(s, h) {
  const { panel, field, select, form } = h;
  if (s.mode !== "Sandbox") return "";
  marketYear = simDate(s, s.week).year;
  const entities = entityChoices(s);
  const sandboxKind = "exhibition";
  const sandboxTerms = defaultDealTerms(sandboxKind);
  return panel(
    "Custom distribution agreement",
    "<p>Build any theatrical or exhibition deal from its actual terms. Nothing is added to a save unless you create it here.</p>" +
      form(
        "distSandboxCreate",
        dealSection(
          "Deal & Counterparty",
          field("Agreement name", "title", "Custom distribution agreement") +
            select("Deal type", "kind", dealTypeChoices(), sandboxKind) +
            dealPartnerFields(s, h, sandboxKind) +
            select("Studio label", "entityId", entities),
        ) +
          dealSection(
            "Dates, Territories & Commitments",
            commitmentFieldsHtml(s, h, sandboxTerms, { sandbox: true, kind: sandboxKind }),
            3,
          ) +
          dealSection(
            "Revenue Split, Fees & Financing",
            field("Studio ticket share %", "studioShare", Math.round(sandboxTerms.studioShare * 100), 0, 100) +
              field("Exhibitor share %", "exhibitorShare", Math.round(sandboxTerms.exhibitorShare * 100), 0, 100) +
              field("Distribution fee %", "distributionFee", 0, 0, 50) +
              select("Marketing paid by", "marketing", marketingChoices(), "studio") +
              field("Advance ($K)", "advance", 0, 0, 1000000) +
              field("Grant ($K)", "grant", 0, 0, 1000000) +
              field("Revolving credit ($K)", "revolver", 0, 0, 10000000) +
              field("Credit term (years)", "revolverYears", 5, 1, 15),
            3,
          ) +
          dealSection("Premium Format Clauses (Optional)", formatClauseFields(s, { sandbox: true }), 3) +
          '<input type="hidden" name="custom" value="1">' +
          '<input type="hidden" name="sign" value="1">',
        "Create custom agreement",
      ),
  );
}
