import {
  IP_CATEGORY_LIST,
  IP_TERRITORIES,
  initIpPortfolio,
  syncIpPortfolio,
  activeLicensesFor,
  ipExpansionOpportunities,
  ipPortfolioValuation,
  ipDemandModifier,
} from "./ip.js";
import {
  TV_FORMAT_LIST,
  TV_CADENCES,
  TV_DISTRIBUTIONS,
  tvPartnerOptions,
  initTelevision,
  tvRoadmapEntries,
  tvSeriesBrand,
  tvSeriesUniverse,
  tvShowCrossMediaStrength,
  filmBoostForTv,
} from "./tv.js";
import { getUniverse, allPhases } from "./universes.js";
import { genres } from "./world.js";
import { ipTvAdaptationPartners } from "./tv-partners.js";
import { subsidiaryPickerField, tvSubsidiaryControl } from "./corporate-ui.js";

function optList(pairs, esc) {
  return pairs
    .map(([v, l]) => '<option value="' + esc(v) + '">' + esc(l) + "</option>")
    .join("");
}

function phaseOptionPairs(s) {
  const out = [];
  for (const u of s.universes || []) {
    for (const { phase, saga } of allPhases(u)) {
      out.push([String(phase.id), u.title + " · " + (saga ? saga.title + " · " : "") + phase.title]);
    }
  }
  return out;
}

function tvLinkBadges(s, show, esc) {
  const brandId = tvSeriesBrand(s, show);
  const uid = tvSeriesUniverse(s, show);
  const b = brandId != null ? s.brands[brandId] : null;
  const u = uid != null ? getUniverse(s, uid) : null;
  let phaseLabel = "";
  if (show.phaseId != null && u) {
    const found = allPhases(u).find((x) => x.phase.id === +show.phaseId);
    if (found) phaseLabel = found.phase.title;
  }
  const parts = [];
  if (b) parts.push('<span class="uni-chip tv-badge-franchise">Franchise · ' + esc(b.title) + "</span>");
  if (u) parts.push('<span class="uni-chip tv-badge-universe">Universe · ' + esc(u.title) + "</span>");
  if (phaseLabel) parts.push('<span class="uni-chip tv-badge-phase">Phase · ' + esc(phaseLabel) + "</span>");
  if (!parts.length) parts.push('<span class="badge-muted">Standalone</span>');
  return parts.join(" ");
}

function pct(x) {
  return (x >= 0 ? "+" : "") + (Math.round(x * 1000) / 10) + "%";
}

function tvBoostLabel(s, show) {
  const linked = tvSeriesBrand(s, show) != null || tvSeriesUniverse(s, show) != null;
  if (!linked) return "—";
  const filmIn = filmBoostForTv(s, show).boost;
  const strength = tvShowCrossMediaStrength(s, show);
  const bits = [];
  if (filmIn > 0) bits.push("Film tie-in " + pct(filmIn) + " viewership");
  if (strength > 0) bits.push("Boosting films");
  return bits.length ? bits.join(" · ") : "Linked · no active boost";
}

function linkSelects(s, esc, show) {
  const brandId = show ? tvSeriesBrand(s, show) : null;
  const uid = show ? tvSeriesUniverse(s, show) : null;
  const phaseId = show?.phaseId != null ? String(show.phaseId) : "";
  const sel = (v, cur) => (String(v) === String(cur ?? "") ? " selected" : "");
  const brandOpts =
    '<option value=""' + sel("", brandId) + ">Standalone (no franchise)</option>" +
    (s.brands || [])
      .filter((b) => b && !b.deleted && (!b.archived || (brandId != null && +b.id === +brandId)))
      .map((b) => '<option value="' + b.id + '"' + sel(b.id, brandId) + ">" + esc(b.title) + (b.universe != null && getUniverse(s, b.universe) ? " (" + esc(getUniverse(s, b.universe).title) + ")" : "") + "</option>")
      .join("");
  const uniOpts =
    '<option value=""' + sel("", uid) + ">Standalone (no universe)</option>" +
    (s.universes || [])
      .map((u) => '<option value="' + u.id + '"' + sel(u.id, uid) + ">" + esc(u.title) + "</option>")
      .join("");
  const phases = phaseOptionPairs(s);
  const phaseOpts =
    '<option value=""' + sel("", phaseId) + ">No phase</option>" +
    phases.map(([v, l]) => '<option value="' + esc(v) + '"' + sel(v, phaseId) + ">" + esc(l) + "</option>").join("");
  return (
    '<label>Franchise<select name="brandId">' + brandOpts + "</select></label>" +
    '<label>Shared Universe<select name="universeId">' + uniOpts + "</select></label>" +
    (phases.length ? '<label>Universe Phase<select name="phaseId">' + phaseOpts + "</select></label>" : "")
  );
}

