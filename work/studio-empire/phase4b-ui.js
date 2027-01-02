import {
  IP_CATEGORY_LIST,
  IP_TERRITORIES,
  initIpPortfolio,
  syncIpPortfolio,
  activeLicensesFor,
  ipExpansionOpportunities,
  ipPortfolioValuation,
  ipEntryValuation,
  mapIpPortfolioRows,
  quoteIpLicense,
  topLevelIpEntries,
  resolveTopLevelIp,
} from "./ip.js";
import {
  TV_FORMAT_LIST,
  TV_CADENCES,
  TV_DISTRIBUTIONS,
  initTelevision,
  tvTimelineEntries,
  tvProjectedCompletionWeek,
  tvRenewalPreview,
  tvRevivePreview,
  tvReleaseSettingsEditable,
  tvEarningsReport,
  tvPartnerOptions,
  tvSeriesBrand,
  tvSeriesUniverse,
  tvShowCrossMediaStrength,
  filmBoostForTv,
} from "./tv.js";
import { getUniverse, allPhases } from "./universes.js";
import { date, genres } from "./world.js";
import { ipTvAdaptationPartners } from "./tv-partners.js";
import { subsidiaryPickerField, tvSubsidiaryControl, subsidiaryBadge } from "./corporate-ui.js";

export const IP_LICENSING_TABS = [
  ["portfolio", "IP Portfolio"],
  ["license", "Sign Licensing Deal"],
  ["contracts", "Contracts & History"],
  ["commission", "Commission Original IP"],
];

export const IP_CONTRACTS_TABS = [
  ["active", "Active Contracts"],
  ["adaptations", "Adaptations & Releases"],
  ["activity", "Activity Log"],
];

export const IP_CONTRACTS_PAGE_SIZE = 10;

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
  if (!linked) return "";
  const filmIn = filmBoostForTv(s, show).boost;
  const strength = tvShowCrossMediaStrength(s, show);
  const bits = [];
  if (filmIn > 0) bits.push("Film tie-in " + pct(filmIn) + " viewership");
  if (strength > 0) bits.push("Boosting films");
  return bits.length ? bits.join(" · ") : "Linked · no active boost";
}

export const TV_PAGE_TABS = [
  ["shows", "Shows"],
  ["greenlight", "Greenlight"],
  ["earnings", "Earnings"],
  ["timeline", "Timeline"],
  ["links", "Franchise Links"],
  ["awards", "Awards"],
];

function normalizeTvSubTab(id) {
  return TV_PAGE_TABS.some(([tab]) => tab === id) ? id : "shows";
}

function draftValue(draft, key, fallback = "") {
  if (!draft || draft[key] == null || draft[key] === "") return fallback;
  return draft[key];
}

function tvSelect(label, name, options, current, esc) {
  const opts = options
    .map((o) => {
      const [v, l] = Array.isArray(o) ? o : [o, o];
      return (
        '<option value="' +
        esc(v) +
        '"' +
        (String(v) === String(current ?? "") ? " selected" : "") +
        ">" +
        esc(l) +
        "</option>"
      );
    })
    .join("");
  return "<label>" + label + '<select name="' + name + '">' + opts + "</select></label>";
}

function linkSelects(s, esc, show, draft = null) {
  const brandId = draft && draft.brandId != null && draft.brandId !== ""
    ? draft.brandId
    : show
      ? tvSeriesBrand(s, show)
      : null;
  const uid = draft && draft.universeId != null && draft.universeId !== ""
    ? draft.universeId
    : show
      ? tvSeriesUniverse(s, show)
      : null;
  const phaseId = draft && draft.phaseId != null && draft.phaseId !== ""
    ? String(draft.phaseId)
    : show?.phaseId != null
      ? String(show.phaseId)
      : "";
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

function normalizeIpSubTab(id) {
  return IP_LICENSING_TABS.some(([tab]) => tab === id) ? id : "portfolio";
}

function normalizeIpContractsTab(id) {
  return IP_CONTRACTS_TABS.some(([tab]) => tab === id) ? id : "active";
}

function ipContractsPageMap(uiState) {
  const src = uiState?.ipContractsPage && typeof uiState.ipContractsPage === "object" ? uiState.ipContractsPage : {};
  const pageOf = (key) => Math.max(1, Math.trunc(+src[key] || 1) || 1);
  return {
    active: pageOf("active"),
    adaptations: pageOf("adaptations"),
    activity: pageOf("activity"),
  };
}

function isInHouseAdaptation(s, adaptation) {
  if (!adaptation) return false;
  if (adaptation.category === "film" || String(adaptation.id || "").startsWith("ad_film_")) return true;
  return Boolean(s?.studio && adaptation.partner && adaptation.partner === s.studio);
}

function activityEventLabel(kind) {
  const key = String(kind || "event").toLowerCase();
  if (key === "license") return "License";
  if (key === "reversion") return "Reversion";
  if (key === "hit") return "Hit";
  if (key === "flop") return "Flop";
  if (key === "commission") return "Commission";
  return kind || "Event";
}

function paginateRows(rows, page, size = IP_CONTRACTS_PAGE_SIZE) {
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / size) || 1);
  const current = Math.min(Math.max(1, page), pages);
  const start = (current - 1) * size;
  return {
    rows: rows.slice(start, start + size),
    page: current,
    pages,
    total,
    start,
    end: Math.min(total, start + size),
  };
}

function ipContractsPagerHtml(tab, pageInfo, btn) {
  if (pageInfo.total <= IP_CONTRACTS_PAGE_SIZE) {
    return pageInfo.total
      ? '<p class="ip-contracts-count">' + pageInfo.total + (pageInfo.total === 1 ? " record" : " records") + "</p>"
      : "";
  }
  return (
    '<div class="ip-contracts-pager">' +
    "<span>" +
    (pageInfo.start + 1) +
    "–" +
    pageInfo.end +
    " of " +
    pageInfo.total +
    "</span>" +
    (pageInfo.page > 1 ? btn("Previous", "ipContractsPage", tab + ":" + (pageInfo.page - 1)) : "") +
    (pageInfo.page < pageInfo.pages ? btn("Next", "ipContractsPage", tab + ":" + (pageInfo.page + 1)) : "") +
    "</div>"
  );
}

