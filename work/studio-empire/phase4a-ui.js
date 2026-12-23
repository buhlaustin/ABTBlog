import { facilityCountLabel } from "./production.js";
import {
  CREATIVE_ROLES,
  initCareer,
  filmFounderRoles,
  computeCareerStats,
  founderFilmography,
  careerLeaderboard,
} from "./career.js";
import { compensationSummary, COMP_BUCKETS } from "./president-comp.js";
import { date } from "./world.js";
import { initIndustryEvents, evaluateMitigation, eventModifiers } from "./events.js";
import {
  REAL_ESTATE_CATALOG,
  REAL_ESTATE_TYPES,
  MAX_ASSET_TIER,
  initRealEstate,
  assetBookValue,
  realEstateBookValue,
  realEstateWeeklyUpkeep,
  realEstateBonuses,
  computeExcessCapacity,
} from "./realestate.js";
import {
  NOVUX_TECHS,
  PREMIUM_FORMATS,
  RERELEASE_EDITIONS,
  initNovux,
  isTechUnlocked,
  canLicenseTechToRivals,
  quoteReRelease,
} from "./novux.js";
import {
  initFacilities,
  virtualStageInfo,
  VIRTUAL_STAGES,
  facilityUpgradeCost,
  facilityWeeklyUpkeep,
  filmingCapacity,
  activeFilming,
  postCapacity,
  activePost,
  eraConditions,
} from "./production.js";


const BUCKET_LABEL = Object.fromEntries([...COMP_BUCKETS, ["dividend", "Shareholder dividends"]]);

export function compensationTrackerPanel(s, h) {
  const cs = compensationSummary(s);
  const { esc, money, table } = h;
  const rows = COMP_BUCKETS.map(([b, label]) => [
    esc(label),
    money(cs.annual[b]),
    money(cs.lifetime[b]),
  ]);
  rows.push([
    "<strong>Total compensation</strong>",
    "<strong>" + money(cs.annual.totalCompensation) + "</strong>",
    "<strong>" + money(cs.lifetime.totalCompensation) + "</strong>",
  ]);
  const yearRows = cs.byYear.map((y) => [
    "FY " + y.year + (y.year === cs.currentYear ? " (current)" : ""),
    money(y.execSalary),
    money(y.execBonus),
    money(y.writing + y.directing + y.acting + y.producing + y.showrunning),
    money(y.backend),
    "<strong>" + money(y.totalCompensation) + "</strong>",
    money(y.dividend),
    money(y.totalCashReceived),
  ]);
  const credits = cs.credits.length
    ? cs.credits
        .map(
          (p) =>
            '<details class="comp-credit"><summary><strong>' +
            esc(p.title) +
            "</strong> · " +
            esc(p.kind) +
            " · " +
            p.year +
            " · Total payout " +
            money(p.total) +
            "</summary>" +
            table("Role / Source|Type|Amount", [
              ...p.items.map((it) => [esc(it.source), it.bucket === "backend" ? "Backend participation" : esc(it.role || "Creative") + " fee", money(it.amount)]),
              ["<strong>Upfront creative pay</strong>", "", "<strong>" + money(p.upfront) + "</strong>"],
              ["<strong>Backend participation</strong>", "", "<strong>" + money(p.backend) + "</strong>"],
              ["<strong>Total project payout</strong>", esc(p.roles.join(", ")), "<strong>" + money(p.total) + "</strong>"],
            ]) +
            "</details>",
        )
        .join("")
    : "<p>No credited projects have paid you yet. Set your creative fees under Company → Executives.</p>";
  const history = cs.rows.length
    ? table(
        "Date|Category|Role / Source|Amount",
        cs.rows.slice(0, 200).map((r) => [date(s, r.week), esc(BUCKET_LABEL[r.bucket] || r.bucket), esc(r.source || r.role || "—"), money(r.amount)]),
      )
    : "<p>No compensation recorded yet.</p>";
  return h.panel(
    "Compensation &amp; Wealth Tracker",
    h.stats([
      ["Executive Salary (Lifetime)", money(cs.lifetime.execSalary)],
      ["Executive Bonuses (Lifetime)", money(cs.lifetime.execBonus)],
      ["Creative Compensation (Lifetime)", money(cs.lifetime.writing + cs.lifetime.directing + cs.lifetime.acting + cs.lifetime.producing + cs.lifetime.showrunning)],
      ["Creative Backend (Lifetime)", money(cs.lifetime.backend)],
      ["Total Compensation (Lifetime)", money(cs.lifetime.totalCompensation)],
    ]) +
      "<h4>Earned Compensation</h4>" +
      table("Category|FY " + cs.currentYear + " (Annual)|Lifetime", rows) +
      "<h4>Year by Year</h4>" +
      table("Year|Exec Salary|Exec Bonuses|Creative Fees|Backend|Total Compensation|Dividends|Total Cash Received", yearRows) +
      "<h4>Ownership &amp; Personal Wealth</h4>" +
      '<p class="panel-hint">Dividends are cash you received as a shareholder, not pay for work. Equity value is unrealized paper value and is not cash.</p>' +
      h.stats([
        ["Shareholder Dividends (Lifetime)", money(cs.lifetime.dividend)],
        ["Total Cash Received (Lifetime)", money(cs.lifetime.totalCashReceived)],
        ["Company Valuation (Market)", money(cs.valuation)],
        ["Equity Value · " + cs.founderPct + "% stake (Unrealized)", money(cs.equityValue)],
      ]) +
      "<h4>Credited Films &amp; Series</h4>" +
      credits +
      '<details class="comp-history"><summary>Itemized compensation history</summary>' +
      history +
      "</details>",
  );
}

