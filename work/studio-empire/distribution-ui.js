import {
  initDistribution,
  listAgreements,
  availableExhibitors,
  availableDistributors,
  negotiateOffers,
  distributionSummary,
  THEATRICAL_AGREEMENT_KINDS,
  DEAL_TYPE_LABELS,
  DEAL_TYPE_HINTS,
  EXCLUSIVITY_MODES,
  EXCLUSIVITY_LABELS,
  MARKETING_RESPONSIBILITIES,
  MARKETING_LABELS,
  FORMAT_EXCLUSIVITY_MODES,
  FORMAT_EXCLUSIVITY_LABELS,
  formatCommitmentSummary,
  exhibitorMarketTerms,
  distributorMarketTerms,
  selfMarketTerms,
  selfDistributionReach,
  findExhibitor,
  findDistributor,
  attachedAgreement,
  agreementsForFilm,
  getAgreement,
  agreementOutlook,
  paginateList,
  BOOKING_PAGE_SIZE,
  listBookings,
} from "./distribution.js";
import { simDate } from "./history.js";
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

function agreementListHtml(s, h) {
  const { esc, money, btn } = h;
  const rows = listAgreements(s);
  if (!rows.length) return "<p>No theatrical distribution agreements yet. Self-distribution remains available for every finished film.</p>";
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
          " films · expires " +
          date(s, a.endWeek) +
          (a.financing?.grant?.amount ? " · grant " + money(a.financing.grant.amount) : "") +
          " · " +
          esc(formatCommitmentSummary(a) || "Standard 2D") +
          "</p></article>",
      )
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
      esc(a?.counterparty?.name || (b.legacy ? "Existing arrangement" : "Self-distribution")),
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

