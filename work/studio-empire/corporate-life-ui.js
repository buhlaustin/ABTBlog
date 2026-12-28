// Corporate Life UI: 4 sub-views under Company -> Corporate Life (Culture, Events, Benefits, History)
import { date } from "./world.js";
import {
  CULTURE_TRAITS,
  CORPORATE_EVENTS,
  EVENT_SCALES,
  EVENT_SCALE_ORDER,
  BENEFIT_POLICIES,
  COMMUNICATION_MODES,
  MAX_EVENTS_PER_26_WEEKS,
  initCorporateLife,
  computeCorporateLifeSummary,
  quoteCorporateEvent,
  computeRestructuringCommMitigation,
  cultureSimulationEffects,
} from "./corporate-life.js";

const CULTURE_TRAIT_LABEL = Object.fromEntries(CULTURE_TRAITS.map((t) => [t.id, t.label]));

function formatCultureDeltas(deltas, esc) {
  const parts = Object.entries(deltas || {}).map(([id, amount]) => {
    const n = Number(amount) || 0;
    return esc(CULTURE_TRAIT_LABEL[id] || id) + " " + (n > 0 ? "+" : "") + n;
  });
  return parts.join(" · ") || "No trait change";
}

function cultureShiftList(shifts, s, esc) {
  if (!shifts.length) {
    return '<p class="panel-hint">Culture shifts appear here after events, communications, benefit changes, or studio policies move the four traits.</p>';
  }
  return (
    '<ol class="culture-shift-log">' +
    shifts
      .map(
        (item) =>
          "<li><strong>" +
          esc(item.title) +
          "</strong><span>" +
          date(s, item.week) +
          " · " +
          esc(String(item.source || "decision").replaceAll("_", " ")) +
          "</span><p>" +
          formatCultureDeltas(item.deltas, esc) +
          "</p></li>",
      )
      .join("") +
    "</ol>"
  );
}