export function ipPortfolioPanel(s, h) {
  const { panel, stats, table, form, field, select, esc, money } = h;
  const p = syncIpPortfolio(s);
  const week = s.week || 0;
  const activeCount = p.entries.reduce(
    (acc, ip) => acc + activeLicensesFor(ip, week).length,
    0,
  );
  const val = ipPortfolioValuation(s);

  const summaryHtml = stats([
    ["Owned IPs", String(p.entries.length)],
    ["Active Licenses", String(activeCount)],
    ["Lifetime Licensing Income", money(p.totalLicensingRevenue || 0)],
    ["Incremental IP Valuation", money(val)],
  ]);

  const uniOptions = [
    ["", "None (Standalone)"],
    ...(s.universes || []).map((u) => [u.id, u.name]),
  ];
  const commissionForm = form(
    "commissionOriginalIp",
    field("IP Title", "title", "") +
      select("Genre", "genre", genres) +
      field("World-Building Budget ($K)", "budget", 500, 150, 5000) +
      '<label>Premise / World Bible<input name="premise" value="" maxlength="150"></label>' +
      '<label>Shared Universe<select name="universeId">' + optList(uniOptions, esc) + "</select></label>" +
      '<label><input type="checkbox" name="creativeApproval" value="1" checked> Require Creative Approval on Licenses</label>',
    "Commission Original IP",
  );

  const ipSelectOpts = p.entries.map((ip) => [
    ip.id,
    ip.title + " (Rec " + ip.recognition + "/100)",
  ]);
  const catSelectOpts = IP_CATEGORY_LIST.map((c) => [c.id, c.label]);

  const licenseForm = p.entries.length
    ? form(
        "licenseIpDeal",
        '<label>Intellectual Property<select name="ipId">' + optList(ipSelectOpts, esc) + "</select></label>" +
          '<label>Licensing Category (8 Categories)<select name="category">' + optList(catSelectOpts, esc) + "</select></label>" +
          select("Territory", "territory", IP_TERRITORIES) +
          '<label>Exclusivity<select name="exclusive"><option value="true">Exclusive (Locks Category)</option><option value="false">Non-Exclusive</option></select></label>' +
          '<label>Creative Approval<select name="creativeApproval"><option value="true">Studio Creative Approval</option><option value="false">Hands-Off Licensee</option></select></label>' +
          field("Contract Term (Weeks)", "termWeeks", 104, 52, 260) +
          '<label>Partner (optional)<input name="partner" value="" maxlength="150" list="ip-partner-suggestions" placeholder="Blank = default licensee"></label><datalist id="ip-partner-suggestions">' +
      ipTvAdaptationPartners(s).map((n) => '<option value="' + esc(n) + '"></option>').join("") +
      "</datalist>" +
        "Sign Licensing Deal",
      )
    : "<p>Commission an original IP or release a film/series to unlock licensing deals.</p>";

  const registryRows = p.entries.map((ip) => {
    const active = activeLicensesFor(ip, week);
    const locks = active
      .filter((l) => l.exclusive)
      .map((l) => l.categoryLabel + " (Wk " + l.endWeek + ")")
      .join(", ") || "None";
    const opps = ipExpansionOpportunities(s, ip)
      .slice(0, 2)
      .map((o) => o.kind)
      .join(", ") || "—";
    const demand = ipDemandModifier(s, { ipId: ip.id });
    return [
      esc(ip.title) + " <small>(" + esc(ip.origin) + ")</small>",
      esc(ip.genre),
      ip.recognition + "/100",
      (ip.sentiment >= 0 ? "+" : "") + ip.sentiment,
      Math.round((demand - 1) * 100) + "%",
      ip.filmIds.length + "F / " + ip.seriesIds.length + "TV",
      esc(locks),
      money(ip.totalLicensingIncome || 0),
      esc(opps),
    ];
  });

  const registryHtml = registryRows.length
    ? table("IP Title|Genre|Recognition|Sentiment|Demand Impact|Linked Titles|Exclusive Locks|Licensing Income|Expansion Opportunities", registryRows)
    : "<p>No studio IP registered yet.</p>";

  const allLicenses = p.entries.flatMap((ip) =>
    (ip.licenses || []).map((l) => ({ ipTitle: ip.title, ...l })),
  );
  allLicenses.sort((a, b) => (b.startWeek || 0) - (a.startWeek || 0));

  const licRows = allLicenses.slice(0, 30).map((l) => [
    esc(l.ipTitle),
    esc(l.categoryLabel),
    esc(l.partner),
    esc(l.territory) + (l.exclusive ? " · Exclusive" : " · Non-Excl"),
    l.active ? "Active (Reverts Wk " + l.endWeek + ")" : "Reverted",
    l.quality != null ? "Q" + l.quality + " · " + esc(l.reception) : "In Dev (Wk " + l.releaseWeek + ")",
    money(l.upfrontFee || 0),
    money(l.totalRoyalties || 0),
  ]);

  const licHtml = licRows.length
    ? table("IP|Category|Partner|Rights Scope|Status|Reception|Upfront|Royalties", licRows)
    : "<p>No licensing deals signed yet across the 8 IP categories.</p>";

  return (
    panel("Intellectual Property Portfolio & Licensing (8 Categories)", summaryHtml) +
    panel("Commission Standalone Original IP", commissionForm) +
    panel("Sign IP Licensing Agreement", licenseForm) +
    panel("Owned IP Registry & Expansion Opportunities", registryHtml) +
    panel("Licensing Contracts & Adaptation History", licHtml)
  );
}