function agreementDetailHtml(s, a, h) {
  const { panel, stats, btn, esc, money } = h;
  const outlook = agreementOutlook(s, a);
  const perf = outlook.performance;
  const terms = a.terms || {};
  const bookings = listBookings(s, { agreementId: a.id }).slice().sort((x, y) => (y.releaseWeek || 0) - (x.releaseWeek || 0));
  const formats = formatCommitmentSummary(a) || "Standard 2D";
  const territories = [
    a.territories?.domestic !== false && terms.domestic !== false ? "Domestic" : null,
    a.territories?.international || terms.international ? "International" : null,
  ]
    .filter(Boolean)
    .join(" / ") || "Domestic";
  return (
    '<section class="agreement-profile">' +
    '<div class="agreement-profile-header">' +
    btn("← Back to Agreements", "distAgreementBack", "", "studio-back") +
    '<div class="agreement-profile-title"><h3>' +
    esc(a.title) +
    "</h3><p>" +
    esc(a.counterparty?.name || "Partner") +
    " · " +
    esc(DEAL_TYPE_LABELS[a.kind] || a.kind) +
    " · " +
    esc(a.status) +
    "</p></div></div>" +
    stats([
      ["Status", a.status],
      ["Partner", a.counterparty?.name || "—"],
      ["Territory", territories],
      ["Formats", formats],
      ["Expires", date(s, a.endWeek)],
      ["Studio receipts", moneyShare(terms.studioShare)],
      ["Exhibitor share", moneyShare(terms.exhibitorShare)],
      ["Distributor fee", moneyShare(terms.distributionFee || 0)],
    ]) +
    panel(
      "Contractual commitments",
      "<p>Film slate: " +
        (a.guaranteedFilms || 0) +
        " guaranteed, " +
        (a.optionFilms || 0) +
        " option, " +
        (a.optionalFilms || 0) +
        " optional.</p>" +
        "<p>Delivery: " +
        (terms.bookingNoticeWeeks || 0) +
        " weeks booking notice and a " +
        (terms.minRunWeeks || 0) +
        "-week minimum run.</p>" +
        "<p>Marketing: " +
        esc(MARKETING_LABELS[terms.marketing] || terms.marketing || "Studio pays") +
        (terms.marketingMinimum ? " · minimum campaign " + money(terms.marketingMinimum) : "") +
        ".</p>" +
        "<p>Screens: " +
        (terms.networkCapacity || terms.guaranteedScreens || 0).toLocaleString() +
        " partner network capacity · " +
        (terms.guaranteedDomesticScreens || 0).toLocaleString() +
        " guaranteed domestic · " +
        (terms.guaranteedInternationalScreens || 0).toLocaleString() +
        " guaranteed international. A chain’s full inventory is not booked automatically.</p>" +
        (a.financing?.grant?.amount ? "<p>Grant: " + money(a.financing.grant.amount) + "</p>" : "") +
        (a.financing?.advance?.amount ? "<p>Advance: " + money(a.financing.advance.amount) + "</p>" : ""),
    ) +
    panel(
      "Partner satisfaction and renewal outlook",
      stats([
        ["Satisfaction", outlook.satisfaction + " · " + outlook.satisfactionLabel],
        ["Renewal likelihood", outlook.renewalLikelihood + "%"],
        ["Successful films", outlook.successfulFilms],
      ]) +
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
        (a.status === "Active" || a.status === "Expired" || a.status === "Fulfilled"
          ? btn("Renew agreement", "distRenew", a.id)
          : "") +
        (a.status === "Active" ? " " + btn("End agreement", "distEnd", a.id) : ""),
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
  const bookings = (s.distribution.bookings || [])
    .filter((b) => !b.agreementId)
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

function formatClauseFields(s, { sandbox = false } = {}) {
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
        '"> ' +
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
        '"> ' +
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
      '" value="0" min="0" max="5000"></label>'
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
    '<label>Premium format studio share % <input type="number" name="premiumStudioShare" value="" min="0" max="100" placeholder="Same as studio share"></label>' +
    '<label>Format exclusivity <select name="formatExclusivity">' +
    FORMAT_EXCLUSIVITY_MODES.map((m) => '<option value="' + m + '">' + (FORMAT_EXCLUSIVITY_LABELS[m] || m) + "</option>").join("") +
    "</select></label>" +
    '<label>Exclusive format window (weeks) <input type="number" name="formatExclusivityWeeks" value="2" min="0" max="12"></label>' +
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
  return (s.films || [])
    .filter((f) => !f.original && !["Cancelled", "Library", "Streaming"].includes(f.stage))
    .map((f) => [f.id, f.title + " · " + f.stage]);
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
  return THEATRICAL_AGREEMENT_KINDS.filter((kind) => kind !== "self" && kind !== "streaming-license").map((kind) => [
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

function partnerSelect(label, name, rows, { enabled = false, esc = (x) => x } = {}) {
  const options = [["", "N/A"], ...rows]
    .map(([id, text]) => '<option value="' + esc(id) + '"' + (!enabled && id === "" ? " selected" : "") + ">" + esc(text) + "</option>")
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

function cinemaChainPicker(s, esc, { enabled = false } = {}) {
  const chains = availableExhibitors(s);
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

function dealPartnerFields(s, h, kind) {
  const { esc } = h;
  const exhibitorsOn = kind === "exhibition";
  const distributorOn = kind === "third-party";
  const partnerOn = kind === "co-distribution";
  const distributors = availableDistributors(s).map((d) => [d.id, d.name]);
  return (
    dealTypeHint(kind) +
    cinemaChainPicker(s, esc, { enabled: exhibitorsOn }) +
    partnerSelect("Distributor", "distributor", distributors, { enabled: distributorOn, esc }) +
    partnerSelect("Co-distribution partner", "partner", distributors, { enabled: partnerOn, esc })
  );
}

function defaultDealTerms(kind) {
  if (kind === "exhibition") return exhibitorMarketTerms([], marketYear);
  return distributorMarketTerms(null, marketYear);
}

function unreleasedFilms(s) {
  return (s.films || []).filter(
    (f) => !f.original && !["Cancelled", "Library", "Streaming", "In theaters"].includes(f.stage),
  );
}

export function filmDistributionChoices(s, f) {
  const attached = attachedAgreement(s, f);
  const rows = [["", "Default Self-Distribution"]];
  for (const a of agreementsForFilm(s, f)) {
    rows.push([String(a.id), a.title + " · " + (a.counterparty?.name || "Partner")]);
  }
  if (attached && !rows.some(([id]) => id === String(attached.id))) {
    rows.push([String(attached.id), attached.title + " · " + (attached.counterparty?.name || "Partner")]);
  }
  return rows;
}

export function filmDistributionAssignmentHtml(s, f, h) {
  if (!f || f.original || ["Cancelled", "Library", "Streaming", "In theaters"].includes(f.stage)) return "";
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

export function syncDistributionDealForm(form) {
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

  applyDealMarketDefaults(form, kind);
  syncFormatClauseFields(form);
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
  if (fee && kind !== "self") fee.value = String(Math.round((terms.distributionFee || 0) * 100));
  const domestic = form.querySelector('input[name="domestic"]');
  const international = form.querySelector('input[name="international"]');
  if (domestic && terms.territories) domestic.checked = terms.territories.includes("domestic") || terms.territories.includes("canada") || !terms.territories.length;
  if (international && terms.territories) international.checked = terms.territories.some((t) => t !== "domestic" && t !== "canada");
}

export function syncDistributionDealForms(root = document) {
  root.querySelectorAll('form[data-action="distNegotiate"], form[data-action="distSandboxCreate"]').forEach((form) => {
    if (!form.dataset.dealReady) {
      form.dataset.dealReady = "1";
      syncDistributionDealForm(form);
    } else {
      const kind = form.querySelector('select[name="kind"]')?.value;
      const hint = form.querySelector("[data-deal-hint]");
      if (hint && kind) hint.textContent = DEAL_TYPE_HINTS[kind] || "";
    }
  });
}

export function distributionPanel(s, h) {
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
  const assignmentRows = unreleasedFilms(s);
  const assignments = assignmentRows.length
    ? assignmentRows
        .map((film) => panel(esc(film.title) + " · distribution assignment", filmDistributionAssignmentHtml(s, film, h)))
        .join("")
    : "<p>No unreleased theatrical films need a distribution assignment.</p>";

  const deals = agreementListHtml(s, h);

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

  const negotiateKind = "exhibition";
  const negotiateTerms = defaultDealTerms(negotiateKind);
  const negotiate = form(
    "distNegotiate",
    dealSection(
      "Deal & Counterparty",
      select("Deal type", "kind", dealTypeChoices(), negotiateKind) +
        dealPartnerFields(s, h, negotiateKind) +
        select("Studio label", "entityId", entities),
    ) +
      dealSection(
        "Dates, Territories & Commitments",
        field("Guaranteed domestic screens", "guaranteedDomesticScreens", negotiateTerms.guaranteedDomesticScreens || 1200, 1, 20000) +
          field("Guaranteed worldwide screens", "guaranteedScreens", negotiateTerms.guaranteedScreens, 1, 20000) +
          field("Guaranteed theaters", "guaranteedTheaters", negotiateTerms.guaranteedTheaters, 1, 10000) +
          field("Minimum run (weeks)", "minRunWeeks", 4, 1, 32) +
          field("Booking notice (weeks)", "bookingNoticeWeeks", negotiateTerms.bookingNoticeWeeks, 0, 26) +
          select("Exclusivity", "exclusivity", exclusivityChoices()) +
          field("Guaranteed films", "guaranteedFilms", 1, 1, 12) +
          field("Option films", "optionFilms", 0, 0, 12) +
          field("Optional films", "optionalFilms", 0, 0, 12) +
          field("Box office threshold to open options ($K)", "performanceThreshold", 0, 0, 10000000) +
          '<div class="deal-rights-row"><label><input type="checkbox" name="domestic" checked> Domestic rights</label><label><input type="checkbox" name="international" checked> International rights</label></div>',
      ) +
      dealSection(
        "Revenue Split, Fees & Financing",
        field("Studio ticket share %", "studioShare", Math.round(negotiateTerms.studioShare * 100), 0, 100) +
          field("Exhibitor share %", "exhibitorShare", Math.round(negotiateTerms.exhibitorShare * 100), 0, 100) +
          field("Distribution fee %", "distributionFee", Math.round((negotiateTerms.distributionFee || 0) * 100), 0, 50) +
          select("Marketing paid by", "marketing", marketingChoices()) +
          field("Advance ($K)", "advance", 0, 0, 1000000),
      ) +
      dealSection("Premium Format Clauses (Optional)", formatClauseFields(s), 3) +
      (films.length ? dealSection("Attach a film", select("Attach film", "filmId", [["", "None"], ...films])) : ""),
    "Sign agreement",
  );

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
    body = panel("Negotiate a new agreement", negotiate);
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
      panel("Film distribution assignments", assignments) +
      panel("Current agreements", "<p>Open an agreement to review commitments, partner satisfaction, performance, and bookings.</p>" + deals + attach);
  }

  return subNav + body;
}

export function sandboxDistributionBuilder(s, h) {
  const { panel, field, select, form } = h;
  if (s.mode !== "Sandbox") return "";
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
            field("Signed year", "signedYear", s.year, 1900, 2200) +
              field("Signed month", "signedMonth", 7, 1, 12) +
              field("Signed day", "signedDay", 22, 1, 31) +
              field("Ends year", "endYear", s.year + 4, 1900, 2200) +
              field("Guaranteed domestic screens", "guaranteedDomesticScreens", sandboxTerms.guaranteedDomesticScreens || 1200, 1, 20000) +
              field("Guaranteed worldwide screens", "guaranteedScreens", sandboxTerms.guaranteedScreens, 1, 20000) +
              field("Guaranteed theaters", "guaranteedTheaters", sandboxTerms.guaranteedTheaters, 1, 10000) +
              field("Minimum run (weeks)", "minRunWeeks", 5, 1, 32) +
              field("Booking notice (weeks)", "bookingNoticeWeeks", sandboxTerms.bookingNoticeWeeks, 0, 26) +
              select("Exclusivity", "exclusivity", exclusivityChoices(), "first-release") +
              field("Guaranteed films", "guaranteedFilms", 1, 1, 12) +
              field("Option films", "optionFilms", 4, 0, 12) +
              field("Optional films", "optionalFilms", 0, 0, 12) +
              field("Worldwide threshold to open options ($K)", "performanceThreshold", 50000, 0, 10000000) +
              '<div class="deal-rights-row"><label><input type="checkbox" name="domestic" checked> Domestic rights</label><label><input type="checkbox" name="international" checked> International rights</label></div>',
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