export function personalCareerPanel(s, uiState, h) {
  const c = initCareer(s);
  const stats = computeCareerStats(s);
  const roleFilter = uiState.careerRole || "All";
  const lbRole = uiState.careerLbRole || "All";
  const lbSort = uiState.careerLbSort || "totalGross";
  const filmog = founderFilmography(s, roleFilter);
  const lb = careerLeaderboard(s, lbRole, lbSort);

  const honorsHtml =
    (stats.hallOfFame
      ? '<p><strong>★ Cinema Hall of Fame Inductee</strong> (Inducted ' +
        stats.hallOfFame.year +
        ") — " +
        h.esc(stats.hallOfFame.citation) +
        "</p>"
      : "") +
    (stats.lifetimeAchievement
      ? '<p><strong>🏆 Academy Lifetime Achievement Award</strong> (' +
        stats.lifetimeAchievement.year +
        ") — " +
        h.esc(stats.lifetimeAchievement.citation) +
        "</p>"
      : "") +
    (!stats.hallOfFame && !stats.lifetimeAchievement
      ? "<p>Build 8+ released credits with strong box office or awards to earn Lifetime Achievement &amp; Hall of Fame honors.</p>"
      : "");

  const roleRows = CREATIVE_ROLES.map((role) => {
    const r = stats.byRole[role];
    return [
      h.esc(role),
      r.credits,
      h.money(r.totalGross),
      h.money(r.avgGross),
      r.credits ? r.avgQuality + "/100" : "—",
      h.money(r.earnings),
      r.wins + " / " + r.nominations,
    ];
  });

  return (
    h.panel(
      "Personal Career & Legacy · " + h.esc(stats.name) + " (President)",
      h.stats([
        ["Executive Title", "President"],
        ["Personal Industry Reputation", stats.reputation + "/100"],
        ["Personal Wealth", h.money(stats.personalWealth)],
        ["Released Credits", stats.totalCredits],
        ["Cumulative Career WW Gross", h.money(stats.totalGross)],
        ["Career Award Wins / Nods", stats.totalWins + " / " + stats.totalNominations],
        ["Active Creative Disciplines", stats.distinctRoles.length + " / 7"],
      ]) + honorsHtml,
    ) +
    compensationTrackerPanel(s, h) +
    h.panel(
      "Independent Per-Role Career Statistics (7 Roles)",
      h.table(
        "Role|Credits|Cumulative WW Gross|Avg Gross|Avg Quality|Personal Earnings|Wins / Nods",
        roleRows,
      ),
    ) +
    h.panel(
      "Personal Filmography",
      h.select("Filter by role", "careerRole", ["All", ...CREATIVE_ROLES], roleFilter) +
        h.table(
          "Title|Type|Year|Roles|WW Gross|Quality|Awards|Personal Earnings",
          filmog.length
            ? filmog.map((x) => [
                h.esc(x.title),
                x.kind,
                x.year,
                h.esc(x.roles.join(", ")),
                h.money(x.totalGross),
                x.quality + "/100",
                x.wins + "W / " + x.nominations + "N",
                h.money(x.earnings),
              ])
            : [["No released credits in this role yet", "—", "—", "—", "—", "—", "—", "—"]],
        ),
    ) +
    h.panel(
      "Career Milestones (" + c.milestones.length + " unlocked)",
      c.milestones.length
        ? h.table(
            "Unlocked|Milestone|Details",
            [...c.milestones]
              .reverse()
              .map((m) => [date(s, m.week), h.esc(m.label), h.esc(m.detail)]),
          )
        : "<p>Release films with personal creative credits to unlock career milestones.</p>",
    ) +
    h.panel(
      "All-Time Career Leaderboards",
      h.select("Role Leaderboard", "careerLbRole", ["All", ...CREATIVE_ROLES], lbRole) +
        h.select(
          "Sort By",
          "careerLbSort",
          [
            ["totalGross", "Cumulative WW Gross"],
            ["wins", "Award Wins"],
            ["credits", "Credits"],
            ["avgQuality", "Average Quality"],
            ["reputation", "Industry Reputation"],
          ],
          lbSort,
        ) +
        h.table(
          "Rank|Name|Roles|Credits|WW Gross|Avg Quality|Wins / Nods|Reputation|Honors",
          lb.slice(0, 20).map((r) => [
            r.rank,
            (r.isPlayer ? "<strong>" + h.esc(r.name) + "</strong>" : h.esc(r.name)),
            h.esc(r.roles.join(", ")),
            r.credits,
            h.money(r.totalGross),
            r.avgQuality + "/100",
            r.wins + " / " + r.nominations,
            r.reputation + "/100",
            (r.hallOfFame ? "★ HoF " : "") + (r.lifetimeAchievement ? "🏆 LA" : "") || "—",
          ]),
        ),
    )
  );
}