export function corporateLifePanel(s, state, h) {
  const { panel, stats, table, form, field, select, btn, esc, money } = h;
  const cl = initCorporateLife(s);
  const summary = computeCorporateLifeSummary(s);
  const subTab = state.corpLifeTab || "culture";
  const cultureTab = state.corpLifeCultureTab || "profile";

  const tabBtn = (id, label) =>
    '<button type="button" class="' +
    (subTab === id ? "gold" : "") +
    '" data-action="corpLifeTab" data-id="' +
    id +
    '">' +
    label +
    "</button>";

  const cultureTabBtn = (id, label) =>
    '<button type="button" class="' +
    (cultureTab === id ? "gold" : "") +
    '" data-action="corpLifeCultureTab" data-id="' +
    id +
    '">' +
    label +
    "</button>";

  const subNav =
    '<div class="sub-tabs corporate-life-tabs" role="tablist">' +
    tabBtn("culture", "Culture") +
    tabBtn("events", "Events") +
    tabBtn("benefits", "Benefits") +
    tabBtn("history", "History (" + summary.historyCount + ")") +
    "</div>";

  if (!summary.enabled) {
    return (
      subNav +
      panel(
        "Corporate Life · Disabled in Sandbox",
        '<p class="panel-lead">Corporate Life is currently disabled in Sandbox Controls. Employee benefits upkeep ($0/wk), corporate events, and organic culture drift are paused without affecting staffing, payroll, production, or finances.</p>' +
          (s.mode === "Sandbox"
            ? '<div class="action-bar">' +
              btn("Re-enable Corporate Life", "configureSandboxCorporateLife", "1", "gold") +
              "</div>"
            : ""),
      )
    );
  }

  let bodyHtml = "";

  if (subTab === "culture") {
    const hc = summary.headcount;
    const cultureNav =
      '<div class="sub-tabs corporate-life-culture-tabs" role="tablist" aria-label="Culture views">' +
      cultureTabBtn("profile", "Profile") +
      cultureTabBtn("initiatives", "Initiatives") +
      cultureTabBtn("drivers", "Drivers") +
      cultureTabBtn("communications", "Communications") +
      cultureTabBtn("shifts", "Shifts") +
      "</div>";

    if (cultureTab === "initiatives") {
      const init = summary.initiatives;
      const cards = (init.initiatives || [])
        .map((row) => {
          const weeklyBits = Object.entries(row.weeklyCulture || {})
            .map(([id, amount]) => esc(CULTURE_TRAIT_LABEL[id] || id) + " " + (amount > 0 ? "+" : "") + amount + "/wk")
            .join(" · ");
          return (
            '<article class="culture-initiative-card' +
            (row.enabled ? " is-active" : "") +
            '">' +
            '<header><h4>' +
            esc(row.name) +
            '</h4><span class="corp-pill">' +
            (row.enabled ? "Active" : "Off") +
            "</span></header>" +
            '<p class="corp-card-copy">' +
            esc(row.description) +
            "</p>" +
            '<p class="corp-card-copy"><strong>Weekly effect:</strong> ' +
            weeklyBits +
            "</p>" +
            '<p class="corp-card-copy"><strong>Trade-off:</strong> ' +
            esc(row.tradeoff) +
            "</p>" +
            '<p class="corp-card-meta">' +
            money(row.weeklyCost) +
            "/wk · " +
            money(row.annualCost) +
            "/yr</p>" +
            '<form class="corp-card-form" data-action="setCultureInitiative" data-id="' +
            row.id +
            '">' +
            '<input type="hidden" name="initiativeId" value="' +
            row.id +
            '">' +
            '<input type="hidden" name="enabled" value="' +
            (row.enabled ? "0" : "1") +
            '">' +
            '<button class="gold" type="submit">' +
            (row.enabled ? "End initiative" : "Enable initiative") +
            "</button></form></article>"
          );
        })
        .join("");
      bodyHtml =
        cultureNav +
        panel(
          "Culture Initiatives · Studio Policies",
          stats([
            ["Active Initiatives", String(init.activeCount) + " / " + (init.initiatives || []).length],
            ["Weekly Policy Cost", money(init.weeklyCost) + "/wk"],
            ["Annualized Policy Cost", money(init.annualCost) + "/yr"],
          ]) +
            '<p class="panel-hint">Each policy has a weekly cost and a lasting trade-off. Turn one on when you want the studio identity to move every week, not only after events.</p>' +
            '<div class="culture-initiative-grid">' +
            cards +
            "</div>",
        );
    } else if (cultureTab === "drivers") {
      const driversHtml =
        '<div class="grid">' +
        "<div><h4>Positive Drivers</h4>" +
        (summary.positiveDrivers.length
          ? "<ul>" + summary.positiveDrivers.map((d) => "<li>" + esc(d) + "</li>").join("") + "</ul>"
          : '<p class="panel-hint">No strong positive drivers yet.</p>') +
        "</div><div><h4>Negative Drivers &amp; Risks</h4>" +
        (summary.negativeDrivers.length
          ? "<ul>" + summary.negativeDrivers.map((d) => "<li>" + esc(d) + "</li>").join("") + "</ul>"
          : '<p class="panel-hint">No active workforce risks flagged.</p>') +
        "</div></div>";
      const recsHtml =
        "<h4>HR &amp; Executive Recommendations</h4><ul>" +
        summary.recommendations.map((r) => "<li>" + esc(r) + "</li>").join("") +
        "</ul>";
      bodyHtml = cultureNav + panel("Drivers & HR Recommendations", driversHtml + recsHtml);
    } else if (cultureTab === "communications") {
      const commPreview = computeRestructuringCommMitigation(s, summary.pendingRestructuringComm);
      const commHtml =
        '<div class="grid">' +
        "<div><h4>Default Restructuring Communication Protocol</h4>" +
        '<p class="panel-hint">Applied automatically whenever you downsize staff or suspend/outsource departments (modifies morale impact once, scaled by HR &amp; executives).</p>' +
        form(
          "setDefaultRestructuringComm",
          select(
            "Communication Mode",
            "modeId",
            COMMUNICATION_MODES.map((m) => [m.id, m.label]),
            summary.pendingRestructuringComm,
          ),
          "Save Default Protocol",
        ) +
        '<p class="panel-hint">Current protocol: <strong>' +
        esc(commPreview.mode.label) +
        "</strong> (Morale penalty mitigation: -" +
        commPreview.mitigationPct +
        "% · Est. logistics cost: " +
        money(commPreview.cost) +
        ")</p></div>" +
        "<div><h4>Issue Studio Milestone Communication</h4>" +
        '<p class="panel-hint">Send an internal company announcement or host a briefing for studio milestones.</p>' +
        form(
          "issueCorporateCommunication",
          select(
            "Channel",
            "modeId",
            COMMUNICATION_MODES.filter((m) => m.id !== "none").map((m) => [m.id, m.label]),
            "town_hall",
          ) +
            field("Topic / Announcement", "topic", "Quarterly Slate & Studio Update"),
          "Issue Communication",
        ) +
        "</div></div>";
      bodyHtml = cultureNav + panel("Corporate Communications & Restructuring Protocol", commHtml);
    } else if (cultureTab === "shifts") {
      const trendRows = (summary.trendSnapshots || []).slice(0, 12).map((t) => [
        "Y" + t.year + " Q" + t.quarter,
        String(t.eligibleEmployees),
        t.morale + "/100",
        t.satisfaction + "/100",
        t.employerReputation + "/100",
        t.leadershipConfidence + "/100",
        t.turnoverPct + "%",
        money(t.weeklyBenefitsCost) + "/wk",
      ]);
      bodyHtml =
        cultureNav +
        panel("Recent Culture Shifts", cultureShiftList(summary.cultureShifts || [], s, esc)) +
        panel(
          "Historical Quarterly & Annual Culture Trend",
          trendRows.length
            ? table("Period|Direct Staff|Morale|Satisfaction|Employer Rep|Leadership|Turnover|Benefits", trendRows)
            : '<p class="panel-hint">Quarterly snapshots record automatically every 13 weeks as your studio operates.</p>',
        );
    } else {
      const overviewStats = stats([
        ["Employee Morale", summary.morale + " / 100"],
        ["Culture Identity", summary.profileLabel],
        ["Employer Reputation", summary.employerReputation + " / 100"],
        ["Retention Rate", summary.retentionPct + "% (" + summary.annualizedTurnoverPct + "% turnover)"],
        ["Workforce Satisfaction", summary.workforceSatisfaction + " / 100"],
        ["Leadership Confidence", summary.leadershipConfidence + " / 100"],
      ]);

      const soloNote =
        hc.eligibleEmployees === 0
          ? '<p class="panel-hint"><strong>Solo Founder Studio:</strong> You currently have 0 eligible direct employees (unpaid founder excluded; ' +
            hc.contractorsExcluded +
            " outsourced contractors excluded). Benefits upkeep is <strong>$0/wk</strong>. Hire direct department staff or executives in OpEx &amp; Restructuring to scale your studio&apos;s employee experience.</p>"
          : '<p class="panel-hint"><strong>Authoritative Workforce:</strong> ' +
            hc.eligibleEmployees +
            " eligible direct employees (" +
            hc.departmentStaff +
            " dept staff · " +
            hc.departmentHeads +
            " auto-VPs · " +
            hc.executives +
            " C-Suite executives) · Unpaid founder &amp; " +
            hc.contractorsExcluded +
            " outsourced contractors excluded from benefits billing.</p>";

      const cultureFx = summary.cultureEffects || cultureSimulationEffects(s);
      const archetype = summary.archetype;
      const traitCards = CULTURE_TRAITS.map((t) => {
        const val = Math.round(summary.culture[t.id] || 50);
        const live = cultureFx.traits?.[t.id] || {};
        return (
          '<article class="culture-trait-card">' +
          "<h4>" +
          esc(t.label) +
          " · " +
          val +
          " / 100</h4>" +
          '<p class="corp-card-copy">' +
          esc(t.description) +
          "</p>" +
          '<p class="corp-card-copy"><strong>Current Active Effect:</strong> ' +
          esc(live.effectLabel || "No active modifier") +
          "</p>" +
          '<p class="corp-card-copy"><strong>How to Shape It:</strong> ' +
          esc(live.shapeHint || "Host events, issue communications, and keep benefits current.") +
          "</p>" +
          "</article>"
        );
      }).join("");

      const archetypeHtml = archetype
        ? '<article class="culture-archetype-card">' +
          "<h4>" +
          esc(archetype.name) +
          "</h4>" +
          '<p class="corp-card-copy">' +
          esc(archetype.summary) +
          "</p>" +
          '<div class="grid"><div><h4>Signature Strengths</h4><ul>' +
          (archetype.strengths || []).map((x) => "<li>" + esc(x) + "</li>").join("") +
          "</ul></div><div><h4>Trade-offs</h4><ul>" +
          (archetype.tradeoffs || []).map((x) => "<li>" + esc(x) + "</li>").join("") +
          "</ul></div></div>" +
          '<p class="corp-card-copy"><strong>Active studio-wide identity effect:</strong> ' +
          esc(archetype.identityEffectLabel || "No extra identity modifier") +
          "</p></article>"
        : "";

      bodyHtml =
        cultureNav +
        panel("Workforce Culture & Morale Overview", overviewStats + soloNote) +
        panel("Studio Culture Archetype · " + esc(summary.profileLabel), archetypeHtml) +
        panel(
          "Company Culture Profile · " + esc(summary.profileLabel),
          '<p class="panel-hint">Each trait changes live studio outcomes. Scores move through events, internal communications, benefits, initiatives, and day-to-day studio decisions.</p>' +
            '<div class="culture-trait-grid">' +
            traitCards +
            "</div>",
        );
    }
  } else if (subTab === "events") {
    const selectedScale = EVENT_SCALES[state.corpLifeScale] ? state.corpLifeScale : "standard";
    const dr = summary.diminishingReturns;
    const mods = summary.modifiers;

    const eventHeader =
      stats([
        ["Events (Last 26 Wks)", dr.recent26Count + " / " + MAX_EVENTS_PER_26_WEEKS],
        ["Diminishing Returns", Math.round(dr.multiplier * 100) + "% effectiveness"],
        ["HR Planning Discount", "-" + Math.round(mods.hrDiscount * 100) + "%"],
        ["Screening Theater", mods.hasScreeningTheater ? "Owned/Leased (-65% screening venue)" : "None"],
        ["Campus Venue Discount", "-" + Math.round(mods.campusVenueDiscount * 100) + "%"],
        ["Total Event Spend", money(cl.totalEventSpend || 0)],
      ]) +
      '<div class="action-bar">' +
      "<span><strong>Preview Scale:</strong></span> " +
      EVENT_SCALE_ORDER.map((scId) => {
        const sc = EVENT_SCALES[scId];
        return (
          '<button type="button" class="' +
          (selectedScale === scId ? "gold" : "") +
          '" data-action="corpLifeScale" data-id="' +
          scId +
          '">' +
          esc(sc.label) +
          "</button>"
        );
      }).join(" ") +
      "</div>" +
      '<p class="panel-hint">Event costs are charged once to Operating Expenses (Corporate Events). <strong>Private Film Screening</strong> is an internal employee morale event and does not change film quality, critic or audience scores, or box-office forecasts.</p>';

    const eventCards = CORPORATE_EVENTS.map((ev) => {
      const q = quoteCorporateEvent(s, { eventId: ev.id, scale: selectedScale });
      const filmSelect =
        q.eligible && q.eligibleFilms.length > 0
          ? '<label>Featured film<select name="filmId">' +
            q.eligibleFilms.map((f) => '<option value="' + f.id + '">' + esc(f.title) + "</option>").join("") +
            "</select></label>"
          : "";
      const scaleSelect =
        '<label>Scale<select name="scale">' +
        EVENT_SCALE_ORDER.map(
          (scId) =>
            '<option value="' +
            scId +
            '"' +
            (scId === selectedScale ? " selected" : "") +
            ">" +
            esc(EVENT_SCALES[scId].label) +
            "</option>",
        ).join("") +
        "</select></label>";
      const cultureBits = Object.entries(q.projected.cultureDelta || {})
        .map(([id, amount]) => esc(CULTURE_TRAIT_LABEL[id] || id) + " +" + amount)
        .join(" · ");
      const discountNotes = [
        q.venueLabel,
        q.hrDiscountPct > 0 ? "HR planning -" + q.hrDiscountPct + "%" : null,
      ]
        .filter(Boolean)
        .join(" · ");
      const actionHtml = q.eligible
        ? '<form class="corp-card-form" data-action="hostCorporateEvent" data-id="' +
          ev.id +
          '">' +
          '<input type="hidden" name="eventId" value="' +
          ev.id +
          '">' +
          scaleSelect +
          filmSelect +
          '<button class="gold" type="submit">Host (' +
          money(q.totalCost) +
          ")</button></form>"
        : '<p class="corp-card-status">' + esc(q.ineligibleReason || "Unavailable") + "</p>";

      return (
        '<article class="corp-event-card' +
        (q.eligible ? "" : " is-locked") +
        '">' +
        "<header><h4>" +
        esc(ev.name) +
        '</h4><span class="corp-pill">' +
        esc(ev.category) +
        "</span></header>" +
        '<p class="corp-card-copy">' +
        esc(ev.description) +
        "</p>" +
        '<dl class="corp-event-facts">' +
        "<div><dt>Attendees</dt><dd>" +
        q.attendees +
        "</dd></div>" +
        "<div><dt>Venue &amp; cost</dt><dd>" +
        money(q.totalCost) +
        "<span>" +
        esc(discountNotes) +
        "</span></dd></div>" +
        "<div><dt>Projected impact</dt><dd>Morale +" +
        q.projected.moraleGain +
        " · Satisfaction +" +
        q.projected.satisfactionGain +
        " · Reputation +" +
        q.projected.reputationGain +
        (cultureBits ? "<span>" + cultureBits + "</span>" : "") +
        "</dd></div>" +
        "</dl>" +
        actionHtml +
        "</article>"
      );
    }).join("");

    bodyHtml = panel(
      "Corporate Events · " + EVENT_SCALES[selectedScale].label + " Scale",
      eventHeader + '<div class="corp-event-grid">' + eventCards + "</div>",
    );
  } else if (subTab === "benefits") {
    const ben = summary.benefits;
    const hc = ben.headcount;
    const benStats = stats([
      ["Eligible Direct Staff", String(hc.eligibleEmployees)],
      ["Excluded (Founder + Contractors)", hc.founderExcluded + " founder · " + hc.contractorsExcluded + " contractors"],
      ["Active Benefit Policies", ben.activeCount + " / " + BENEFIT_POLICIES.length],
      ["Weekly Benefits OpEx", money(ben.weeklyCost) + "/wk"],
      ["Annualized Benefits OpEx", money(ben.annualCost) + "/yr"],
      ["Employee Option Pool", ben.currentOptionPoolPct + "%"],
    ]);

    const zeroStaffBanner =
      hc.eligibleEmployees === 0
        ? '<p class="panel-hint"><strong>$0 Benefits Guarantee:</strong> With 0 eligible direct employees, your weekly benefits cost is strictly <strong>$0/wk</strong> regardless of configured policy tiers. Outsourced contractors and the unpaid founder are never billed.</p>'
        : '<p class="panel-hint">Weekly benefits flow once through Operating Expenses (Employee Benefits) and reconcile directly in Cash, OpEx, and Annual Reports. Equity Incentives sync with the Employee Option Pool in your Cap Table.</p>';

    const policyCards = ben.policies
      .map((pol) => {
        const spec = BENEFIT_POLICIES.find((p) => p.id === pol.id);
        const effectBits = [
          "+" + pol.moraleTarget + " morale target",
          "+" + pol.retentionBonus + "% retention",
          "+" + pol.reputationBonus + " reputation",
        ];
        if (pol.satisfactionBonus) effectBits.push("+" + pol.satisfactionBonus + " satisfaction");
        return (
          '<article class="benefit-policy-card">' +
          "<header><h4>" +
          esc(pol.name) +
          '</h4><span class="corp-pill">' +
          esc(pol.tierLabel) +
          "</span></header>" +
          '<p class="corp-card-copy">' +
          esc(pol.description) +
          "</p>" +
          '<p class="corp-card-meta">' +
          money(pol.weeklyCost) +
          "/wk · " +
          money(pol.annualCost) +
          "/yr</p>" +
          '<p class="corp-card-copy">' +
          esc(effectBits.join(" · ")) +
          "</p>" +
          '<form class="corp-card-form" data-action="setBenefitPolicy" data-id="' +
          pol.id +
          '">' +
          '<input type="hidden" name="policyId" value="' +
          pol.id +
          '">' +
          '<label>Tier<select name="tierId">' +
          spec.tiers
            .map(
              (t) =>
                '<option value="' +
                t.id +
                '"' +
                (t.id === pol.tierId ? " selected" : "") +
                ">" +
                esc(t.label) +
                "</option>",
            )
            .join("") +
          "</select></label>" +
          '<button class="gold" type="submit">Apply</button></form></article>'
        );
      })
      .join("");

    bodyHtml = panel(
      "Company-Wide Employee Benefits",
      benStats + zeroStaffBanner + '<div class="benefit-policy-grid">' + policyCards + "</div>",
    );
  } else {
    const pageSize = 15;
    const total = cl.history.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const curPage = Math.max(1, Math.min(totalPages, Number(state.corpLifeHistPage) || 1));
    const start = (curPage - 1) * pageSize;
    const slice = cl.history.slice(start, start + pageSize);

    const rows = slice.map((item) => [
      date(s, item.week),
      esc(item.kind.replaceAll("_", " ")),
      "<strong>" + esc(item.title) + "</strong>",
      esc(item.detail),
      item.cost ? money(item.cost) : "$0",
      item.moraleDelta ? (item.moraleDelta > 0 ? "+" : "") + item.moraleDelta : "—",
    ]);

    const pager =
      total > pageSize
        ? '<div class="action-bar">' +
          (curPage > 1
            ? '<button type="button" data-action="corpLifeHistPage" data-id="' + (curPage - 1) + '">← Previous</button>'
            : "") +
          " <span>Page " +
          curPage +
          " of " +
          totalPages +
          " (" +
          total +
          " entries)</span> " +
          (curPage < totalPages
            ? '<button type="button" data-action="corpLifeHistPage" data-id="' + (curPage + 1) + '">Next →</button>'
            : "") +
          "</div>"
        : "";

    bodyHtml = panel(
      "Corporate Life History & Audit Log",
      (rows.length
        ? table("Date|Category|Event / Update|Details|Cost|Morale", rows) + pager
        : '<p class="panel-hint">No Corporate Life events, benefit changes, or communications logged yet. Host an event, configure benefits, or issue an internal communication to build your studio&apos;s employee history.</p>'),
    );
  }

  return subNav + bodyHtml;
}
