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

export function corporateLifePanel(s, state, h) {
  const { panel, stats, table, form, field, select, btn, esc, money } = h;
  const cl = initCorporateLife(s);
  const summary = computeCorporateLifeSummary(s);
  const subTab = state.corpLifeTab || "culture";

  const tabBtn = (id, label) =>
    '<button type="button" class="' +
    (subTab === id ? "gold" : "") +
    '" data-action="corpLifeTab" data-id="' +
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

  // 1. CULTURE SUB-VIEW
  if (subTab === "culture") {
    const hc = summary.headcount;
    const overviewStats = stats([
      ["Employee Morale", summary.morale + " / 100"],
      ["Culture Profile", summary.profileLabel],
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
        "<p>" +
        esc(t.description) +
        "</p>" +
        "<p><strong>Current Active Effect:</strong> " +
        esc(live.effectLabel || "No active modifier") +
        "</p>" +
        "<p><strong>How to Shape It:</strong> " +
        esc(live.shapeHint || "Host events, issue communications, and keep benefits current.") +
        "</p>" +
        "</article>"
      );
    }).join("");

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
      panel("Workforce Culture & Morale Overview", overviewStats + soloNote) +
      panel(
        "Company Culture Profile · " + esc(summary.profileLabel),
        '<p class="panel-hint">Each trait changes live studio outcomes. Scores move through events, internal communications, benefits, and day-to-day studio decisions.</p>' +
        '<div class="culture-trait-grid">' +
        traitCards +
        "</div>",
      ) +
      panel("Drivers & HR Recommendations", driversHtml + recsHtml) +
      panel("Corporate Communications & Restructuring Protocol", commHtml) +
      panel(
        "Historical Quarterly & Annual Culture Trend",
        trendRows.length
          ? table("Period|Direct Staff|Morale|Satisfaction|Employer Rep|Leadership|Turnover|Benefits", trendRows)
          : '<p class="panel-hint">Quarterly snapshots record automatically every 13 weeks as your studio operates.</p>',
      );
  }

  // 2. EVENTS SUB-VIEW
  else if (subTab === "events") {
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
      '<p class="panel-hint">Event costs are charged once to Operating Expenses (Corporate Events). <strong>Private Film Screening</strong> is strictly an internal employee morale event — it never alters film quality, critic/audience scores, or box-office forecasts.</p>';

    const eventRows = CORPORATE_EVENTS.map((ev) => {
      const q = quoteCorporateEvent(s, { eventId: ev.id, scale: selectedScale });
      const filmSelect =
        q.eligible && q.eligibleFilms.length > 0
          ? '<select name="filmId">' +
            q.eligibleFilms.map((f) => '<option value="' + f.id + '">' + esc(f.title) + "</option>").join("") +
            "</select>"
          : "";
      const actionCell = q.eligible
        ? '<form class="compact-form" data-action="hostCorporateEvent" data-id="' +
          ev.id +
          '">' +
          '<input type="hidden" name="eventId" value="' +
          ev.id +
          '">' +
          '<input type="hidden" name="scale" value="' +
          selectedScale +
          '">' +
          filmSelect +
          '<button class="gold">Host (' +
          money(q.totalCost) +
          ")</button></form>"
        : '<small class="muted">' + esc(q.ineligibleReason || "Unavailable") + "</small>";

      const discountNotes = [
        q.venueDiscountReason ? q.venueDiscountReason : null,
        q.hrDiscountPct > 0 ? "HR -" + q.hrDiscountPct + "%" : null,
      ]
        .filter(Boolean)
        .join(" · ");

      return [
        "<strong>" + esc(ev.name) + "</strong><br><small>" + esc(ev.category) + " · " + esc(ev.description) + "</small>",
        String(q.attendees),
        money(q.totalCost) + (discountNotes ? "<br><small>" + esc(discountNotes) + "</small>" : ""),
        "Morale +" +
          q.projected.moraleGain +
          " · Sat +" +
          q.projected.satisfactionGain +
          " · Rep +" +
          q.projected.reputationGain,
        actionCell,
      ];
    });

    bodyHtml = panel(
      "Corporate Events · " + EVENT_SCALES[selectedScale].label + " Scale",
      eventHeader +
        table("Event|Attendees|Projected Cost|Projected Impact|Action", eventRows),
    );
  }

  // 3. BENEFITS SUB-VIEW
  else if (subTab === "benefits") {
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

    const policyRows = ben.policies.map((pol) => {
      const spec = BENEFIT_POLICIES.find((p) => p.id === pol.id);
      const formHtml =
        '<form class="compact-form" data-action="setBenefitPolicy" data-id="' +
        pol.id +
        '">' +
        '<input type="hidden" name="policyId" value="' +
        pol.id +
        '">' +
        '<select name="tierId">' +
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
        "</select>" +
        '<button class="gold">Apply</button></form>';
      return [
        "<strong>" + esc(pol.name) + "</strong><br><small>" + esc(pol.description) + "</small>",
        esc(pol.tierLabel),
        money(pol.weeklyCost) + "/wk<br><small>" + money(pol.annualCost) + "/yr</small>",
        "+" + pol.moraleTarget + " morale target · +" + pol.retentionBonus + "% retention · +" + pol.reputationBonus + " rep",
        formHtml,
      ];
    });

    bodyHtml = panel(
      "Company-Wide Employee Benefits",
      benStats +
        zeroStaffBanner +
        table("Benefit Policy|Current Tier|Total Cost|Workforce Effect|Update Policy", policyRows),
    );
  }

  // 4. HISTORY SUB-VIEW
  else {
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