function ipContractsFilterHtml(ips, selectedId, esc) {
  const current = selectedId && ips.some((ip) => String(ip.id) === String(selectedId)) ? String(selectedId) : "all";
  return (
    '<label class="ip-contracts-filter">IP<select name="ipContractsIpFilter">' +
    '<option value="all"' +
    (current === "all" ? " selected" : "") +
    ">All IPs</option>" +
    ips
      .map(
        (ip) =>
          '<option value="' +
          esc(ip.id) +
          '"' +
          (current === String(ip.id) ? " selected" : "") +
          ">" +
          esc(ip.title) +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}

function eligibilityLabel(s, ip, week) {
  const active = activeLicensesFor(ip, week);
  const locks = active
    .filter((l) => l.exclusive)
    .map((l) => l.categoryLabel + " locked until wk " + l.endWeek);
  const opps = ipExpansionOpportunities(s, ip)
    .slice(0, 3)
    .map((o) => o.kind);
  const bits = [];
  if (opps.length) bits.push(opps.join(", "));
  if (locks.length) bits.push("Exclusive: " + locks.join("; "));
  if (!bits.length) bits.push("Open for licensing");
  return bits.join(" · ");
}

function formatDealPreview(quote, money) {
  if (!quote) return "Select an IP and category to preview fees.";
  return (
    "Upfront fee " +
    money(quote.upfrontFee) +
    " · Est. quarterly royalty " +
    money(quote.quarterlyRoyaltyEst) +
    " (" +
    Math.round(quote.royaltyRate * 100) +
    "%) · Dev " +
    quote.devWeeks +
    " weeks · Default partner " +
    quote.partner
  );
}

export function ipLicenseDealPreviewText(s, d, money) {
  const ip = resolveTopLevelIp(s, d?.ipId) || topLevelIpEntries(s)[0];
  if (!ip) return "Commission an original IP or release a film/series to unlock licensing deals.";
  const exclusive = !(d?.exclusive === false || d?.exclusive === "false" || d?.exclusive === "0");
  const creativeApproval = !(d?.creativeApproval === false || d?.creativeApproval === "false" || d?.creativeApproval === "0");
  const termWeeks = Math.max(52, Math.min(260, Math.trunc(+d?.termWeeks || 104)));
  const territory = IP_TERRITORIES.includes(d?.territory) ? d.territory : "Worldwide";
  const category = IP_CATEGORY_LIST.some((c) => c.id === d?.category) ? d.category : IP_CATEGORY_LIST[0].id;
  const quote = quoteIpLicense(s, ip, category, { territory, exclusive, creativeApproval, termWeeks });
  return formatDealPreview(quote, money);
}

export function ipPortfolioPanel(s, h, uiState = {}) {
  const { panel, table, form, field, select, esc, money, btn } = h;
  const p = syncIpPortfolio(s);
  const visible = topLevelIpEntries(s);
  const week = s.week || 0;
  const activeCount = p.entries.reduce(
    (acc, ip) => acc + activeLicensesFor(ip, week).length,
    0,
  );
  const val = ipPortfolioValuation(s);
  const activeSub = normalizeIpSubTab(uiState.ipSubTab);
  const prefillIpId = uiState.ipLicenseIpId ? String(uiState.ipLicenseIpId) : "";

  const summaryHtml =
    '<div class="stats ip-kpis" role="group" aria-label="IP licensing summary">' +
    [
      ["Owned IPs", String(visible.length)],
      ["Active Licenses", String(activeCount)],
      ["Lifetime Licensing Income", money(p.totalLicensingRevenue || 0)],
      ["Incremental IP Valuation", money(val)],
    ]
      .map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>")
      .join("") +
    "</div>";

  const tabBar =
    '<div class="sub-tabs ip-sub-tabs" role="tablist" aria-label="IP & Licensing views">' +
    IP_LICENSING_TABS.map(
      ([id, label]) =>
        '<button type="button" role="tab" aria-selected="' +
        (activeSub === id) +
        '" class="' +
        (activeSub === id ? "selected" : "") +
        '" data-action="ipSubTab" data-id="' +
        id +
        '">' +
        label +
        "</button>",
    ).join("") +
    "</div>";

  const header = panel(
    "Intellectual Property Portfolio & Licensing",
    summaryHtml + tabBar,
  );

  if (activeSub === "portfolio") {
    const registryRows = mapIpPortfolioRows(s, visible, (ip, demand) => {
      return [
        "<strong>" +
          esc(ip.title) +
          '</strong><br><small class="ip-origin">' +
          esc(ip.origin) +
          " · " +
          esc(ip.genre) +
          " · " +
          ip.filmIds.length +
          "F / " +
          ip.seriesIds.length +
          "TV · Demand " +
          Math.round((demand - 1) * 100) +
          "%</small>",
        ip.recognition + "/100<br><small>Sentiment " + (ip.sentiment >= 0 ? "+" : "") + ip.sentiment + "</small>",
        money(ipEntryValuation(s, ip)) +
          "<br><small>Income " +
          money(ip.totalLicensingIncome || 0) +
          "</small>",
        '<span class="ip-eligibility">' + esc(eligibilityLabel(s, ip, week)) + "</span>",
        btn("License", "licenseIpPrefill", ip.id, "gold"),
      ];
    });
    const registryHtml = registryRows.length
      ? '<div class="ip-portfolio-table">' +
        table("IP|Recognition|Valuation|Eligibility|", registryRows) +
        "</div>"
      : "<p>No studio IP registered yet. Commission an original IP or release a film/series to build your portfolio.</p>";
    return header + panel("Owned Intellectual Property", registryHtml);
  }

  if (activeSub === "license") {
    const ipSelectOpts = visible.map((ip) => [
      ip.id,
      ip.title + " · " + ip.origin + " (Rec " + ip.recognition + "/100)",
    ]);
    const catSelectOpts = IP_CATEGORY_LIST.map((c) => [c.id, c.label]);
    const selectedIp = resolveTopLevelIp(s, prefillIpId) || visible[0] || null;
    const selectedIpId = selectedIp ? selectedIp.id : "";
    const defaultCat = IP_CATEGORY_LIST[0]?.id || "video_game";
    const previewText = ipLicenseDealPreviewText(
      s,
      {
        ipId: selectedIpId,
        category: defaultCat,
        territory: "Worldwide",
        exclusive: "true",
        creativeApproval: "true",
        termWeeks: 104,
      },
      money,
    );

    const sel = (v, cur) => (String(v) === String(cur ?? "") ? " selected" : "");
    const licenseForm = visible.length
      ? '<form class="ip-license-form" data-action="licenseIpDeal" data-id="">' +
        '<label>Intellectual Property<select name="ipId">' +
        ipSelectOpts
          .map(
            ([v, l]) =>
              '<option value="' + esc(v) + '"' + sel(v, selectedIpId) + ">" + esc(l) + "</option>",
          )
          .join("") +
        "</select></label>" +
        '<label>Licensing Category<select name="category">' +
        optList(catSelectOpts, esc) +
        "</select></label>" +
        select("Territory", "territory", IP_TERRITORIES) +
        '<label>Exclusivity<select name="exclusive"><option value="true">Exclusive (Locks Category)</option><option value="false">Non-Exclusive</option></select></label>' +
        '<label>Creative Approval<select name="creativeApproval"><option value="true">Studio Creative Approval</option><option value="false">Hands-Off Licensee</option></select></label>' +
        field("Contract Term (Weeks)", "termWeeks", 104, 52, 260) +
        '<label>Partner (optional)<input name="partner" value="" maxlength="150" list="ip-partner-suggestions" placeholder="Blank = default licensee"></label>' +
        '<datalist id="ip-partner-suggestions">' +
        ipTvAdaptationPartners(s)
          .map((n) => '<option value="' + esc(n) + '"></option>')
          .join("") +
        "</datalist>" +
        '<output class="ip-deal-preview">' +
        esc(previewText) +
        "</output>" +
        '<div class="form-actions"><button type="submit" class="gold">Sign Licensing Deal</button></div>' +
        "</form>"
      : "<p>Commission an original IP or release a film/series to unlock licensing deals.</p>";

    return (
      header +
      panel(
        "Sign Licensing Deal",
        "<p class=\"ip-tab-lede\">Choose an owned IP, category, and terms. The fee preview updates as you change the deal.</p>" +
          licenseForm,
      )
    );
  }

  if (activeSub === "contracts") {
    const contractsTab = normalizeIpContractsTab(uiState.ipContractsTab);
    const pages = ipContractsPageMap(uiState);
    const filterId =
      uiState.ipContractsIpFilter && visible.some((ip) => String(ip.id) === String(uiState.ipContractsIpFilter))
        ? String(uiState.ipContractsIpFilter)
        : "all";
    const matchesIp = (ipId) => filterId === "all" || String(ipId) === filterId;

    const tabBarInner =
      '<div class="sub-tabs ip-contracts-sub-tabs" role="tablist" aria-label="Contracts and history views">' +
      IP_CONTRACTS_TABS.map(
        ([id, label]) =>
          '<button type="button" role="tab" aria-selected="' +
          (contractsTab === id) +
          '" class="' +
          (contractsTab === id ? "selected" : "") +
          '" data-action="ipContractsTab" data-id="' +
          id +
          '">' +
          label +
          "</button>",
      ).join("") +
      "</div>";

    const tools = '<div class="ip-contracts-tools">' + ipContractsFilterHtml(visible, filterId, esc) + "</div>";

    let body = "";
    if (contractsTab === "active") {
      const activeLicenses = p.entries
        .flatMap((ip) =>
          (ip.licenses || [])
            .filter((l) => l && l.active && (l.endWeek == null || week < l.endWeek) && matchesIp(ip.id))
            .map((l) => ({ ipTitle: ip.title, ipId: ip.id, ...l })),
        )
        .sort((a, b) => (b.startWeek || 0) - (a.startWeek || 0));
      const pageInfo = paginateRows(activeLicenses, pages.active);
      const activeRows = pageInfo.rows.map((l) => [
        esc(l.ipTitle),
        esc(l.categoryLabel),
        esc(l.partner),
        esc(l.territory) + (l.exclusive ? " · Exclusive" : " · Non-Excl"),
        "Active · reverts wk " + l.endWeek,
        l.quality != null ? "Q" + l.quality + " · " + esc(l.reception) : "In Dev (Wk " + l.releaseWeek + ")",
        money(l.upfrontFee || 0),
        money(l.totalRoyalties || 0),
      ]);
      body =
        (activeRows.length
          ? '<div class="ip-contracts-table">' +
            table("IP|Category|Partner|Rights|Status|Reception|Upfront|Royalties", activeRows) +
            "</div>"
          : "<p>" +
            (filterId === "all"
              ? "No active licensing deals. Sign a deal from the Sign Licensing Deal tab."
              : "No active licensing deals for this IP.") +
            "</p>") + ipContractsPagerHtml("active", pageInfo, btn);
    } else if (contractsTab === "adaptations") {
      const adaptations = p.entries
        .flatMap((ip) =>
          (ip.adaptations || [])
            .filter((a) => a && matchesIp(ip.id))
            .map((a) => ({
              ipTitle: ip.title,
              ipId: ip.id,
              ...a,
            })),
        )
        .sort((a, b) => (b.releaseWeek || 0) - (a.releaseWeek || 0));
      const pageInfo = paginateRows(adaptations, pages.adaptations);
      const adaptationRows = pageInfo.rows.map((a) => {
        const inHouse = isInHouseAdaptation(s, a);
        return [
          esc(a.ipTitle),
          esc(a.categoryLabel || a.category || "—"),
          esc(a.partner || "—"),
          "Wk " + (a.releaseWeek || a.startWeek || 0),
          a.quality != null ? "Q" + a.quality : "—",
          esc(a.reception || "—"),
          money(a.upfrontFee || 0),
          (inHouse ? "Gross " : "Royalties ") + money(a.totalRoyalties || 0),
        ];
      });
      body =
        (adaptationRows.length
          ? '<div class="ip-contracts-table">' +
            table("IP|Category|Partner|Released|Quality|Reception|Upfront|Royalties / Gross", adaptationRows) +
            "</div>"
          : "<p>" +
            (filterId === "all"
              ? "No adaptations or releases yet. Licensed products and in-house films appear here after they come out."
              : "No adaptations or releases for this IP.") +
            "</p>") + ipContractsPagerHtml("adaptations", pageInfo, btn);
    } else {
      const history = (p.history || [])
        .filter((hEntry) => matchesIp(hEntry.ipId))
        .slice()
        .reverse();
      const pageInfo = paginateRows(history, pages.activity);
      const historyRows = pageInfo.rows.map((hEntry) => [
        "Wk " + (hEntry.week || 0),
        '<span class="badge-muted">' + esc(activityEventLabel(hEntry.kind)) + "</span>",
        esc(hEntry.summary || ""),
      ]);
      body =
        (historyRows.length
          ? '<div class="ip-contracts-table">' + table("Week|Event|Summary", historyRows) + "</div>"
          : "<p>" +
            (filterId === "all"
              ? "No licensing activity yet. Signed deals, releases, expirations, and reversions show up here."
              : "No licensing activity for this IP.") +
            "</p>") + ipContractsPagerHtml("activity", pageInfo, btn);
    }

    return header + panel("Contracts & History", tabBarInner + tools + body);
  }

  // Commission Original IP
  const uniOptions = [
    ["", "None (Standalone)"],
    ...(s.universes || []).map((u) => [u.id, u.name || u.title || "Universe"]),
  ];
  const commissionForm = form(
    "commissionOriginalIp",
    field("IP Title", "title", "") +
      select("Genre", "genre", genres) +
      field("World-Building Budget ($K)", "budget", 500, 150, 5000) +
      '<label>Premise / World Bible<input name="premise" value="" maxlength="150"></label>' +
      '<label>Shared Universe<select name="universeId">' +
      optList(uniOptions, esc) +
      "</select></label>" +
      '<label class="ip-check"><input type="checkbox" name="creativeApproval" value="1" checked> Require creative approval on licenses</label>',
    "Commission Original IP",
  );

  return (
    header +
    panel(
      "Commission Original IP",
      '<p class="ip-tab-lede">Creates a new standalone franchise/IP seed your studio owns outright and can develop or license.</p>' +
        '<div class="ip-commission-form">' +
        commissionForm +
        "</div>",
    )
  );
}

export function tvAwardsPanel(s, h) {
  const { panel, table, esc } = h;
  const tv = initTelevision(s);
  if (!tv.awards.length) {
    return panel(
      "Television Academy Awards (Emmy-Style Annual Ceremony)",
      "<p>No Television Academy Awards held yet. Ceremonies take place annually in September (" +
        esc(date(s, Math.floor((s.week || 0) / 52) * 52 + 37)) +
        ").</p>",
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

function tvShowrunnerOptions(s, currentId) {
  const rows = [["PLAYER", (s.producer || "President") + " (President · Showrunner)"]];
  const seen = new Set(["PLAYER"]);
  const add = (p) => {
    if (!p || seen.has(String(p.id))) return;
    seen.add(String(p.id));
    rows.push([String(p.id), p.name + " (" + (p.role || "Talent") + ")"]);
  };
  if (currentId != null && currentId !== "" && currentId !== "PLAYER") add(s.people?.[+currentId]);
  for (const p of s.people || []) {
    if (p && ["Writer", "Director", "Producer"].includes(p.role)) add(p);
  }
  return rows;
}

function tvCastOptions(s, selectedIds) {
  const rows = [["", "— Empty —"]];
  const seen = new Set();
  const add = (p) => {
    if (!p || seen.has(String(p.id))) return;
    seen.add(String(p.id));
    rows.push([String(p.id), p.name]);
  };
  for (const id of selectedIds || []) add(s.people?.[+id]);
  for (const p of s.people || []) {
    if (p && ["Actor", "Actress"].includes(p.role) && !p.retired) add(p);
  }
  return rows;
}

function tvRenewalScreen(s, h, uiState) {
  const { panel, table, esc, money, btn } = h;
  const seriesId = uiState.tvRenewal;
  const draft = (uiState.tvDrafts && uiState.tvDrafts.renewal) || {};
  let preview;
  try {
    preview = tvRenewalPreview(s, { ...draft, seriesId });
  } catch (err) {
    return panel("Renew Series", "<p>" + esc(err.message) + "</p>" + btn("Back", "closeTvRenewal"));
  }
  const terms = preview.terms;
  const partnerChoices = tvPartnerOptions(s, terms.distribution);
  const partnerNow = partnerChoices.includes(terms.partner) ? terms.partner : partnerChoices[0] || terms.partner;
  const outside = terms.distribution === "Third-Party License" || terms.distribution === "Broadcast/Cable";
  const selectedCast = [0, 1, 2, 3].map((i) => draft["castSlot" + i] ?? terms.castIds?.[i] ?? "");
  const offerRows = [];
  if (preview.currentOffer) {
    offerRows.push(preview.currentOffer);
    for (const row of preview.shop || []) offerRows.push(row);
  }
  const pct = (fee) => (preview.totalCost ? Math.round((fee / preview.totalCost) * 1000) / 10 + "%" : "—");
  const counter = preview.counter;
  const counterNote = !outside
    ? "Own streaming. Subscriber change is tracked when the season airs."
    : counter?.walked
      ? esc(terms.partner) + " left these talks. Choose another partner."
      : counter?.accepted
        ? esc(terms.partner) + " accepted " + money(counter.licenseFee) + "."
        : counter?.refused
          ? esc(terms.partner) + " refused. Their offer is now " + money(preview.licenseFee) + "."
          : "One counteroffer per partner. A refusal lowers their offer. An ask far above their range can end the talks.";
  const html =
    '<div class="tv-renewal-screen">' +
    '<div class="tv-renewal-top">' +
    btn("Back", "closeTvRenewal") +
    '<button class="gold" type="submit" form="tv-renewal-form">Confirm Renewal</button>' +
    "<p>Season " +
    preview.nextSeasonNumber +
    (preview.locked ? " · terms locked from the multi-season order" : "") +
    " · Selected partner: <strong>" +
    esc(terms.partner || "—") +
    "</strong></p></div>" +
    '<div class="tv-renewal-layout">' +
    '<form id="tv-renewal-form" class="tv-renewal-terms" data-action="renewTvSeries" data-id="" data-tv-draft="renewal" data-tv-renewal-live>' +
    '<input type="hidden" name="seriesId" value="' +
    esc(seriesId) +
    '">' +
    '<label>Episodes<input required name="episodes" type="number" min="1" value="' +
    esc(draft.episodes ?? terms.episodes) +
    '"' +
    (preview.locked ? " readonly" : "") +
    "></label>" +
    '<label>Budget / Episode ($K)<input required name="budgetPerEpisode" type="number" min="300" value="' +
    esc(draft.budgetPerEpisode ?? terms.budgetPerEpisode) +
    '"' +
    (preview.locked ? " readonly" : "") +
    "></label>" +
    tvSelect("Release Cadence", "releaseCadence", TV_CADENCES, draft.releaseCadence || terms.releaseCadence, esc) +
    tvSelect("Distribution", "distribution", TV_DISTRIBUTIONS, draft.distribution || terms.distribution, esc) +
    tvSelect("Network or platform", "partner", partnerChoices.map((n) => [n, n]), partnerNow, esc) +
    tvSelect("Showrunner", "showrunnerId", tvShowrunnerOptions(s, draft.showrunnerId ?? terms.showrunnerId), draft.showrunnerId ?? terms.showrunnerId ?? "PLAYER", esc) +
    '<div class="tv-cast-grid">' +
    [0, 1, 2, 3]
      .map((i) => tvSelect("Cast " + (i + 1), "castSlot" + i, tvCastOptions(s, terms.castIds), selectedCast[i], esc))
      .join("") +
    "</div>" +
    '<label>Seasons ordered<input name="seasonsOrdered" type="number" min="1" max="3" value="' +
    esc(draft.seasonsOrdered ?? terms.seasonsOrdered) +
    '"' +
    (preview.locked ? " readonly" : "") +
    "></label>" +
    "</form>" +
    '<div class="tv-renewal-side">' +
    '<div class="stats tv-renewal-stats">' +
    [
      ["Total Cost", money(preview.totalCost)],
      ["Due Now", money(preview.deposit)],
      ["Remaining", money(preview.remainingCost)],
      ["License Fee", money(preview.licenseFee)],
    ]
      .map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>")
      .join("") +
    "</div>" +
    "<p>" + counterNote + "</p>" +
    (offerRows.length
      ? table(
          "Partner|Offer|% of cost|",
          offerRows.map((row) => [
            esc(row.partner) + (row.partner === terms.partner ? " · current" : ""),
            row.walked ? "Walked away" : money(row.licenseFee),
            row.walked ? "—" : pct(row.licenseFee),
            row.partner === terms.partner
              ? "Selected"
              : '<button type="button" data-action="shopTvRenewal" data-id="' +
                esc(seriesId + "|" + row.partner) +
                '">Select</button>',
          ]),
        )
      : "") +
    (outside && !preview.locked
      ? '<form class="tv-counter-form" data-action="counterTvRenewal" data-id="" data-tv-draft="renewal">' +
        '<input type="hidden" name="seriesId" value="' +
        esc(seriesId) +
        '">' +
        '<label>Counteroffer ($K)<input name="counterFee" type="number" min="0" value="' +
        esc(draft.counterFee ?? "") +
        '"' +
        (counter?.used ? " readonly" : "") +
        "></label>" +
        "<small>" +
        (draft.counterFee ? money(draft.counterFee) : "") +
        "</small>" +
        (counter?.used
          ? ""
          : '<button type="submit">Send Counteroffer</button>') +
        "</form>"
      : "") +
    "</div></div></div>";
  return panel("Renew " + preview.show.title, html);
}

function tvShowEditPanel(s, h, show, drafts) {
  const { panel, esc, money } = h;
  const latest = show.seasons[show.seasons.length - 1];
  const season = (show.seasons || []).find((x) => !["Completed", "Cancelled"].includes(x.stage)) || latest;
  const editable = tvReleaseSettingsEditable(show);
  const draft = drafts["edit:" + show.id] || {};
  const cadence = draft.releaseCadence || season?.releaseCadence || "Weekly";
  const distribution = draft.distribution || season?.distribution || TV_DISTRIBUTIONS[0];
  const partners = tvPartnerOptions(s, distribution);
  const partner = draft.partner || (partners.includes(season?.partner) ? season.partner : partners[0] || "");
  const ownService = distribution === "Own Streaming" && !!s.empire?.service;

  let reviveBlock = "";
  if (show.status === "Cancelled") {
    try {
      const preview = tvRevivePreview(s, { seriesId: show.id });
      reviveBlock =
        '<div class="tv-revive-preview">' +
        "<p>Revive starts Season " +
        preview.nextSeasonNumber +
        " in Development. Earlier seasons, revenue, and awards stay on the record.</p>" +
        "<p>Season cost " +
        money(preview.totalCost) +
        " · Deposit due now " +
        money(preview.depositDue) +
        " · Remaining production " +
        money(preview.remainingCost) +
        (preview.licenseFee ? " · License upfront " + money(preview.licenseFee) : "") +
        "</p>" +
        '<button type="button" class="gold" data-action="reviveTvSeries" data-id="' +
        esc(show.id) +
        '">Revive series</button></div>';
    } catch {
      reviveBlock = "";
    }
  }

  const releaseFields = editable
    ? '<form class="tv-edit-release" data-action="updateTvReleaseSettings" data-id="" data-tv-draft="edit:' +
      esc(show.id) +
      '">' +
      '<input type="hidden" name="seriesId" value="' +
      esc(show.id) +
      '">' +
      tvSelect("Release format", "releaseCadence", TV_CADENCES, cadence, esc) +
      tvSelect("Distribution", "distribution", TV_DISTRIBUTIONS.filter((d) => d !== "Own Streaming" || s.empire?.service), distribution, esc) +
      '<label>' +
      (ownService ? "Streaming service" : "Network / platform") +
      '<select name="partner" data-tv-partner' +
      (ownService ? " disabled" : "") +
      ">" +
      partners
        .map(
          (n) =>
            '<option value="' +
            esc(n) +
            '"' +
            (String(n) === String(partner) ? " selected" : "") +
            ">" +
            esc(n) +
            "</option>",
        )
        .join("") +
      "</select></label>" +
      (ownService ? '<input type="hidden" name="partner" value="' + esc(partner) + '">' : "") +
      '<button type="submit" class="gold">Save release settings</button></form>'
    : '<p class="tv-edit-locked">Release format, network, and platform lock once a season starts airing.' +
      (season
        ? " Current: " +
          esc(season.releaseCadence || "Weekly") +
          " · " +
          esc(season.distribution || "") +
          " · " +
          esc(season.partner || "")
        : "") +
      "</p>";

  return panel(
    "Edit " + show.title,
    '<div class="tv-edit-panel">' +
      '<div class="tv-edit-top">' +
      "<p>" +
      esc(show.format) +
      " · " +
      esc(show.genre) +
      " · Season " +
      (season?.seasonNumber || show.seasons.length) +
      " · " +
      esc(season?.stage || show.status) +
      "</p>" +
      '<button type="button" data-action="closeTvEdit">Close</button></div>' +
      '<div class="tv-edit-label">' +
      tvSubsidiaryControl(s, show, h) +
      "</div>" +
      releaseFields +
      '<div class="tv-edit-actions">' +
      (show.status !== "Cancelled" &&
      show.seasons.some((x) => x.stage === "Completed") &&
      !show.syndication?.active
        ? '<button type="button" data-action="syndicateTvSeries" data-id="' + esc(show.id) + '">Syndicate</button>'
        : "") +
      (show.status !== "Cancelled"
        ? '<button type="button" data-action="cancelTvSeries" data-id="' + esc(show.id) + '">Cancel series</button>'
        : "") +
      "</div>" +
      reviveBlock +
      "</div>",
  );
}

export const TV_LINKS_PAGE_SIZE = 20;

// Franchise <option> list for a Television → Franchise Links row. With
// currentOnly, only "Standalone" and the row's current franchise are emitted;
// the full list (identical to the original markup) is built when the row's
// select is opened.
export function tvLinkFranchiseOptionsHtml(s, brandId, esc, currentOnly = false) {
  const none = brandId == null || brandId === "";
  return (
    '<option value=""' + (none ? " selected" : "") + ">Standalone</option>" +
    (s.brands || [])
      .filter((b) => b && !b.deleted && (!b.archived || (brandId != null && +b.id === +brandId)))
      .filter((b) => !currentOnly || (!none && String(b.id) === String(brandId ?? "")))
      .map((b) => '<option value="' + b.id + '"' + (String(b.id) === String(brandId ?? "") ? " selected" : "") + ">" + esc(b.title) + "</option>")
      .join("")
  );
}

export function televisionPanel(s, h, uiState = {}) {
  const { panel, stats, table, btn, form, field, select, esc, money } = h;
  const tv = initTelevision(s);
  const activeSub = normalizeTvSubTab(uiState.tvSubTab);
  const drafts = uiState.tvDrafts || {};
  const greenDraft = drafts.greenlight || {};

  const activeShows = tv.series.filter((x) => x.status !== "Cancelled");
  const cancelledShows = tv.series.filter((x) => x.status === "Cancelled");
  const showsListTab = uiState.tvShowsTab === "cancelled" ? "cancelled" : "active";
  const listedShows = showsListTab === "cancelled" ? cancelledShows : activeShows;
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

  const tabBar =
    '<div class="sub-tabs tv-sub-tabs" role="tablist" aria-label="Television views">' +
    TV_PAGE_TABS.map(
      ([id, label]) =>
        '<button type="button" role="tab" aria-selected="' +
        (activeSub === id) +
        '" class="' +
        (activeSub === id ? "selected" : "") +
        '" data-action="tvSubTab" data-id="' +
        id +
        '">' +
        label +
        "</button>",
    ).join("") +
    "</div>";

  let body = "";
  if (uiState.tvRenewal) {
    body = tvRenewalScreen(s, h, uiState);
  } else if (activeSub === "greenlight") {
    const ipPortfolio = { entries: topLevelIpEntries(s) };
  const showrunnerOptions = tvShowrunnerOptions(s, draftValue(greenDraft, "showrunnerId", "PLAYER"));

  const ipOptions = [
    ["", "Original / Auto-Register IP"],
    ...ipPortfolio.entries.map((ip) => [ip.id, ip.title + " (Rec " + ip.recognition + ")"]),
  ];

  const dist = draftValue(greenDraft, "distribution", TV_DISTRIBUTIONS[0]);
  const partnerChoices = tvPartnerOptions(s, dist);
  const partnerNow = draftValue(greenDraft, "partner", partnerChoices[0] || "");

  const greenlightForm =
    '<form data-action="createTvSeries" data-id="" data-tv-draft="greenlight">' +
    field("Series Title", "title", draftValue(greenDraft, "title", "")) +
    tvSelect("Format (7 Formats)", "format", TV_FORMAT_LIST, draftValue(greenDraft, "format", TV_FORMAT_LIST[1] || TV_FORMAT_LIST[0]), esc) +
    tvSelect("Genre", "genre", genres, draftValue(greenDraft, "genre", "Drama"), esc) +
    field("Episodes", "episodes", draftValue(greenDraft, "episodes", 8), 1) +
    field("Budget / Episode ($K)", "budgetPerEpisode", draftValue(greenDraft, "budgetPerEpisode", 5000), 300, 30000) +
    tvSelect("Release Cadence", "releaseCadence", TV_CADENCES, draftValue(greenDraft, "releaseCadence", TV_CADENCES[0]), esc) +
    tvSelect("Distribution", "distribution", TV_DISTRIBUTIONS, dist, esc) +
    '<label>Third-Party Partner<select name="partner" data-tv-partner>' +
    partnerChoices
      .map(
        (n) =>
          '<option value="' +
          esc(n) +
          '"' +
          (String(n) === String(partnerNow) ? " selected" : "") +
          ">" +
          esc(n) +
          "</option>",
      )
      .join("") +
    "</select></label>" +
    tvSelect("Showrunner", "showrunnerId", showrunnerOptions, draftValue(greenDraft, "showrunnerId", "PLAYER"), esc) +
    tvSelect("Link to IP", "ipId", ipOptions, draftValue(greenDraft, "ipId", ""), esc) +
    linkSelects(s, esc, null, greenDraft) +
    subsidiaryPickerField(s, select, "Subsidiary / Label", { tvLabel: true }) +
    '<button class="gold">Greenlight TV Series</button></form>';

    body = panel("Greenlight Television Series", greenlightForm);
  } else if (activeSub === "earnings") {
  const earnPeriod = ["quarter", "year", "all"].includes(uiState.tvEarningsPeriod) ? uiState.tvEarningsPeriod : "quarter";
  const earn = tvEarningsReport(s, earnPeriod);
  const earnPeriodBar =
    '<div class="sub-tabs tv-earn-periods">' +
    [
      ["quarter", "This quarter"],
      ["year", "Last 52 weeks"],
      ["all", "All time"],
    ]
      .map(
        ([id, label]) =>
          '<button type="button" class="' +
          (earnPeriod === id ? "selected" : "") +
          '" data-action="tvEarningsPeriod" data-id="' +
          id +
          '">' +
          label +
          "</button>",
      )
      .join("") +
    "</div>";
  const earnNum = (n) => '<span class="tv-num">' + money(n) + "</span>";
  const earnMargin = (income, margin) =>
    '<span class="tv-num">' + (income ? Math.round(margin * 1000) / 10 + "%" : "—") + "</span>";
  const showAllEarn = uiState.tvEarningsShowAll === true;
  const openEarn = new Set((uiState.tvEarningsOpen || []).map(String));
  const earnIsZero = (show) =>
    !show.license && !show.airing && !show.syndication && !show.cost && !show.income;
  const visibleEarnShows = earn.shows.filter((show) => showAllEarn || !earnIsZero(show));
  const hiddenEarnCount = earn.shows.length - visibleEarnShows.length;
  const earningsBody = visibleEarnShows
    .map((show) => {
      const seasons = show.seasonRows || [];
      const canExpand = seasons.length > 1;
      const open = canExpand && openEarn.has(String(show.id));
      const seasonLabel = seasons.length > 1 ? seasons.length + " seasons" : seasons.length === 1 ? "Season 1" : "—";
      const toggle = canExpand
        ? '<button type="button" class="tv-earn-toggle" data-action="tvEarningsToggle" data-id="' +
          esc(show.id) +
          '" aria-expanded="' +
          open +
          '" aria-label="' +
          (open ? "Hide seasons for " : "Show seasons for ") +
          esc(show.title) +
          '">' +
          (open ? "▾" : "▸") +
          "</button> "
        : "";
      let html =
        '<tr class="tv-earn-show' +
        (canExpand ? " tv-earn-expandable" : "") +
        '" data-show-id="' +
        esc(show.id) +
        '"' +
        (canExpand ? ' data-action="tvEarningsToggle" data-id="' + esc(show.id) + '"' : "") +
        "><td>" +
        toggle +
        "<strong>" +
        esc(show.title) +
        "</strong></td><td>" +
        esc(seasonLabel) +
        "</td><td>" +
        earnNum(show.license) +
        "</td><td>" +
        earnNum(show.airing) +
        "</td><td>" +
        earnNum(show.syndication) +
        "</td><td>" +
        earnNum(show.cost) +
        "</td><td>" +
        earnNum(show.profit) +
        "</td><td>" +
        earnMargin(show.income, show.margin) +
        "</td></tr>";
      if (open) {
        for (const season of seasons) {
          html +=
            '<tr class="tv-earn-season"><td>Season ' +
            season.seasonNumber +
            (season.partner ? " · " + esc(season.partner) : "") +
            "</td><td></td><td>" +
            earnNum(season.license) +
            "</td><td>" +
            earnNum(season.airing) +
            "</td><td>" +
            earnNum(season.syndication) +
            "</td><td>" +
            earnNum(season.cost) +
            "</td><td>" +
            earnNum(season.profit) +
            "</td><td>" +
            earnMargin(season.income, season.margin) +
            "</td></tr>";
        }
      }
      return html;
    })
    .join("");
  const detailRows = earn.shows
    .filter((show) => !show.cancelled && (show.remainingCost || show.contractedIncome || show.ownStreaming))
    .map(
      (show) =>
        "<tr><td>" +
        esc(show.title) +
        "</td><td>" +
        earnNum(show.remainingCost || 0) +
        "</td><td>" +
        earnNum(show.contractedIncome || 0) +
        '</td><td><span class="tv-num">' +
        (show.ownStreaming ? String(show.subImpact || 0) : "") +
        "</span></td></tr>",
    )
    .join("");
  const earningsHtml =
    earnPeriodBar +
    "<p>Total income " +
    money(earn.totals.income) +
    " · Production cost " +
    money(earn.totals.cost) +
    " · Profit " +
    money(earn.totals.profit) +
    "</p>" +
    (earn.shows.length
      ? '<div class="tv-earnings-toolbar">' +
        (hiddenEarnCount || showAllEarn
          ? '<button type="button" data-action="tvEarningsShowAll" data-id="' +
            (showAllEarn ? "0" : "1") +
            '">' +
            (showAllEarn ? "Hide zero rows" : "Show all") +
            "</button>"
          : "") +
        (hiddenEarnCount && !showAllEarn ? "<small>" + hiddenEarnCount + " shows with no activity this period are hidden.</small>" : "") +
        "</div>" +
        '<div class="tv-earnings-table"><table><thead><tr>' +
        "<th>Show</th><th>Seasons</th><th>License &amp; upfront</th><th>Airing</th><th>Reruns &amp; syndication</th><th>Production cost</th><th>Profit</th><th>Margin</th>" +
        "</tr></thead><tbody>" +
        (earningsBody || '<tr><td colspan="8">No television earnings in this period.</td></tr>') +
        "</tbody></table>" +
        (detailRows
          ? '<h4>Open commitments</h4><table class="tv-commit-table"><thead><tr><th>Show</th><th>Remaining cost</th><th>Contracted income</th><th>Subscriber change</th></tr></thead><tbody>' +
            detailRows +
            "</tbody></table>"
          : "") +
        "</div>"
      : "<p>Greenlight a series to see television earnings.</p>");

    body = panel("Television Earnings", earningsHtml);
  } else if (activeSub === "timeline") {
  const roadmap = tvTimelineEntries(s);
  const roadmapHtml = roadmap.length
    ? '<div class="tv-timeline-table">' +
      table(
        "Date|Status|Title|Kind|Network|Quality",
        roadmap.map((r) => [
          esc(r.dateLabel),
          esc(r.status),
          esc(r.title),
          esc(r.kind === "Film" ? "Film" : r.format),
          esc(r.partner || "—"),
          r.quality != null ? "Q" + r.quality : "—",
        ]),
      ) +
      "</div>"
    : "<p>Greenlight a series to populate the episodic release timeline.</p>";

    body = panel("Release Timeline", roadmapHtml);
  } else if (activeSub === "links") {
  const linkRow = (show) => {
    const draft = drafts["link:" + show.id] || null;
    const brandId = draft && draft.brandId != null && draft.brandId !== ""
      ? draft.brandId
      : tvSeriesBrand(s, show);
    const uid = tvSeriesUniverse(s, show);
    const phaseId = show.phaseId != null ? String(show.phaseId) : "";
    const formId = "tv-link-" + show.id;
    // Only the current choice is rendered up front; the full franchise list is
    // filled in (same options, same order) the first time this select is opened.
    const brandOpts = tvLinkFranchiseOptionsHtml(s, brandId, esc, true);
    return (
      "<tr>" +
      "<td><strong>" +
      esc(show.title) +
      "</strong>" +
      (show.status === "Cancelled" ? ' <small>Cancelled</small>' : "") +
      "</td>" +
      '<td><select form="' +
      esc(formId) +
      '" name="brandId" data-tv-link-lazy="1" aria-label="Franchise for ' +
      esc(show.title) +
      '">' +
      brandOpts +
      "</select></td>" +
      '<td><button type="submit" form="' +
      esc(formId) +
      '">Save</button>' +
      '<form id="' +
      esc(formId) +
      '" class="tv-link-form" data-action="linkTvSeries" data-id="" data-tv-draft="link:' +
      esc(show.id) +
      '">' +
      '<input type="hidden" name="seriesId" value="' +
      esc(show.id) +
      '">' +
      '<input type="hidden" name="universeId" value="' +
      esc(uid == null ? "" : uid) +
      '">' +
      '<input type="hidden" name="phaseId" value="' +
      esc(phaseId) +
      '"></form></td>' +
      "</tr>"
    );
  };
  const linksQuery = String(uiState.tvLinksQuery ?? "");
  const linksNeedle = linksQuery.trim().toLowerCase();
  const orderedShows = [...activeShows, ...cancelledShows];
  const matchingShows = linksNeedle
    ? orderedShows.filter((show) => String(show.title || "").toLowerCase().includes(linksNeedle))
    : orderedShows;
  const linksPageInfo = paginateRows(matchingShows, Math.max(1, Math.trunc(+uiState.tvLinksPage || 1) || 1), TV_LINKS_PAGE_SIZE);
  const pageActive = linksPageInfo.rows.filter((show) => show.status !== "Cancelled");
  const pageCancelled = linksPageInfo.rows.filter((show) => show.status === "Cancelled");
  const activeLinkRows = pageActive.map(linkRow).join("");
  const cancelledLinkRows = pageCancelled.map(linkRow).join("");
  const linksToolbar =
    '<div class="tv-links-toolbar">' +
    '<label class="tv-links-search">Search series<input type="search" name="tvLinksQuery" value="' +
    esc(linksQuery) +
    '" placeholder="Series title" autocomplete="off"></label>' +
    '<span class="tv-links-count">' +
    (linksPageInfo.total
      ? (linksPageInfo.total > TV_LINKS_PAGE_SIZE ? (linksPageInfo.start + 1) + "–" + linksPageInfo.end + " of " : "") +
        linksPageInfo.total +
        (linksNeedle ? " matching" : "") +
        " series"
      : linksNeedle ? "No series match this search." : "") +
    "</span></div>";
  const linksPager = linksPageInfo.pages > 1
    ? '<div class="ip-contracts-pager tv-links-pager">' +
      "<span>Page " + linksPageInfo.page + " of " + linksPageInfo.pages + "</span>" +
      (linksPageInfo.page > 1 ? btn("Previous", "tvLinksPage", String(linksPageInfo.page - 1)) : "") +
      (linksPageInfo.page < linksPageInfo.pages ? btn("Next", "tvLinksPage", String(linksPageInfo.page + 1)) : "") +
      "</div>"
    : "";
  const linkForms = tv.series.length
    ? linksToolbar +
      (linksPageInfo.total
        ? '<div class="tv-links-table"><table><thead><tr><th>Series</th><th>Franchise</th><th>Save</th></tr></thead><tbody>' +
          activeLinkRows +
          (cancelledLinkRows
            ? '<tr class="tv-links-group"><td colspan="3">Cancelled</td></tr>' + cancelledLinkRows
            : "") +
          "</tbody></table></div>"
        : "") +
      linksPager
    : "<p>Greenlight a series to link it to a franchise or shared universe.</p>";

    body = panel("Franchise Links", linkForms);
  } else if (activeSub === "awards") {
    body = tvAwardsPanel(s, h);
  } else {
  const showsTabBar =
    '<div class="sub-tabs tv-shows-tabs" role="tablist" aria-label="Show lists">' +
    [
      ["active", "Active"],
      ["cancelled", "Cancelled"],
    ]
      .map(
        ([id, label]) =>
          '<button type="button" role="tab" aria-selected="' +
          (showsListTab === id) +
          '" class="' +
          (showsListTab === id ? "selected" : "") +
          '" data-action="tvShowsTab" data-id="' +
          id +
          '">' +
          label +
          "</button>",
      )
      .join("") +
    "</div>";

  const slateRows = listedShows.map((show) => {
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
    let revivePreview = null;
    if (show.status === "Cancelled") {
      try {
        revivePreview = tvRevivePreview(s, { seriesId: show.id });
      } catch {
        revivePreview = null;
      }
    }
    const actions = [
      btn("Edit", "openTvEdit", show.id),
      latest?.stage === "Ready to Release" && show.status !== "Cancelled" ? btn("Set Premiere", "focusTvRelease", show.id, "gold") : "",
      canRenew ? btn("Renew S" + (show.seasons.length + 1), "openTvRenewal", show.id, "gold") : "",
      revivePreview
        ? btn("Revive · " + money(revivePreview.depositDue) + " now", "reviveTvSeries", show.id, "gold")
        : "",
    ]
      .filter(Boolean)
      .join(" ");

    const labelBadge = subsidiaryBadge(s, show.subsidiaryId, esc);
    const boost = tvBoostLabel(s, show);
    return [
      "<strong>" + esc(show.title) + "</strong><br><small>" + esc(show.format) + " · " + esc(show.genre) + "</small><br>" + tvLinkBadges(s, show, esc) +
        (labelBadge ? "<br>" + labelBadge : "") +
        (boost ? "<br><small>" + esc(boost) + "</small>" : ""),
      "S" + show.seasons.length + " (" + (latest?.episodes || 0) + " eps)",
      esc(latest?.stage || show.status) + (latest?.stage === "Airing" ? " (" + latest.episodesAired + "/" + latest.episodes + ")" : ""),
      esc(latest?.releaseCadence || "Weekly") + " · " + esc(latest?.partner || ""),
      esc(srName),
      latest?.quality != null ? "Q" + latest.quality : "—",
      latest?.viewership ? latest.viewership + "M (Peak " + latest.peakViewership + "M)" : "—",
      money(show.totalRevenue || 0) + " / " + money(show.totalCost || 0),
      '<div class="tv-slate-actions">' + (actions || "—") + "</div>",
    ];
  });

  const editShow = listedShows.find((show) => String(show.id) === String(uiState.tvEditSeriesId || ""));
  const editHtml = editShow ? tvShowEditPanel(s, h, editShow, drafts) : "";

  const slateHtml =
    showsTabBar +
    (slateRows.length
      ? '<div class="tv-slate-table">' +
        table("Series|Season|Stage|Release & Network|Showrunner|Quality|Viewership|Rev / Cost|Actions", slateRows) +
        "</div>"
      : showsListTab === "cancelled"
        ? "<p>No cancelled series.</p>"
        : "<p>No television series in production or library yet. Open Greenlight to start a series.</p>") +
    editHtml;

  const releaseCards = tv.series
    .map((show) => {
      const season = (show.seasons || []).find((x) => !["Completed", "Cancelled", "Airing"].includes(x.stage));
      if (!season || show.status === "Cancelled") return "";
      const earliest =
        season.stage === "Ready to Release" ? s.week || 0 : tvProjectedCompletionWeek(s, season);
      const chosen = season.scheduledPremiereWeek != null ? season.scheduledPremiereWeek : earliest;
      const weekOpts = [];
      for (let w = earliest; w <= earliest + 26; w++) weekOpts.push([String(w), date(s, w)]);
      const draft = drafts["release:" + show.id] || {};
      const focus = uiState.tvFocusRelease === show.id ? " tv-release-focus" : "";
      return (
        '<div class="tv-release-row' +
        (season.stage === "Ready to Release" ? " tv-ready-release" : "") +
        focus +
        '" id="tv-release-' +
        esc(show.id) +
        '"><strong>' +
        esc(show.title) +
        " · S" +
        season.seasonNumber +
        "</strong><span>" +
        esc(season.stage) +
        (season.scheduledPremiereWeek == null && season.stage === "Ready to Release" ? " · no date set" : "") +
        '</span><form class="tv-release-form" data-action="scheduleTvPremiere" data-id="" data-tv-draft="release:' +
        esc(show.id) +
        '">' +
        '<input type="hidden" name="seriesId" value="' +
        esc(show.id) +
        '">' +
        '<select name="premiereWeek" aria-label="Premiere">' +
        weekOpts.map(([v, label]) => '<option value="' + esc(v) + '"' + (String(v) === String(draft.premiereWeek || chosen) ? " selected" : "") + ">" + esc(label) + "</option>").join("") +
        "</select>" +
        '<button type="submit">Save</button></form>' +
        '<small class="tv-release-note">Release format is set in Edit.</small>' +
        (season.stage === "Ready to Release" ? btn("Release Now", "releaseTvSeason", show.id, "gold") : "") +
        '<button type="button" data-action="setTvAutoRelease" data-id="' +
        esc(show.id) +
        '">' +
        (show.autoRelease ? "Auto-Release: On" : "Auto-Release: Off") +
        "</button></div>"
      );
    })
    .filter(Boolean)
    .join("");

    body =
      panel("Television Slate & Season Management", slateHtml) +
      (showsListTab === "active" && releaseCards ? panel("Release Dates", releaseCards) : "");
  }

  return (
    (uiState.tvRenewal ? "" : panel("Television & Episodic Entertainment (7 Formats)", summaryHtml)) +
    tabBar +
    body
  );
}