export function founderRolesFilmPanel(s, f, h) {
  if (!f || f.company != null || ["Library", "Cancelled"].includes(f.stage)) return "";
  const current = filmFounderRoles(f);
  const isTv = Boolean(f.series);
  const boxes = CREATIVE_ROLES.map((role, i) => {
    const tvOnly = role === "Showrunner" && !isTv;
    return (
      '<label style="display:inline-flex;align-items:center;gap:6px;margin-right:12px' +
      (tvOnly ? ";opacity:0.45;cursor:not-allowed" : "") +
      '"' +
      (tvOnly ? ' title="TV only"' : "") +
      '><input type="checkbox" name="role_' +
      i +
      '" value="1"' +
      (tvOnly ? ' disabled title="TV only"' : current.includes(role) ? " checked" : "") +
      "> " +
      h.esc(role) +
      (tvOnly ? " <small>(TV only)</small>" : "") +
      "</label>"
    );
  }).join("");
  return h.panel(
    "President Creative Participation · " + h.esc(s.producer || "Founder"),
    "<p>Assign yourself to any creative role on this production. Each role tracks independent credits, box office, earnings, and award eligibility.</p>" +
      h.form(
        "setFounderRoles",
        '<input type="hidden" name="id" value="' + f.id + '">' + boxes,
        "Update personal credits",
        f.id,
      ),
  );
}

export function industryEventsPanel(s, h) {
  const store = initIndustryEvents(s);
  const playerFx = eventModifiers(s, { subject: "player" });
  const rivalFx = eventModifiers(s, { subject: "rival" });

  const warningRows = store.warnings.map((w) => {
    const mit = evaluateMitigation(s, w.type, w);
    const weeksLeft = Math.max(1, w.expectedWeek - s.week);
    return [
      h.esc(w.title),
      w.category,
      w.severity,
      weeksLeft + " wks",
      Math.round(mit.mitigationPct * 100) + "% ready",
      h.esc(w.signal + " Advice: " + w.mitigationAdvice),
    ];
  });

  const activeRows = store.active
    .filter((ev) => ev.endWeek > s.week)
    .map((ev) => {
      const mit = evaluateMitigation(s, ev.type, ev);
      return [
        h.esc(ev.title),
        ev.category,
        Math.max(1, ev.endWeek - s.week) + " wks left",
        Math.round(mit.mitigationPct * 100) + "% mitigated",
        h.esc(ev.detail || ev.affectedStudios),
      ];
    });

  return (
    h.panel(
      "Dynamic Industry Conditions & Advance Warnings",
      h.stats([
        ["Active Industry Events", activeRows.length],
        ["Advance Warnings", warningRows.length],
        ["Your Theatrical Multiplier", playerFx.theatricalMult.toFixed(2) + "x"],
        ["Rival Avg Multiplier", rivalFx.theatricalMult.toFixed(2) + "x"],
        ["Your Filming Speed", playerFx.filmingSpeedMult.toFixed(2) + "x"],
        ["Strategic Mitigation", Math.round(playerFx.avgMitigationPct * 100) + "%"],
      ]) +
        "<h4>Advance Warning Indicators</h4>" +
        (warningRows.length
          ? h.table(
              "Forecast Event|Category|Severity|ETA|Preparedness|Signal & Recommended Action",
              warningRows,
            )
          : "<p>No imminent industry disruptions detected. Monitor this radar for advance warnings.</p>") +
        "<h4>Active Industry-Wide Events (Player + Rivals)</h4>" +
        (activeRows.length
          ? h.table("Event|Category|Remaining|Your Mitigation|Scope / Notes", activeRows)
          : "<p>Industry conditions are currently stable across all studios.</p>"),
    )
  );
}