export function tvAwardsPanel(s, h) {
  const { panel, table, esc } = h;
  const tv = initTelevision(s);
  if (!tv.awards.length) {
    return panel(
      "Television Academy Awards (Emmy-Style Annual Ceremony)",
      "<p>No Television Academy Awards held yet. Ceremonies take place annually in September (Week 37).</p>",
    );
  }
  const latest = tv.awards[tv.awards.length - 1];
  const rows = latest.categories.map((cat) => [
    esc(cat.category),
    cat.winner
      ? "<strong>" + esc(cat.winner.title) + "</strong> (" + esc(cat.winner.studio) + ")"
      : "—",
    cat.nominees.map((n) => esc(n.title)).join(", "),
  ]);
  return panel(
    esc(latest.label) +
      " · Network/Studio of the Year: " +
      esc(latest.studioOfTheYear) +
      " (" +
      latest.playerWins +
      " Wins / " +
      latest.playerNominations +
      " Noms)",
    table("Category|Winner|Nominees", rows),
  );
}

export function televisionPanel(s, h) {
  const { panel, stats, table, btn, form, field, select, esc, money } = h;
  const tv = initTelevision(s);
  const ipPortfolio = initIpPortfolio(s);

  const activeShows = tv.series.filter((x) => x.status !== "Cancelled");
  const totalSeasons = tv.series.reduce((a, sh) => a + sh.seasons.length, 0);
  const totalWins = tv.awards.reduce((a, c) => a + (c.playerWins || 0), 0);
  const totalNoms = tv.awards.reduce((a, c) => a + (c.playerNominations || 0), 0);

  const summaryHtml = stats([
    ["Active Series", String(activeShows.length)],
    ["Total Seasons", String(totalSeasons)],
    ["TV Revenue", money(tv.totalRevenue || 0)],
    ["TV Production Spend", money(tv.totalCost || 0)],
    ["TV Awards", totalWins + "W / " + totalNoms + "N"],
  ]);

  const writerTalent = (s.people || [])
    .filter((p) => p && ["Writer", "Director", "Producer"].includes(p.role))
    .slice(0, 20);
  const showrunnerOptions = [
    ["PLAYER", (s.producer || "President") + " (President · Showrunner)"],
    ...writerTalent.map((p) => [String(p.id), p.name + " (" + p.role + ")"]),
  ];

  const ipOptions = [
    ["", "Original / Auto-Register IP"],
    ...ipPortfolio.entries.map((ip) => [ip.id, ip.title + " (Rec " + ip.recognition + ")"]),
  ];

  const uniOptions = [
    ["", "Standalone"],
    ...(s.universes || []).map((u) => [u.id, u.name]),
  ];

  const greenlightForm = form(
    "createTvSeries",
    field("Series Title", "title", "") +
      select("Format (7 Formats)", "format", TV_FORMAT_LIST) +
      select("Genre", "genre", genres) +
      field("Episodes", "episodes", 8, 1, 26) +
      field("Budget / Episode ($K)", "budgetPerEpisode", 5000, 300, 30000) +
      select("Release Cadence", "releaseCadence", TV_CADENCES) +
      select("Distribution", "distribution", TV_DISTRIBUTIONS) +
      '<label>Third-Party Partner<select name="partner" data-tv-partner>' +
      optList(
        tvPartnerOptions(s, TV_DISTRIBUTIONS[0]).map((n) => [n, n]),
        esc,
      ) +
      "</select></label>" +
      '<label>Showrunner<select name="showrunnerId">' + optList(showrunnerOptions, esc) + "</select></label>" +
      '<label>Link to IP<select name="ipId">' + optList(ipOptions, esc) + "</select></label>" +
      linkSelects(s, esc, null) +
      subsidiaryPickerField(s, select, "Subsidiary / Label", { tvLabel: true }),
    "Greenlight TV Series",
  );

  const slateRows = tv.series.map((show) => {
    const latest = show.seasons[show.seasons.length - 1];
    const srName =
      latest?.showrunnerId === "PLAYER"
        ? (s.producer || "President") + " ★"
        : latest?.showrunnerId != null && s.people?.[latest.showrunnerId]
          ? s.people[latest.showrunnerId].name
          : "Staff";
    const canRenew =
      show.status !== "Cancelled" &&
      !["Limited Series", "Special"].includes(show.format) &&
      latest?.stage === "Completed";
    const canSyndicate =
      show.seasons.some((x) => x.stage === "Completed") && !show.syndication?.active;
    const actions = [
      canRenew ? btn("Renew S" + (show.seasons.length + 1), "renewTvSeries", show.id, "gold") : "",
      canSyndicate ? btn("Syndicate", "syndicateTvSeries", show.id) : "",
      show.status !== "Cancelled" ? btn("Cancel", "cancelTvSeries", show.id) : "",
    ]
      .filter(Boolean)
      .join(" ");

    return [
      "<strong>" + esc(show.title) + "</strong><br><small>" + esc(show.format) + " · " + esc(show.genre) + "</small><br>" + tvLinkBadges(s, show, esc) +
        '<div class="tv-sub-cell">' + tvSubsidiaryControl(s, show, { form, select, esc }) + "</div>",
      "S" + show.seasons.length + " (" + (latest?.episodes || 0) + " eps)",
      esc(latest?.stage || show.status) + (latest?.stage === "Airing" ? " (" + latest.episodesAired + "/" + latest.episodes + ")" : ""),
      esc(latest?.releaseCadence || "Weekly") + " · " + esc(latest?.partner || ""),
      esc(srName),
      latest?.quality != null ? "Q" + latest.quality : "—",
      latest?.viewership ? latest.viewership + "M (Peak " + latest.peakViewership + "M)" : "—",
      money(show.totalRevenue || 0) + " / " + money(show.totalCost || 0),
      esc(tvBoostLabel(s, show)),
      actions || "—",
    ];
  });

  const slateHtml = slateRows.length
    ? table("Series|Season|Stage|Release & Network|Showrunner|Quality|Viewership|Rev / Cost|Cross-Media|Actions", slateRows)
    : "<p>No television series in production or library yet. Greenlight a series above.</p>";

  const linkForms = tv.series.length
    ? tv.series
        .map(
          (show) =>
            '<details class="tv-link-edit"><summary>' +
            esc(show.title) +
            " · " +
            tvLinkBadges(s, show, esc) +
            "</summary>" +
            '<form class="compact-form" data-action="linkTvSeries" data-id="">' +
            '<input type="hidden" name="seriesId" value="' + esc(show.id) + '">' +
            linkSelects(s, esc, show) +
            '<button type="submit">Save franchise / universe link</button></form></details>',
        )
        .join("")
    : "<p>Greenlight a series to link it to a franchise or shared universe.</p>";

  const roadmap = tvRoadmapEntries(s);
  const roadmapHtml = roadmap.length
    ? table("Title|Format|Stage|Cadence|Target / Premiere Week|Quality",
        roadmap.map((r) => [
          esc(r.title),
          esc(r.format),
          esc(r.stage),
          esc(r.cadence),
          "Week " + r.releaseWeek,
          r.quality != null ? "Q" + r.quality : "TBD",
        ]),
      )
    : "<p>Greenlight a series to populate the episodic release timeline.</p>";

  return (
    panel("Television & Episodic Entertainment (7 Formats)", summaryHtml) +
    panel("Greenlight Television Series", greenlightForm) +
    panel("Television Slate & Season Management", slateHtml) +
    panel("Link TV Series to Franchises & Shared Universes", linkForms) +
    panel("Episodic Timeline & Universe Roadmap", roadmapHtml) +
    tvAwardsPanel(s, h)
  );
}
