import {
  initDistribution,
  listAgreements,
  availableExhibitors,
  availableDistributors,
  negotiateOffers,
  distributionSummary,
  AGREEMENT_KINDS,
  EXCLUSIVITY_MODES,
  MARKETING_RESPONSIBILITIES,
  FORMAT_EXCLUSIVITY_MODES,
  formatCommitmentSummary,
} from "./distribution.js";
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

function agreementRows(s, h) {
  const { esc, money } = h;
  return listAgreements(s).map((a) => [
    esc(a.title),
    esc(a.counterparty?.name || "—"),
    esc(a.kind),
    esc(a.status),
    moneyShare(a.terms?.studioShare) + " studio",
    (a.filmIds || []).length + " / " + ((a.slots || []).length || 0),
    date(s, a.endWeek),
    a.financing?.grant?.amount ? money(a.financing.grant.amount) : "—",
    esc(formatCommitmentSummary(a) || "Standard 2D"),
  ]);
}

function formatClauseFields(s, { sandbox = false } = {}) {
  const boxes = [
    '<label><input type="checkbox" name="format_standard" checked> ' + STANDARD_THEATRICAL_FORMAT + "</label>",
  ];
  for (const fmt of THIRD_PARTY_FORMATS) {
    const avail = formatAvailability(s, fmt);
    if (!avail.available && !sandbox) {
      boxes.push(
        '<label style="opacity:.7"><input type="checkbox" disabled> ' +
          fmt +
          " · theaters from " +
          FORMAT_CATALOG[fmt].fromYear +
          "</label>",
      );
      continue;
    }
    boxes.push(
      '<label><input type="checkbox" name="' +
        FORMAT_FIELD_NAMES[fmt] +
        '"> ' +
        fmt +
        (avail.available ? "" : " · opens in " + FORMAT_CATALOG[fmt].fromYear) +
        "</label>",
    );
  }
  for (const fmt of NOVUX_FORMATS) {
    const avail = formatAvailability(s, fmt);
    if (!avail.available && !sandbox) {
      boxes.push(
        '<label style="opacity:.7"><input type="checkbox" disabled> ' +
          fmt +
          " · unlock in Research &amp; Development</label>",
      );
      continue;
    }
    boxes.push(
      '<label><input type="checkbox" name="' +
        FORMAT_FIELD_NAMES[fmt] +
        '"> ' +
        fmt +
        (avail.available ? "" : " · not unlocked yet") +
        "</label>",
    );
  }
  const screens = PREMIUM_FORMATS.map((fmt) => {
    const spec = FORMAT_CATALOG[fmt];
    return (
      '<label>' +
      fmt +
      ' guaranteed screens <input type="number" name="' +
      spec.screenKey +
      '" value="0" min="0" max="5000"></label>'
    );
  }).join("");
  return (
    '<div class="format-clauses"><p><strong>Premium format clauses</strong></p>' +
    "<p>Include IMAX, Dolby Cinema, 3D, 4DX, and any unlocked Novux formats on this deal. Standard 2D can stay wide while a premium format has an exclusive opening window.</p>" +
    boxes.join(" ") +
    "<div>" +
    screens +
    "</div>" +
    '<label>Premium format studio share % <input type="number" name="premiumStudioShare" value="" min="0" max="100" placeholder="Same as studio share"></label>' +
    '<label>Format exclusivity <select name="formatExclusivity">' +
    FORMAT_EXCLUSIVITY_MODES.map((m) => '<option value="' + m + '">' + m + "</option>").join("") +
    "</select></label>" +
    '<label>Exclusive format window (weeks) <input type="number" name="formatExclusivityWeeks" value="2" min="0" max="12"></label>' +
    (sandbox
      ? "<p><small>Sandbox can write Novux format clauses before R&amp;D is finished. Films still need the matching unlock, or a theater format such as IMAX, before those screens can play.</small></p>"
      : "<p><small>IMAX, Dolby Cinema, 3D, and 4DX can be booked without Novux R&amp;D. Unlock NovuxVision, Novux VR, or Novux Immersion to add those proprietary formats.</small></p>") +
    "</div>"
  );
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

export function distributionPanel(s, h) {
  initDistribution(s);
  const { panel, stats, table, form, field, select, btn, esc, money } = h;
  const summary = distributionSummary(s);
  const offers = negotiateOffers(s);
  const films = filmChoices(s);
  const entities = entityChoices(s);
  const exhibitors = availableExhibitors(s).map((c) => [c.id, c.name]);
  const distributors = availableDistributors(s).map((d) => [d.id, d.name]);

  const overview = stats([
    ["Active agreements", summary.activeAgreements],
    ["Open bookings", summary.bookings],
    ["Festival rights", summary.festivalRights],
    ["Credit drawn", money(summary.facilitiesDrawn)],
  ]);

  const deals = listAgreements(s).length
    ? table(
        "Agreement|Partner|Type|Status|Studio share|Films|Expires|Grant|Formats",
        agreementRows(s, h),
      )
    : "<p>No theatrical distribution agreements yet. Self-distribution remains available for every finished film.</p>";

  const bookings = (s.distribution.bookings || []).length
    ? table(
        "Film|Partner|Release|Screens|Formats|Status",
        s.distribution.bookings.map((b) => {
          const film = (s.films || []).find((f) => f.id === b.filmId);
          const a = listAgreements(s).find((x) => x.id === b.agreementId);
          const formats = (b.formats || film?.releaseFormats || []).filter(Boolean);
          return [
            esc(film?.title || "Film " + b.filmId),
            esc(a?.counterparty?.name || (b.legacy ? "Existing arrangement" : "Self-distribution")),
            date(s, b.releaseWeek),
            b.screens,
            esc((formats.length ? formats.join(" + ") : "Standard 2D") + (b.formatSummary ? " · " + b.formatSummary : "")),
            esc(b.status),
          ];
        }),
      )
    : "<p>No theatrical bookings recorded yet.</p>";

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

  const negotiate = form(
    "distNegotiate",
    select("Deal type", "kind", [
      ["exhibition", "Cinema chain"],
      ["third-party", "Outside distributor"],
      ["co-distribution", "Co-distribution"],
      ["self", "Self-distribution"],
    ]) +
      select("Cinema chain", "exhibitor", exhibitors) +
      select("Distributor", "distributor", distributors) +
      select("Co-distribution partner", "partner", distributors) +
      select("Studio label", "entityId", entities) +
      field("Studio ticket share %", "studioShare", 45, 0, 100) +
      field("Exhibitor share %", "exhibitorShare", 55, 0, 100) +
      field("Distribution fee %", "distributionFee", 0, 0, 50) +
      field("Guaranteed screens", "guaranteedScreens", 3000, 1, 20000) +
      field("Guaranteed theaters", "guaranteedTheaters", 2500, 1, 10000) +
      field("Minimum run (weeks)", "minRunWeeks", 4, 1, 32) +
      field("Booking notice (weeks)", "bookingNoticeWeeks", 6, 0, 26) +
      select("Exclusivity", "exclusivity", EXCLUSIVITY_MODES) +
      select("Marketing paid by", "marketing", MARKETING_RESPONSIBILITIES) +
      field("Advance ($K)", "advance", 0, 0, 1000000) +
      field("Guaranteed films", "guaranteedFilms", 1, 1, 12) +
      field("Option films", "optionFilms", 0, 0, 12) +
      field("Optional films", "optionalFilms", 0, 0, 12) +
      field("Box office threshold to open options ($K)", "performanceThreshold", 0, 0, 10000000) +
      '<label><input type="checkbox" name="domestic" checked> Domestic rights</label>' +
      '<label><input type="checkbox" name="international" checked> International rights</label>' +
      formatClauseFields(s) +
      (films.length ? select("Attach film", "filmId", [["", "None"], ...films]) : ""),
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

  const offerTable = table(
    "Offer|Partner|Studio share|Screens|Notice",
    offers.slice(0, 10).map((o) => [
      esc(o.title),
      esc(o.counterpartyId),
      o.studioShare + "%",
      o.guaranteedScreens,
      o.bookingNoticeWeeks + " wk",
    ]),
  );

  const sandbox =
    s.mode === "Sandbox" ? sandboxDistributionBuilder(s, h) : "";

  return (
    panel(
      "Theatrical distribution",
      "<p>Book cinema chains, outside distributors, or release films yourself. Signed terms set the studio’s ticket share, screen count, minimum run, how far ahead a date must be booked, and any IMAX, Dolby Cinema, 3D, 4DX, or Novux format commitments.</p>" +
        overview,
    ) +
    panel("Current agreements", deals + attach) +
    panel("Release bookings", bookings) +
    panel("Negotiate a new agreement", negotiate) +
    panel("Available partners this year", offerTable) +
    panel("Distribution credit", facilities) +
    sandbox
  );
}

export function sandboxDistributionBuilder(s, h) {
  const { panel, field, select, form } = h;
  if (s.mode !== "Sandbox") return "";
  const exhibitors = availableExhibitors(s).map((c) => [c.id, c.name]);
  const distributors = availableDistributors(s).map((d) => [d.id, d.name]);
  const entities = entityChoices(s);
  return panel(
    "Custom distribution agreement",
    "<p>Build any theatrical or exhibition deal from its actual terms. Nothing is added to a save unless you create it here.</p>" +
      form(
        "distSandboxCreate",
        field("Agreement name", "title", "Custom distribution agreement") +
          select("Deal type", "kind", AGREEMENT_KINDS) +
          select("Cinema chain", "exhibitor", exhibitors) +
          select("Distributor", "distributor", distributors) +
          select("Co-distribution partner", "partner", distributors) +
          select("Studio label", "entityId", entities) +
          field("Signed year", "signedYear", s.year, 1900, 2200) +
          field("Signed month", "signedMonth", 7, 1, 12) +
          field("Signed day", "signedDay", 22, 1, 31) +
          field("Ends year", "endYear", s.year + 4, 1900, 2200) +
          field("Studio ticket share %", "studioShare", 45, 0, 100) +
          field("Exhibitor share %", "exhibitorShare", 55, 0, 100) +
          field("Distribution fee %", "distributionFee", 0, 0, 50) +
          field("Guaranteed screens", "guaranteedScreens", 3000, 1, 20000) +
          field("Guaranteed theaters", "guaranteedTheaters", 2500, 1, 10000) +
          field("Minimum run (weeks)", "minRunWeeks", 5, 1, 32) +
          field("Booking notice (weeks)", "bookingNoticeWeeks", 12, 0, 26) +
          select("Exclusivity", "exclusivity", EXCLUSIVITY_MODES, "first-release") +
          select("Marketing paid by", "marketing", MARKETING_RESPONSIBILITIES, "studio") +
          field("Advance ($K)", "advance", 0, 0, 1000000) +
          field("Grant ($K)", "grant", 0, 0, 1000000) +
          field("Revolving credit ($K)", "revolver", 0, 0, 10000000) +
          field("Credit term (years)", "revolverYears", 5, 1, 15) +
          field("Guaranteed films", "guaranteedFilms", 1, 1, 12) +
          field("Option films", "optionFilms", 4, 0, 12) +
          field("Optional films", "optionalFilms", 0, 0, 12) +
          field("Worldwide threshold to open options ($K)", "performanceThreshold", 50000, 0, 10000000) +
          '<label><input type="checkbox" name="domestic" checked> Domestic rights</label>' +
          '<label><input type="checkbox" name="international" checked> International rights</label>' +
          formatClauseFields(s, { sandbox: true }) +
          '<input type="hidden" name="custom" value="1">' +
          '<input type="hidden" name="sign" value="1">',
        "Create custom agreement",
      ),
  );
}