export function realEstatePanel(s, h) {
  const re = initRealEstate(s);
  const bonuses = realEstateBonuses(s);
  const excess = computeExcessCapacity(s);
  const bookVal = realEstateBookValue(s);
  const weeklyCost = realEstateWeeklyUpkeep(s);

  const ownedRows = re.assets.map((a) => {
    const spec = REAL_ESTATE_CATALOG[a.type];
    const val = assetBookValue(a);
    const actions =
      (a.ownership === "Owned" && a.status === "Operational" && (a.tier || 1) < MAX_ASSET_TIER
        ? h.btn("Upgrade (Tier " + ((a.tier || 1) + 1) + ")", "upgradeRealEstate", a.id) + " "
        : "") +
      h.btn(
        a.ownership === "Owned" ? "Sell (" + h.money(val) + ")" : "End lease",
        "sellRealEstate",
        a.id,
      );
    return [
      h.esc(a.name),
      h.esc(spec?.name || a.type),
      a.ownership,
      a.status === "Constructing" ? "Building (" + a.buildLeft + " wks)" : "Operational",
      "Tier " + (a.tier || 1) + "/" + MAX_ASSET_TIER,
      a.ownership === "Owned" ? h.money(val) : "Leased",
      actions,
    ];
  });

  const catalogRows = REAL_ESTATE_TYPES.map((type) => {
    const spec = REAL_ESTATE_CATALOG[type];
    return [
      h.esc(spec.name),
      "+" + spec.filmingSlots + " film / +" + spec.postSlots + " post",
      "+" + spec.qualityBonus + " qual",
      h.money(spec.buyCost),
      h.money(spec.buildCost) + " (" + spec.buildWeeks + "w)",
      h.money(spec.leaseWeekly) + "/wk",
      h.btn("Buy", "buyRealEstate", type, "gold") +
        " " +
        h.btn("Build", "constructRealEstate", type) +
        " " +
        h.btn("Lease", "leaseRealEstate", type),
    ];
  });

  const fac = initFacilities(s);
  const vs = virtualStageInfo(s);
  const era = eraConditions(s);
  const facRows = [
    ["Soundstages", facilityCountLabel(s, "soundstages"), "soundstages"],
    ["Production crews", facilityCountLabel(s, "crews"), "crews"],
    ["Post-production suites", facilityCountLabel(s, "postFacilities"), "postFacilities"],
    ["Virtual production", vs.name + " (Tier " + vs.tier + "/3)", "virtualStage"],
  ].map(([label, current, kind]) => {
    const cost = facilityUpgradeCost(s, kind);
    const nextLabel =
      kind === "virtualStage" && VIRTUAL_STAGES[fac.virtualStage + 1]
        ? "Build " + VIRTUAL_STAGES[fac.virtualStage + 1].name
        : "Expand " + label.toLowerCase();
    return [
      h.esc(label),
      h.esc(current),
      cost != null
        ? h.form(
            "upgradeFacility",
            '<input type="hidden" name="kind" value="' + kind + '">',
            nextLabel + " · " + h.money(cost),
          )
        : "Max tier",
    ];
  });
  const totalInfraUpkeep = weeklyCost + facilityWeeklyUpkeep(s);

  return h.panel(
    "Studio Infrastructure & Real Estate",
    h.stats([
      ["Filming Capacity", activeFilming(s) + " / " + filmingCapacity(s)],
      ["Post Capacity", activePost(s) + " / " + postCapacity(s)],
      ["Virtual Stage", vs.name],
      ["Owned / Leased Properties", bonuses.ownedCount + " / " + bonuses.leasedCount],
      ["Real Estate Fixed Assets", h.money(bookVal)],
      ["Total Weekly Upkeep & Leases", h.money(totalInfraUpkeep)],
      ["Excess Rentable Slots", excess.excessSlots + " (" + h.money(excess.potentialWeekly) + "/wk est.)"],
      ["Total Rival Lease Income", h.money(re.totalRentalIncome)],
    ]) +
      "<h4>Core Studio Facilities &amp; Production Tech</h4>" +
      "<p>" +
      h.esc(vs.description) +
      " · " +
      h.esc(era.eraLabel) +
      " (avg ticket $" +
      era.ticketPrice.toFixed(2) +
      ")</p>" +
      h.table("Facility|Current|Upgrade", facRows) +
      "<p><small>New studios start with no owned facilities. Until you own soundstages and crews, your studio can shoot one film at a time on rented stages with freelance crews ($230K per film); with no owned post suites, finishing uses an outside post house ($75K per title). Owning facilities removes those rental fees, enables parallel shoots and adds a small craft lift.</small></p>" +
      "<p>" +
      h.btn(
        re.leaseExcessEnabled
          ? "Pause Rival Capacity Leasing (Active)"
          : "Lease Excess Capacity to Competing Studios",
        "toggleLeaseExcess",
        re.leaseExcessEnabled ? "0" : "1",
        re.leaseExcessEnabled ? "" : "gold",
      ) +
      "</p>" +
      "<h4>Your Real Estate Portfolio</h4>" +
      (ownedRows.length
        ? h.table("Property|Asset Class|Ownership|Status|Tier|Book Value|Actions", ownedRows)
        : "<p>No studio real estate acquired yet. Purchase, construct, or lease facilities below.</p>") +
      "<h4>Available Real Estate & Construction</h4>" +
      h.table(
        "Asset Class|Capacity|Craft|Buy Turnkey|Construct|Lease|Actions",
        catalogRows,
      ),
  );
}

export function novuxPanel(s, h) {
  const n = initNovux(s);
  const unlockedCount = NOVUX_TECHS.filter((t) => n.techs[t.id]?.unlocked).length;
  const researchingCount = NOVUX_TECHS.filter((t) => n.techs[t.id]?.researching).length;

  const techRows = NOVUX_TECHS.map((t) => {
    const st = n.techs[t.id];
    let status = "Locked";
    let action = h.btn("Research (" + h.money(t.cost) + ")", "startNovuxResearch", t.id, "gold");
    if (st.researching) {
      status = "Researching (" + st.weeksLeft + "/" + st.totalWeeks + " wks)";
      action = "In progress";
    } else if (st.unlocked) {
      if (t.id === "novux_sphere" && st.level < 2) {
        status = "Owned Day 1 (Gen 1)";
        action = h.btn("Next-Gen R&D (" + h.money(t.cost) + ")", "startNovuxResearch", t.id);
      } else {
        status = t.id === "novux_sphere" ? "Unlocked (Next-Gen)" : "Unlocked";
        action = "Active";
      }
    }
    return [
      "<strong>" + h.esc(t.name) + "</strong>",
      h.money(t.cost),
      t.duration + " wks",
      status,
      h.esc(t.capability),
      action,
    ];
  });

  const licensableTechs = NOVUX_TECHS.filter((t) => canLicenseTechToRivals(s, t.id));
  const companyOpts = (s.companies || []).map((c, i) => [String(i), c.label]);

  const licenseForm = licensableTechs.length
    ? h.form(
        "licenseNovuxToRival",
        h.select(
          "Technology / Format",
          "techId",
          licensableTechs.map((t) => [t.id, t.name + (t.isFormat ? " (Format + PLF Royalty)" : "")]),
        ) +
          h.select("Partner Studio", "companyIndex", companyOpts) +
          h.field("Partner Film / Slate Title", "filmTitle", "Avengers: Secret Wars", undefined, undefined, "text"),
        "Execute rival licensing deal",
      )
    : "<p>Prove Novux Sphere on at least 1 released film (or unlock NovuxVision / Novux VR / other Novux tech) to execute external rival licensing deals.</p>";

  return (
    h.panel(
      "Novux Technology Portfolio",
      h.stats([
        ["Unlocked Technologies", unlockedCount + " / 17"],
        ["Active R&D Tracks", researchingCount],
        ["Novux Sphere Proven Films", n.sphereProvenFilms],
        ["Novux Sphere Credibility", n.sphereCredibility + "/100"],
        ["External Licensing Deals", n.licenses.length],
        ["Total Licensing Revenue", h.money(n.totalLicensingRevenue)],
      ]) +
        h.table("Technology|R&D Cost|Duration|Status|Capability|Action", techRows),
    ) +
    h.panel(
      "External Technology & Format Licensing (Rival Studios)",
      "<p>License unlocked Novux technologies and premium formats (such as NovuxVision &amp; Novux VR) to competing studios for high-margin fees and PLF royalties without financing their productions.</p>" +
        licenseForm +
        (n.licenses.length
          ? h.table(
              "Week|Technology|Partner Studio|Project|Upfront|Royalty|Total Fee",
              [...n.licenses]
                .reverse()
                .slice(0, 20)
                .map((d) => [
                  date(s, d.week),
                  h.esc(d.techName),
                  h.esc(d.partnerName),
                  h.esc(d.filmTitle),
                  h.money(d.upfrontFee),
                  h.money(d.royaltyFee),
                  h.money(d.totalFee),
                ]),
            )
          : ""),
    )
  );
}

export function multiFormatSelectorHtml(s, f) {
  if (f?.original) return "";
  const unlocked = PREMIUM_FORMATS.filter((fmt) => {
    if (fmt === "NovuxVision") return isTechUnlocked(s, "novux_vision");
    if (fmt === "Novux VR") return isTechUnlocked(s, "novux_vr");
    if (fmt === "Novux Immersion") return isTechUnlocked(s, "novux_immersion");
    return false;
  });
  if (!unlocked.length) {
    return "<p><small>Unlock NovuxVision, Novux VR, or Novux Immersion in Novux R&amp;D to enable multi-format premium releases.</small></p>";
  }
  const boxes = PREMIUM_FORMATS.map((fmt, i) => {
    const ok = unlocked.includes(fmt);
    if (!ok) return "";
    return (
      '<label style="display:inline-flex;align-items:center;gap:6px;margin-right:12px"><input type="checkbox" name="fmt_' +
      i +
      '" value="1"> ' +
      fmt +
      "</label>"
    );
  }).join("");
  return (
    '<div style="margin:8px 0"><strong>Multi-Format Premium Release Add-Ons</strong> (realistic cannibalization lift, capped for box office realism):<br>' +
    boxes +
    "</div>"
  );
}

export function reReleasePanel(s, f, h) {
  if (!f || f.stage !== "Library" || f.writtenOff || f.company != null) return "";
  const availableEditions = RERELEASE_EDITIONS.filter(
    (e) => !e.requiresTech || isTechUnlocked(s, e.requiresTech),
  );
  const sampleQuote = quoteReRelease(s, f, { edition: "Standard", marketing: 400 });
  const hasRestore = isTechUnlocked(s, "novux_restore");

  const historyHtml =
    Array.isArray(f.reReleases) && f.reReleases.length
      ? h.table(
          "Date|Edition|Formats|Marketing|Re-Release Gross|Net Rental",
          f.reReleases.map((r) => [
            date(s, r.week),
            h.esc(r.edition),
            r.formats?.length ? h.esc(r.formats.join(", ")) : "Standard",
            h.money(r.marketing),
            h.money(r.total),
            h.money(r.rental),
          ]),
        )
      : "";

  return h.panel(
    "Theatrical Re-Release" + (hasRestore ? " · Novux Restore Active (+25% BO, -40% Remaster Cost)" : ""),
    "<p>Bring " +
      h.esc(f.title) +
      " back to theaters as an Anniversary, Director's Cut, or NovuxVision/VR event. Re-releases add to cumulative worldwide box office, attribute to current-year market share, and refresh franchise momentum.</p>" +
      "<p>Standard baseline projection: ~" +
      h.money(sampleQuote.projectedTotal) +
      " WW gross (mastering " +
      h.money(sampleQuote.masteringCost) +
      ").</p>" +
      h.form(
        "reReleaseFilm",
        '<input type="hidden" name="id" value="' +
          f.id +
          '">' +
          h.select(
            "Edition",
            "edition",
            availableEditions.map((e) => [e.id, e.label]),
          ) +
          h.field("Re-Release Marketing ($K)", "marketing", 400, 0) +
          multiFormatSelectorHtml(s, f),
        "Launch Theatrical Re-Release",
      ) +
      historyHtml,
  );
}
