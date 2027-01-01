import { acquiredLibraryFilms } from "./acquired-library.js";
import { brandOptions, listedBrands } from "./franchises.js";
import { date, sum } from "./world.js";
import { agenda, festivals, festivalOpenInYear, festivalCatalog } from "./calendar.js";
import { askingPriceFor, RIGHTS_LABELS, rightsPackage, listingPremise, isFestivalAcquisition } from "./festival.js";
import {
  indieAuctionIsActive,
  openIndieAuctions,
  isEarlyIndieFilm,
  filmmakerName,
  splitSaleProceeds,
  linkedPlayerFilm,
} from "./indie-auction.js";
import { studioDisplayNameAt } from "./history.js";
import { resolveBuyer } from "./acquisition-buyers.js";
import { media, value, seedAcquiredLibraryOffers } from "./commerce.js";
import { activities, conventionSeason, groups, warning } from "./studio.js";
import { slateBuilderPanel, slateArchiveSection } from "./slate-presentation-ui.js";
import { all, studio, participants, credit } from "./season.js";
import { MAX_CAST, castEntries } from "./casting.js";
import { AUDIENCES, filmAudience } from "./audience.js";
import { rankings, recordValue } from "./records.js";
import { exclusiveUntil } from "./agreements.js";
import {
  FYC_FOCUSES,
  CHARACTER_STATUSES,
  getUniverse,
  getPhase,
  allPhases,
  planUniverse,
  characterUniverse,
  primaryBrandOf,
  participatingBrandsOf,
} from "./universes.js";

export const FEST_CIRCUIT_SORT_KEYS = ["name", "week", "preference", "budget", "fee"];

const FEST_CIRCUIT_COLUMNS = [
  ["name", "Festival"],
  ["week", "Week"],
  ["preference", "Preference"],
  ["budget", "Budget ceiling"],
  ["fee", "Entry / attendance"],
];

function festivalBudgetValue(max) {
  return Number.isFinite(max) ? max : Infinity;
}

export function sortFestivalCircuit(items, sortBy = "week", sortDir = "asc") {
  const key = FEST_CIRCUIT_SORT_KEYS.includes(sortBy) ? sortBy : "week";
  const dir = sortDir === "desc" ? -1 : 1;
  return [...items].sort((a, b) => {
    const ar = a.row || a;
    const br = b.row || b;
    let cmp = 0;
    if (key === "name") cmp = String(ar[0]).localeCompare(String(br[0]));
    else if (key === "week") cmp = ar[1] - br[1];
    else if (key === "preference") cmp = String(ar[3]).localeCompare(String(br[3]));
    else if (key === "budget") {
      const av = festivalBudgetValue(ar[4]);
      const bv = festivalBudgetValue(br[4]);
      cmp = av === bv ? 0 : av < bv ? -1 : 1;
    } else if (key === "fee") cmp = ar[2] - br[2];
    if (cmp) return cmp * dir;
    return String(ar[0]).localeCompare(String(br[0]));
  });
}

export function nextFestCircuitSort(sortBy, sortDir, clicked) {
  const key = FEST_CIRCUIT_SORT_KEYS.includes(clicked) ? clicked : "week";
  if (sortBy === key) return { sortBy: key, sortDir: sortDir === "desc" ? "asc" : "desc" };
  return { sortBy: key, sortDir: "asc" };
}

function festivalWeekOf(label) {
  return festivalCatalog.find((f) => f.label === label)?.week ?? 999;
}

export function screens(s, h) {
  const {
    esc,
    btn,
    form,
    field,
    select,
    table,
    stats,
    panel,
    go,
    money,
    person,
    filmLink,
  } = h;
  const label = (f) => esc(f.title) + (f.manual ? " †" : "");
  const filmTitle = (f) => {
    if (!f) return "";
    const linked = linkedPlayerFilm(s, f);
    return linked && filmLink ? filmLink(linked) : label(f);
  };
  const optField = (lbl, key, val = "") =>
    `<label>${lbl}<input name="${key}" value="${esc(val)}" maxlength="150"></label>`;
  const block = (title, body) =>
    "<details><summary>" + title + "</summary>" + body + "</details>";
  const lines = (a) =>
    a.map((x) => '<div class="line">' + x + "</div>").join("");
  const when = (w) => date(s, w);
  const menu = () =>
    '<div class="sub">' +
    [11, 14, 12, 13, 15, 16, 17].map((i) => go(i)).join("") +
    "</div>";
  function calendar() {
    const rows = agenda(s);
    return panel(
      "Industry calendar",
      select("Filter events", "filter", [
        "All",
        ...new Set(rows.map((x) => x.type)),
      ]) +
        '<div id="schedule">' +
        table(
          "Category|Date|Event",
          rows.map((x) => [x.type, when(x.week), esc(x.label)]),
        ) +
        "</div>",
    );
  }
  function brief() {
    const rows = agenda(s).filter((x) =>
      ["Deadline", "Convention", "Marketing", "Ceremony", "Roadmap"].includes(
        x.type,
      ),
    );
    const offers = sum(s.films, (f) => f.offers?.length || 0);
    return panel(
      "Industry diary",
      menu() +
        stats([
          ["Public trust", s.trust],
          ["Exhibitors", s.exhibitors],
          ["Open offers", offers],
          [
            "Hiring",
            s.films.filter((f) =>
              ["Casting", "Development", "Review"].includes(f.stage),
            ).length,
          ],
        ]) +
        lines(
          [...new Set(rows.map((x) => x.type))]
            .map((t) => rows.find((x) => x.type === t))
            .map((x) => when(x.week) + " · " + x.type + " · " + esc(x.label)),
        ) +
        (s.milestones.length
          ? "<p>Latest record · " +
            esc(s.milestones.at(-1).key + " — " + s.milestones.at(-1).label) +
            "</p>"
          : ""),
    );
  }
  function marketing() {
    const { query = "", scope = "All releases" } = h.filters;
    const total = s.films.filter((f) => f.release).length;
    if (!total)
      return panel("Campaign desk", "Book a release to schedule activities.");
    return (
      panel(
        "Campaign desk",
        `<div class="campaign-tools">
    <label>Find a release<input type="search" name="campaignQuery" placeholder="Search by title" value="${esc(query)}"></label>
    ${select("Show", "campaignScope", ["All releases", "Scheduled", "No placements", "Released"], scope)}
    </div>`,
      ) + `<div id="campaign-results">${campaignResults()}</div>`
    );
  }
  function campaignResults() {
    const rows = campaignList(s, h.filters);
    if (!rows.length)
      return panel(
        "No matching releases",
        btn("Show all releases", "resetCampaign"),
      );
    const index = Math.max(
      0,
      rows.findIndex((f) => f.id === h.filters.campaign),
    );
    const f = rows[index];
    h.filters.campaign = f.id;
    const picker = select(
      "Release",
      "campaignId",
      rows.map((x) => [
        x.id,
        x.title + " · " + when(x.release) + " · " + x.stage,
      ]),
      f.id,
    );
    return (
      `<div class="campaign-picker">${picker}
    <div class="campaign-step">${index ? btn("Previous", "pickCampaign", rows[index - 1].id) : ""}
    <span>${index + 1} of ${rows.length}</span>
    ${index + 1 < rows.length ? btn("Next", "pickCampaign", rows[index + 1].id) : ""}</div></div>` +
      campaign(f)
    );
  }
  function campaign(f) {
    const spend =
      (f.adsPaid ?? f.ads ?? 0) + sum(f.spots || [], (x) => x.paid ?? x.cost);

    return panel(
      label(f) +
        " · " +
        when(f.release) +
        (f.stage === "Scheduled"
          ? " · Opens in " + (f.release - s.week) + " wk"
          : " · " + f.stage),
      stats([
        ["Awareness", f.awareness],
        ["Anticipation", f.anticipation || 0],
        ["Confidence", f.confidence ?? 50],
        ["Trailer", f.trailer ?? "—"],
        ["Trailer views", f.trailerViews ? f.trailerViews + "M" : "—"],
        ["Social engagement", f.socialEngagement ?? "—"],
        ["Advance demand", f.tickets || 0],
        ["Advance tickets", f.advanceTickets ? money(f.advanceTickets) : "—"],
        ["FYC focus", f.fycFocus || "—"],
        ["Momentum", f.buzz || 0],
        ["Campaign spend", money(spend)],
        [
          "Lift per $100K",
          spend ? Math.round((100 * (f.buzz || 0)) / spend) : "—",
        ],
      ]) +
        (f.stage === "Scheduled"
          ? form(
              "spot",
              select("Activity", "kind", media) +
                select("Target", "target", AUDIENCES, filmAudience(f)) +
                select("FYC Focus (Awards campaign)", "fycFocus", FYC_FOCUSES) +
                field("Spend ($K, thousands)", "cost", 100, 10) +
                field(
                  "Weeks before opening",
                  "before",
                  Math.min(1, f.left - 1),
                  0,
                  f.left - 1,
                ),
              "Schedule",
              f.id,
            ) +
            "<p>Spend is committed now. Super Bowl ads require $500K in February (W06). Repeat placements lose impact. Opening-week ads have less time to reach viewers.</p>"
          : "") +
        table(
          "Activity|Date|Target|Spend|Reach|Expected lift|Timing|Reaction",
          (f.spots || []).map((x) => [
            x.kind + (x.fycFocus ? " (" + x.fycFocus + ")" : ""),
            when(x.week),
            x.target,
            money(x.paid ?? x.cost),
            x.reach,
            x.gain,
            x.timingNote || "Optimal window",
            x.response != null
              ? x.response +
                (x.trailerViews ? " · " + x.trailerViews + "M views" : "") +
                (x.socialEngagement ? " · Social " + x.socialEngagement : "")
              : "Pending",
          ]),
        ),
    );
  }
  function licensing() {
    const { view = "Offers", query = "", offset = 0 } = h.licenses || {};
    seedAcquiredLibraryOffers(s);
    const { groups, items, start } = licenseBook(s, view, query, offset);
    return panel(
      "Film Licensing",
      stats(Object.entries(groups).map(([key, rows]) => [key, rows.length])) +
        form(
          "licenseSearch",
          select("Show", "view", Object.keys(groups), view) +
            '<label>Title, buyer or rights<input type="search" name="query" value="' +
            esc(query) +
            '"></label>',
          "Apply",
        ) +
        "<p>Offers refresh twice yearly. Countering asks for 30% more and risks rejection. Royalties pay every four weeks on current rights value.</p>" +
        (items.length
          ? table(
              "Film|Rights|Buyer|Period|Upfront|Royalty|" +
                (view === "Offers" ? "Decision" : "Status"),
              items.map(({ f, x, i }) => [
                filmLink(f) + "<br>" + money(value(s, f)) + " estimate",
                esc(x.channel) + " · " + esc(x.region || "Global"),
                esc(x.buyer),
                view === "Offers"
                  ? x.duration + " wk"
                  : when(x.start) + " – " + when(x.end),
                money(x.upfront),
                x.royalty + "%",
                view === "Offers"
                  ? ["accept", "reject", ...(!x.countered ? ["counter"] : [])]
                      .map((a) =>
                        form(
                          a,
                          '<input type="hidden" name="index" value="' +
                            i +
                            '">',
                          a,
                          f.id,
                        ),
                      )
                      .join("")
                  : x.end <= s.week
                    ? "Expired"
                    : x.end - s.week + " wk left",
              ]),
            ) +
            (start ? btn("Previous", "licensePage", start - 20) : "") +
            " " +
            (start + 1) +
            "–" +
            (start + items.length) +
            " of " +
            groups[view].length +
            " " +
            (start + items.length < groups[view].length
              ? btn("Next", "licensePage", start + 20)
              : "")
          : "<p>No matching " + view.toLowerCase() + ".</p>"),
    );
  }
  function festivalsPage() {
    const year = s.year + Math.floor(s.week / 52);
    const openFests = festivals
      .map((row, i) => ({ row, i, meta: festivalCatalog[i] }))
      .filter(({ row }) => festivalOpenInYear(row[0], year));
    const festSort = FEST_CIRCUIT_SORT_KEYS.includes(h.festSort) ? h.festSort : "week";
    const festDir = h.festDir === "desc" ? "desc" : "asc";
    const chronologicalFests = sortFestivalCircuit(openFests, "week", "asc");
    const tableFests = sortFestivalCircuit(openFests, festSort, festDir);
    const listings = s.markets.filter((x) => s.week < x.end);
    const openListings = listings.filter((x) => !x.sold);
    const genres = [...new Set(listings.map((x) => x.genre).filter(Boolean))].sort();
    const festNames = [...new Set(listings.map((x) => x.label).filter(Boolean))].sort(
      (a, b) => festivalWeekOf(a) - festivalWeekOf(b) || a.localeCompare(b),
    );
    const weekOfYear = ((s.week % 52) + 52) % 52;
    const playerFilms = (s.films || []).filter((f) => f.company == null && !f.series);
    const premiereReports = s.films.flatMap((f) =>
      (f.reviews || []).map((x) => ({ film: f, line: x })),
    );
    const nextFestivalWeek = (festWeek) => {
      if (weekOfYear < festWeek) return s.week + (festWeek - weekOfYear);
      if (weekOfYear === festWeek) return s.week;
      return s.week + (52 - weekOfYear + festWeek);
    };
    const submissionDeadlineWeek = (festWeek) => {
      const festAbs = nextFestivalWeek(festWeek);
      return (s.week >= festAbs ? festAbs + 52 : festAbs) - 1;
    };
    const countdownLabel = (weeks) => {
      if (weeks <= 0) return "This week";
      if (weeks === 1) return "1 week left";
      return weeks + " weeks left";
    };
    const prestigeStars = (prestige) => {
      const n = Math.max(1, Math.min(5, Math.round((Number(prestige) || 50) / 20)));
      return "★".repeat(n) + "☆".repeat(5 - n);
    };
    const tierLabel = (tier) =>
      tier === "major" ? "Major" : tier === "mid" ? "Mid-size" : "Specialty";
    const statusClass = (status) => {
      if (status === "Award Winner") return "fest-status-winner";
      if (status === "Nominated" || status === "Selected") return "fest-status-selected";
      if (status === "Submitted") return "fest-status-submitted";
      if (status === "Not Selected") return "fest-status-declined";
      return "fest-status-open";
    };
    const circuitStatus = (label) => {
      if (playerFilms.some((f) => f.entry?.label === label)) return "Submitted";
      const premiered = playerFilms.filter((f) => f.premiere === label);
      if (premiered.some((f) => (f.honors || 0) > 0)) return "Award Winner";
      if (premiered.some((f) => (f.festivalReview || 0) >= 80)) return "Nominated";
      if (premiered.length) return "Selected";
      if (playerFilms.some((f) => (f.reviews || []).includes(label + " · declined"))) return "Not Selected";
      return "Submission Open";
    };
    const circuitTable = tableFests.length
      ? '<div class="scroll"><table data-fest-circuit><thead><tr>' +
        FEST_CIRCUIT_COLUMNS.map(([key, label]) => {
          const active = key === festSort;
          const aria = active ? (festDir === "desc" ? "descending" : "ascending") : "none";
          const ind = active
            ? ' <span class="fest-sort-ind" aria-hidden="true">' + (festDir === "desc" ? "▼" : "▲") + "</span>"
            : "";
          return (
            '<th scope="col" aria-sort="' +
            aria +
            '"><button type="button" class="fest-sort" data-action="festCircuitSort" data-id="' +
            key +
            '">' +
            label +
            ind +
            "</button></th>"
          );
        }).join("") +
        "</tr></thead><tbody>" +
        tableFests
          .map(({ row: [n, w, p, g, max] }) => {
            return (
              "<tr><td>" +
              esc(n) +
              "</td><td>" +
              (w + 1) +
              "</td><td>" +
              esc(g) +
              "</td><td>" +
              (Number.isFinite(max) ? money(max) : "Open") +
              "</td><td>" +
              money(Math.round(p / 4)) +
              " / " +
              money(p) +
              "</td></tr>"
            );
          })
          .join("") +
        "</tbody></table></div>"
      : "<p>No entries yet.</p>";
    const circuitCards = chronologicalFests.length
      ? '<div class="fest-circuit-grid" data-fest-circuit-cards>' +
        chronologicalFests
          .map(({ row: [n, w, p, g, max], meta }) => {
            const status = circuitStatus(n);
            const festAbs = nextFestivalWeek(w);
            const deadlineAbs = submissionDeadlineWeek(w);
            const weeksToFest = Math.max(0, festAbs - s.week);
            const weeksToDeadline = Math.max(0, deadlineAbs - s.week);
            const live = weekOfYear === w;
            return (
              '<article class="fest-circuit-card" data-fest-circuit-card="' +
              esc(n) +
              '">' +
              '<div class="fest-circuit-top">' +
              '<span class="fest-prestige" title="Prestige ' +
              p +
              '">' +
              prestigeStars(p) +
              " · " +
              p +
              "</span>" +
              '<span class="fest-tier">' +
              esc(tierLabel(meta?.tier)) +
              "</span>" +
              '<span class="fest-status ' +
              statusClass(status) +
              '">' +
              esc(status) +
              "</span>" +
              "</div>" +
              "<h4>" +
              esc(n) +
              "</h4>" +
              '<p class="fest-meta">' +
              esc(meta?.region || "International") +
              " · Prefers " +
              esc(g) +
              (meta?.founded ? " · Est. " + meta.founded : "") +
              "</p>" +
              '<dl class="fest-circuit-facts">' +
              "<div><dt>Festival dates</dt><dd>" +
              when(festAbs) +
              " · Week " +
              (w + 1) +
              (live ? " · In session" : "") +
              "</dd></div>" +
              "<div><dt>Submission deadline</dt><dd>" +
              when(deadlineAbs) +
              " · " +
              countdownLabel(weeksToDeadline) +
              "</dd></div>" +
              "<div><dt>Countdown</dt><dd>" +
              (live ? "Festival week" : countdownLabel(weeksToFest) + " until opening") +
              "</dd></div>" +
              "<div><dt>Jury prizes</dt><dd>Jury prize · Official selection</dd></div>" +
              "<div><dt>Budget ceiling</dt><dd>" +
              (Number.isFinite(max) ? money(max) : "Open") +
              "</dd></div>" +
              "<div><dt>Entry / attendance</dt><dd>" +
              money(Math.round(p / 4)) +
              " / " +
              money(p) +
              "</dd></div>" +
              "</dl>" +
              "</article>"
            );
          })
          .join("") +
        "</div>"
      : '<div class="fest-empty"><h4>No festivals on the calendar</h4><p>Festival dates appear here once the current year reaches each event’s founding. Check back as the calendar opens.</p></div>';
    const submitFilms = s.films.filter((f) => f.stage === "Marketing" && !f.series && !isFestivalAcquisition(f));
    const submitCards = submitFilms.length
      ? '<div class="fest-submit-grid">' +
        submitFilms
          .map((f) => {
            const indie = isEarlyIndieFilm(s, f) || f.indieEntry;
            const credit = filmmakerName(s, f);
            const status = f.entry
              ? "Submitted"
              : f.premiere
                ? (f.honors ? "Award Winner" : (f.festivalReview || 0) >= 80 ? "Nominated" : "Selected")
                : "Submission Open";
            return (
              '<article class="fest-submit-card" data-fest-submit="' +
              f.id +
              '">' +
              '<div class="fest-circuit-top"><span class="fest-status ' +
              statusClass(status) +
              '">' +
              esc(status) +
              "</span></div>" +
              "<h4>" +
              filmLink(f) +
              "</h4>" +
              '<p class="fest-meta">Submitted by ' +
              esc(credit) +
              (indie ? " · Independent filmmaker · " + esc(credit) : "") +
              " · " +
              esc(f.genre || "Film") +
              "</p>" +
              (f.entry
                ? '<p class="fest-awaiting">' +
                  esc(credit) +
                  " · Awaiting " +
                  esc(f.entry.label) +
                  "</p>"
                : !f.premiere
                  ? form(
                      "submit",
                      select(
                        "Submit to",
                        "fest",
                        chronologicalFests
                          .filter(({ row }) => row[4] >= f.budget)
                          .map(({ i, row }) => [i, row[0]]),
                      ),
                      "Enter festival",
                      f.id,
                    )
                  : f.offer && !f.original && !f.partner
                    ? btn("Take advance " + money(f.offer), "partner", f.id)
                    : '<p class="fest-meta">Premiered at ' + esc(f.premiere) + "</p>") +
              "</article>"
            );
          })
          .join("") +
        "</div>"
      : '<div class="fest-empty"><h4>No finished cuts ready</h4><p>Finish a film and move it into marketing, then submit it here before the festival begins. Festival credit goes to you as filmmaker.</p></div>';
    const priceBand = (p) =>
      p < 500 ? "u500" : p < 1500 ? "500to1500" : p < 4000 ? "1500to4000" : "4000plus";
    const budgetBand = (p) =>
      p < 1000 ? "u1m" : p < 5000 ? "1to5" : p < 15000 ? "5to15" : "15plus";
    const scoreBand = (n) => (n >= 85 ? "high" : n >= 70 ? "mid" : "low");
    const rightsBits = (pack) =>
      [
        pack.theatrical ? "Theatrical" : "No theatrical",
        pack.streaming ? "Streaming" : "No streaming",
        pack.home ? "Home entertainment" : "No home entertainment",
        pack.ownership ? "IP: sequels, remakes, TV, merchandise" : "No IP rights",
        pack.territories?.domestic && pack.territories?.international
          ? "Worldwide"
          : pack.territories?.domestic
            ? "Domestic"
            : "International",
      ].join(" · ");
    const outlookLabel = (x) => {
      const pot = x.potential || 0;
      if (pot >= 85) return "Strong audience outlook";
      if (pot >= 70) return "Solid commercial outlook";
      if ((x.review || 0) >= 80) return "Critics-first outlook";
      return "Specialist / niche outlook";
    };
    const card = (x) => {
      const rights = x.availableRights || ["Worldwide theatrical", "Full film ownership"];
      const cheapest = Math.min(...rights.map((r) => askingPriceFor(x, r)));
      const actors = castEntries(x);
      const shown = actors.slice(0, 3).map((e) => person(e.id));
      const search = [x.title, x.seller, x.label, x.genre, x.origin, ...(x.availableRights || [])]
        .join(" ")
        .toLowerCase();
      const festMeta = festivalCatalog.find((f) => f.label === x.label);
      return (
        '<article class="fest-card" data-fest-item data-search="' +
        esc(search) +
        '" data-festival="' +
        esc(x.label) +
        '" data-genre="' +
        esc(x.genre) +
        '" data-price="' +
        priceBand(x.price) +
        '" data-priceval="' +
        x.price +
        '" data-budget="' +
        budgetBand(x.budget) +
        '" data-review="' +
        scoreBand(x.review) +
        '" data-potential="' +
        scoreBand(x.potential) +
        '" data-honors="' +
        (x.honors ? "1" : "0") +
        '" data-rights="|' +
        esc(rights.join("|")) +
        '|" data-deadline="' +
        x.end +
        '" data-affordable="' +
        (!x.sold && cheapest <= s.cash ? "1" : "0") +
        '" data-sold="' +
        (x.sold ? "1" : "0") +
        '">' +
        '<div class="fest-card-head"><h4>' +
        label(x) +
        "</h4><span>" +
        (x.sold ? esc(x.sold) : "Until " + when(x.end)) +
        "</span></div>" +
        '<p class="fest-meta">' +
        esc(x.seller) +
        " · " +
        esc(x.label) +
        " · " +
        esc(x.genre) +
        (x.origin ? " · " + esc(x.origin) : "") +
        (festMeta ? " · Prestige " + festMeta.prestige : "") +
        "</p>" +
        "<p>Directed by " +
        person(x.cast[0]) +
        (x.coDirector != null ? " &amp; " + person(x.coDirector) : "") +
        " · " +
        shown.join(", ") +
        (actors.length > 3 ? " +" + (actors.length - 3) + " more" : "") +
        "</p>" +
        stats([
          ["Asking price", money(x.price)],
          ["Budget", money(x.budget)],
          ["Reviews", x.review],
          ["Prizes", x.honors || 0],
          ["Potential", x.potential],
        ]) +
        '<p class="fest-rights">Available: ' +
        esc(rights.join(" · ")) +
        "</p>" +
        '<div class="fest-card-actions">' +
        btn("View details", "festAcqOpen", x.id, "fest-inspect") +
        (!x.sold
          ? form(
              "acquire",
              select(
                "Rights",
                "rights",
                rights.map((r) => [r, r + " · " + money(askingPriceFor(x, r))]),
              ),
              "Acquire",
              x.id,
            )
          : "<p>Sold to " + esc(x.sold) + "</p>") +
        "</div></article>"
      );
    };
    const detailId = h.festAcqDetailId != null && h.festAcqDetailId !== "" ? Number(h.festAcqDetailId) : null;
    const detailListing = detailId != null ? (s.markets || []).find((m) => m.id === detailId) : null;
    const acquisitionDetail = () => {
      if (!detailListing) {
        return (
          '<div class="fest-acq-detail" data-fest-acq-detail>' +
          '<div class="fest-acq-toolbar">' +
          btn("← Back to Acquisitions Market", "festAcqClose", "", "gold") +
          "</div>" +
          '<div class="fest-empty"><h4>This title is no longer on the market</h4><p>Return to the acquisitions list to review films still available this week.</p></div>' +
          "</div>"
        );
      }
      const x = detailListing;
      const rights = x.availableRights || ["Worldwide theatrical", "Full film ownership"];
      const festMeta = festivalCatalog.find((f) => f.label === x.label) || {};
      const open = !x.sold && s.week < x.end;
      return (
        '<div class="fest-acq-detail" data-fest-acq-detail="' +
        x.id +
        '">' +
        '<div class="fest-acq-toolbar">' +
        btn("← Back to Acquisitions Market", "festAcqClose", "", "") +
        '<span class="fest-status ' +
        (open ? "fest-status-open" : "fest-status-declined") +
        '">' +
        (x.sold ? "Sold" : open ? "Available" : "Closed") +
        "</span>" +
        "</div>" +
        '<div class="fest-acq-hero">' +
        "<h3>" +
        esc(x.title) +
        "</h3>" +
        '<p class="fest-meta">' +
        esc(x.genre) +
        " · " +
        esc(x.seller) +
        " · " +
        esc(x.label) +
        (x.origin ? " · " + esc(x.origin) : "") +
        "</p>" +
        "</div>" +
        '<section class="fest-acq-section"><h4>Synopsis</h4><p>' +
        esc(listingPremise(x)) +
        "</p></section>" +
        '<section class="fest-acq-section"><h4>Director, cast, and talent</h4>' +
        stats([
          ["Director", person(x.cast?.[0]) + (x.coDirector != null ? " & " + person(x.coDirector) : "")],
          ["Writer", person(x.writer)],
          ["Lead", person(x.cast?.[1])],
          ["Supporting", person(x.cast?.[2])],
        ]) +
        "</section>" +
        '<section class="fest-acq-section"><h4>Festival and prestige</h4>' +
        stats([
          ["Festival", esc(x.label)],
          ["Prestige", (festMeta.prestige != null ? festMeta.prestige : "—") + (festMeta.tier ? " · " + tierLabel(festMeta.tier) : "")],
          ["Stars", prestigeStars(festMeta.prestige || 50)],
          ["Buzz", x.festival || 0],
        ]) +
        "</section>" +
        '<section class="fest-acq-section"><h4>Critic and festival honors</h4>' +
        stats([
          ["Festival review", x.review],
          ["Prizes", x.honors ? "Jury prize" : "No prize yet"],
          ["Quality", x.quality],
          ["Audience", esc(x.audience || "General")],
        ]) +
        "</section>" +
        '<section class="fest-acq-section"><h4>Budget and asking price</h4>' +
        stats([
          ["Production budget", money(x.budget)],
          ["Base asking price", money(x.price)],
          ["Offer closes", when(x.end)],
          ["Rating", esc(x.rating || "PG-13")],
        ]) +
        "</section>" +
        '<section class="fest-acq-section"><h4>Available rights packages</h4>' +
        '<div class="fest-rights-grid">' +
        rights
          .map((name) => {
            const pack = rightsPackage(name);
            return (
              '<article class="fest-rights-card">' +
              "<h5>" +
              esc(name) +
              "</h5>" +
              "<strong>" +
              money(askingPriceFor(x, name)) +
              "</strong>" +
              '<p class="fest-meta">' +
              esc(rightsBits(pack)) +
              "</p>" +
              "<p>Producer share " +
              Math.round((pack.producerShare || 0) * 100) +
              "% · Marketing " +
              Math.round((pack.marketingFactor || 0) * 100) +
              "% of price</p>" +
              "</article>"
            );
          })
          .join("") +
        "</div></section>" +
        '<section class="fest-acq-section"><h4>Projected outlook</h4>' +
        stats([
          ["Commercial potential", x.potential],
          ["Outlook", outlookLabel(x)],
          ["Profile", esc(x.profile || "standard")],
          ["Critics", x.review],
        ]) +
        "<p>" +
        esc(outlookLabel(x)) +
        ". Festival reception and prize heat are already reflected in the asking price.</p>" +
        "</section>" +
        (open
          ? '<section class="fest-acq-section fest-acq-buy"><h4>Acquire this film</h4>' +
            form(
              "acquire",
              select(
                "Rights",
                "rights",
                rights.map((r) => [r, r + " · " + money(askingPriceFor(x, r))]),
              ),
              "Acquire",
              x.id,
            ) +
            "</section>"
          : "<p>Sold to " + esc(x.sold || "another buyer") + "</p>") +
        "</div>"
      );
    };
    const auctionOpen = indieAuctionIsActive(s);
    const auctionFilms = openIndieAuctions(s);
    const soldFilms = (s.films || []).filter((f) => f.indieSale);
    const festSubTab = ["circuit", "market", "auction"].includes(h.festSubTab)
      ? h.festSubTab
      : "circuit";
    const tabBadge = (n) => ' <span class="fest-tab-badge">' + n + "</span>";
    const tabBar =
      '<div class="sub-tabs fest-sub-tabs" role="tablist" aria-label="Film festival views">' +
      [
        ["circuit", "Festival Circuit", openFests.length],
        ["market", "Acquisitions Market", openListings.length],
        ["auction", "Indie Auction", auctionFilms.length],
      ]
        .map(
          ([id, name, count]) =>
            '<button type="button" role="tab" aria-selected="' +
            (festSubTab === id) +
            '" class="' +
            (festSubTab === id ? "selected" : "") +
            '" data-action="festSubTab" data-id="' +
            id +
            '">' +
            name +
            tabBadge(count) +
            "</button>",
        )
        .join("") +
      "</div>";
    const circuitBody =
      panel(
        "Festival Circuit",
        '<p class="panel-lead">Upcoming and active festivals, submission deadlines, and jury prizes. Submit a finished cut before the festival begins. Festival credit goes to you as filmmaker. Selection commits the attendance fee. An advance gives the distributor 25% of initial receipts.</p>' +
          circuitCards +
          '<details class="fest-compare"><summary>Compare festivals</summary>' +
          circuitTable +
          "</details>" +
          "<h4>Submit a film</h4>" +
          submitCards,
      ) +
      panel(
        "Premiere reports",
        premiereReports.length
          ? lines(
              premiereReports.map(
                ({ film, line }) =>
                  filmTitle(film) +
                  " · " +
                  esc(isFestivalAcquisition(film) ? s.studio || "Studio" : filmmakerName(s, film)) +
                  " · " +
                  esc(line),
              ),
            )
          : '<div class="fest-empty"><h4>No premiere reports yet</h4><p>Reviews, selections, and jury prizes appear here after a festival screening.</p></div>',
      );
    const marketList =
      '<div data-fest-market>' +
      "<p>Buy theatrical, streaming, or home-entertainment rights, or full ownership when a seller offers it. Distribution rights do not include sequels, remakes, television adaptations, or merchandise. Open a title to review the full acquisition file before you bid.</p>" +
      '<div class="fest-tools">' +
      '<label class="fest-search">Search<input type="search" data-fest-search placeholder="Title, seller, festival, or genre"></label>' +
      '<label>Festival<select data-fest-filter="festival"><option value="">All festivals</option>' +
      festNames.map((n) => '<option value="' + esc(n) + '">' + esc(n) + "</option>").join("") +
      "</select></label>" +
      '<label>Genre<select data-fest-filter="genre"><option value="">All genres</option>' +
      genres.map((n) => '<option value="' + esc(n) + '">' + esc(n) + "</option>").join("") +
      "</select></label>" +
      '<label>Acquisition price<select data-fest-filter="price"><option value="">Any price</option><option value="u500">Under $500K</option><option value="500to1500">$500K–$1.5M</option><option value="1500to4000">$1.5M–$4M</option><option value="4000plus">$4M+</option></select></label>' +
      '<label>Production budget<select data-fest-filter="budget"><option value="">Any budget</option><option value="u1m">Under $1M</option><option value="1to5">$1M–$5M</option><option value="5to15">$5M–$15M</option><option value="15plus">$15M+</option></select></label>' +
      '<label>Critical reception<select data-fest-filter="review"><option value="">Any reviews</option><option value="high">85+</option><option value="mid">70–84</option><option value="low">Under 70</option></select></label>' +
      '<label>Commercial potential<select data-fest-filter="potential"><option value="">Any potential</option><option value="high">85+</option><option value="mid">70–84</option><option value="low">Under 70</option></select></label>' +
      '<label>Awards and prizes<select data-fest-filter="honors"><option value="">All titles</option><option value="1">Prize winners</option><option value="0">No prize yet</option></select></label>' +
      '<label>Available rights<select data-fest-filter="rights"><option value="">Any rights</option>' +
      RIGHTS_LABELS.map((r) => '<option value="' + esc(r) + '">' + esc(r) + "</option>").join("") +
      "</select></label>" +
      '<label>Deadline<select data-fest-filter="deadline"><option value="">Any deadline</option><option value="soon">Closes this week</option><option value="open">Still open</option></select></label>' +
      '<label class="fest-afford"><input type="checkbox" data-fest-affordable> Affordable opportunities</label>' +
      "</div>" +
      '<p class="fest-pageinfo" data-fest-pageinfo></p>' +
      '<div class="fest-grid" data-fest-grid>' +
      listings.map(card).join("") +
      "</div>" +
      '<p data-fest-empty hidden>No films match these filters.</p>' +
      '<div class="fest-pager"><button type="button" data-fest-page="prev">Previous</button><button type="button" data-fest-page="next">Next</button></div>' +
      (listings.length
        ? ""
        : '<div class="fest-empty"><h4>No acquisition titles this week</h4><p>Festival markets open when a festival begins. Advance the calendar or check back after the next premiere week.</p></div>') +
      "</div>";
    const marketBody = panel(
      "Festival market",
      detailId != null ? acquisitionDetail() : marketList,
    );
    const splitNote = (amount) => {
      const split = splitSaleProceeds(amount);
      return (
        "<span>Studio " +
        money(split.studioShare) +
        " (90%)</span><span>President " +
        money(split.presidentShare) +
        " (10%)</span>"
      );
    };
    const auctionBody = panel(
      "Indie Auction",
      "<p>After an independent film premieres, studios bid for full film rights. Choose a cash buyout, or a smaller cash payment plus 8–14% of later receipts. Sale proceeds split 90% to the studio and 10% to the filmmaker. You can also keep the film and release it yourself.</p>" +
        (auctionFilms.length
          ? auctionFilms
              .map((f) => {
                const bids = f.indieAuction?.bids || [];
                const weeksLeft = Math.max(0, (f.indieAuction.closesWeek || s.week) - s.week);
                const topCash = bids.reduce((max, bid) => Math.max(max, Number(bid.upfront) || 0), 0);
                return (
                  '<article class="fest-auction-card" data-indie-auction="' +
                  f.id +
                  '"><div class="fest-card-head"><h4>' +
                  filmTitle(f) +
                  '</h4><span class="fest-status fest-status-submitted">Auction open · ' +
                  countdownLabel(weeksLeft) +
                  "</span></div>" +
                  '<p class="fest-meta">' +
                  esc(filmmakerName(s, f)) +
                  " · " +
                  esc(f.premiere || f.indieAuction.festival || "Festival") +
                  (f.festivalReview != null ? " · " + f.festivalReview + "/100" : "") +
                  (f.honors ? " · Jury prize" : "") +
                  " · Window closes " +
                  when(f.indieAuction.closesWeek) +
                  "</p>" +
                  '<div class="fest-bid-grid">' +
                  bids
                    .map((bid) => {
                      const company = resolveBuyer(s, bid.company);
                      const initials = String(bid.studio || "Studio")
                        .split(/\s+/)
                        .map((w) => w[0])
                        .join("")
                        .slice(0, 3)
                        .toUpperCase();
                      const isTopCash = bids.length > 1 && (Number(bid.upfront) || 0) === topCash;
                      return (
                        '<article class="fest-bid-card' +
                        (isTopCash ? " fest-bid-card-top" : "") +
                        '" data-indie-bid="' +
                        bid.company +
                        '">' +
                        '<div class="fest-studio-head">' +
                        '<span class="fest-studio-badge" aria-hidden="true">' +
                        esc(initials) +
                        "</span>" +
                        '<div class="fest-studio-id"><strong>' +
                        esc(bid.studio) +
                        "</strong>" +
                        '<p class="fest-meta">' +
                        (company?.prestige != null ? "Studio prestige " + company.prestige : "Competing studio") +
                        "</p></div>" +
                        (isTopCash ? '<span class="fest-top-cash">Top cash offer</span>' : "") +
                        "</div>" +
                        '<div class="fest-deal-grid">' +
                        '<div class="fest-deal">' +
                        "<h5>Upfront cash</h5>" +
                        "<strong>" +
                        money(bid.upfront) +
                        "</strong>" +
                        '<p class="fest-split">' +
                        splitNote(bid.upfront) +
                        "</p>" +
                        '<form data-action="indieAuctionAccept" data-id="' +
                        f.id +
                        '">' +
                        '<input type="hidden" name="company" value="' +
                        bid.company +
                        '">' +
                        '<input type="hidden" name="deal" value="upfront">' +
                        '<button type="submit" class="gold">Accept ' +
                        money(bid.upfront) +
                        " cash</button></form></div>" +
                        '<div class="fest-deal">' +
                        "<h5>Upfront + royalty</h5>" +
                        "<strong>" +
                        money(bid.royaltyUpfront) +
                        " + " +
                        bid.royaltyPct +
                        "% royalty</strong>" +
                        '<p class="fest-split">' +
                        splitNote(bid.royaltyUpfront) +
                        "</p>" +
                        '<p class="fest-meta">Future royalties also split 90% studio / 10% president.</p>' +
                        '<form data-action="indieAuctionAccept" data-id="' +
                        f.id +
                        '">' +
                        '<input type="hidden" name="company" value="' +
                        bid.company +
                        '">' +
                        '<input type="hidden" name="deal" value="royalty">' +
                        "<button type=\"submit\">Accept " +
                        money(bid.royaltyUpfront) +
                        " + " +
                        bid.royaltyPct +
                        "%</button></form></div></div></article>"
                      );
                    })
                    .join("") +
                  "</div>" +
                  '<div class="fest-auction-keep">' +
                  btn("Keep the film", "indieAuctionDecline", f.id, "gold") +
                  "</div></article>"
                );
              })
              .join("")
          : '<div class="fest-empty"><h4>No auctions open</h4><p>Indie Auction opens after a selected independent film premieres at a festival. Submit an early independent film, wait for selection, then compare studio offers here.</p></div>') +
        (soldFilms.length
          ? "<h4>Sold films</h4>" +
            soldFilms
              .map(
                (f) =>
                  '<div class="line">' +
                  filmTitle(f) +
                  " · sold to " +
                  esc(f.indieSale.buyer) +
                  " · " +
                  money(f.indieSale.upfront) +
                  (f.indieSale.royaltyPct ? " + " + f.indieSale.royaltyPct + "% royalty" : " cash buyout") +
                  " · studio " +
                  money(f.indieSale.studioShare) +
                  " / president " +
                  money(f.indieSale.presidentShare) +
                  (f.buyerReleaseWeek != null ? " · release " + when(f.buyerReleaseWeek) : "") +
                  "</div>",
              )
              .join("")
          : ""),
    );
    if (festSubTab === "market") return tabBar + marketBody;
    if (festSubTab === "auction") return tabBar + auctionBody;
    return tabBar + circuitBody;
  }
  function awards() {
    const films = new Map(all(s).map((f) => [f.id, f]));
    function nominee(id, cat, personId) {
      const f = films.get(id);
      const pid = personId !== undefined ? personId : credit(f, cat);
      const co =
        cat.includes("Director") && f?.coDirector != null && f.coDirector !== pid
          ? " & " + person(f.coDirector)
          : "";
      return (
        (pid != null ? person(pid) + co + " · " : "") +
        filmTitle(f) +
        " (" +
        esc(studio(s, f)) +
        ")"
      );
    }
    return (
      panel(
        "For your consideration",
        "<p>Enter this year’s releases by week 52. Campaign visibility helps with voters. The Academy requires a theatrical run.</p>" +
          s.films
            .filter(
              (x) =>
                !x.indieSale &&
                x.release <= s.week &&
                Math.floor(x.release / 52) === Math.floor(s.week / 52),
            )
            .map(
              (f) =>
                filmLink(f) +
                (f.entered
                  ? "Entered"
                  : form(
                      "consider",
                      field(
                        "Screenings & interviews ($K, thousands)",
                        "cost",
                        100,
                        0,
                      ) +
                        select("Campaign focus", "fycFocus", FYC_FOCUSES),
                      "Submit for awards",
                      f.id,
                    )),
            )
            .join(""),
      ) +
      s.ceremonies
        .map((c, i) =>
          block(
            when(c.week) + " · " + c.label + (c.involved ? " ★" : ""),
            '<div class="gala">' +
              (c.week > s.week
                ? "Nominees announced"
                : (!c.attended
                    ? btn("Attend", "attend", i)
                    : btn("Reveal next category", "reveal", i)) +
                  btn("Full results", "results", i)) +
              c.categories
                .map(
                  (x, j) =>
                    "<h3>" +
                    x.cat +
                    "</h3>" +
                    lines(
                      x.nominees.map((id, idx) =>
                        nominee(id, x.cat, x.nomineePeople?.[idx]),
                      ),
                    ) +
                    (j < c.visible
                      ? "<strong>✦ " +
                        nominee(x.winner, x.cat, x.winnerPerson) +
                        "</strong>"
                      : ""),
                )
                .join("") +
              "</div>",
          ),
        )
        .reverse()
        .join("")
    );
  }
  function events() {
    const season = conventionSeason(s);
    const event =
      season.find((x) => x.week === h.filters.eventWeek) ?? season[0];
    const { week, name, entry, done } = event;
    const live = week === s.week;
    const draft = s.conventionDrafts?.[week];
    const tabs = season
      .map(
        (
          x,
        ) => `<button type="button" data-action="chooseConvention" data-id="${x.week}" aria-pressed="${x === event}">
    <small>${x.done ? "Presented" : x.week === s.week ? "This week" : "In " + (x.week - s.week) + " weeks"}${s.conventionDrafts?.[x.week] ? " · Draft" : ""}</small>
    <strong>${x.name}</strong>${when(x.week)}</button>`,
      )
      .join("");
    const plans = s.plans.filter((r) => !r.closed);
    const projects = plans
      .map(
        (
          r,
        ) => `<label><input type="checkbox" name="p${r.id}" ${draft?.projects.includes(r.id) ? "checked" : ""}><span><strong>${esc(r.title)}</strong>
    ${esc(r.arc)} · ${esc(r.status)} · ${when(r.due)}${r.due <= week ? " · Target due by event" : ""}</span></label>`,
      )
      .join("");
    const hints = [
      "Announce your slate",
      "Introduce story arcs",
      "Signed cast",
      "Signed cast",
      "Photography complete",
      "Photography complete",
      "Signed cast",
      "Share key art",
      "Future release target",
      "Spotlight the studio",
      "Unveil shared universe",
      "Announce full phase slate",
      "Reveal crossover event",
      "Secret project surprise hype",
      "Conclude a saga",
      "Announce universe reboot",
      "Update public roadmap",
    ];
    const phaseOpts = [
      ["", "Individual selections only"],
      ...(s.universes || []).flatMap((u) =>
        allPhases(u).map(({ phase, saga }) => [
          phase.id,
          u.title + " · " + (saga ? saga.title + " / " : "") + phase.title,
        ]),
      ),
    ];
    const uniOpts = [
      ["", "None"],
      ...(s.universes || []).map((u) => [u.id, u.title]),
    ];
    const acts = activities
      .map(
        (x, i) =>
          `<label><input type="checkbox" name="a${i}" ${draft?.acts.includes(x) ? "checked" : ""}><span><strong>${x}</strong>${hints[i]}</span></label>`,
      )
      .join("");
    const setup = `<p>${money(s.rules?.freeAds ? 0 : entry)} entry · ${money(s.rules?.freeAds ? 0 : 25)} per activity. ${name === "CinemaCon" ? "Exhibitor response affects theatrical distribution." : "Audience and press reactions affect buzz and recognition."}</p>
    <p>${live ? "Present once this week. Selected projects become public." : "Save a draft now and return during event week to present. No funds are reserved."}</p>
    ${draft ? "<p>Draft saved" + (draft.projects.some((id) => !plans.some((r) => r.id === id)) ? " · Some projects are no longer available" : "") + "</p>" : ""}`;
    const editor = `<form class="con-editor" data-action="${live ? "present" : "saveConvention"}">
    <input type="hidden" name="eventWeek" value="${week}"><div><h4>1 · Choose projects, phase or universe</h4>${select("Reveal entire phase (optional)", "phaseId", phaseOpts)}${select("Reveal entire shared universe (optional)", "universeId", uniOpts)}<label>Filter by title or arc<input type="search" data-project-search></label>
    <div class="con-projects">${projects}</div><p hidden data-no-projects>No matching projects</p></div>
    <div><h4>2 · Plan the program</h4><div class="con-acts">${acts}</div></div>
    <output aria-live="polite"></output>
    <button class="gold">${live ? "Present at " + name : "Save draft"}</button>
    </form>`;
    const history = [...s.presentations].reverse();
    const index = Math.min(
      h.filters.conHistory || 0,
      Math.max(0, history.length - 1),
    );
    const x = history[index];
    return (
      panel("Convention season", '<div class="con-season">' + tabs + "</div>") +
      (done
        ? panel(
            name,
            "Presented this week. Choose another event to plan your next appearance.",
          )
        : panel(
            name + " · " + when(week),
            setup +
              (plans.length
                ? editor
                : "<p>Add an open roadmap project to build your lineup.</p>") +
              go(16),
          )) +
      (h.getSlateBuilder
        ? slateBuilderPanel(s, event, h.getSlateBuilder(event), { panel, select, btn, esc })
        : "") +
      slateArchiveSection(s, { panel, table, btn, esc }, { title: "Convention Visual Slate Archives" }) +
      (x
        ? panel(
            "Presentation history · " + (index + 1) + " of " + history.length,
            (index ? btn("Newer", "conHistory", index - 1) : "") +
              (index + 1 < history.length
                ? btn("Older", "conHistory", index + 1)
                : "") +
              (x.slatePresentationId
                ? " " + btn("Replay Visual Slate", "slateReplayArchive", x.slatePresentationId, "gold")
                : "") +
              '<div class="gala"><strong>' +
              x.label +
              " · " +
              when(x.week) +
              "</strong><p>" +
              esc(x.titles.join(" · ")) +
              "</p>" +
              x.acts.join(" · ") +
              stats([
                ["Audience", x.reaction],
                ["Press", x.media],
                ["Cost", money(x.cost)],
              ]) +
              (Array.isArray(x.perFilmReactions) && x.perFilmReactions.length
                ? table(
                    "Project|Reaction|Buzz gain|Sentiment|Type",
                    x.perFilmReactions.map((pf) => [
                      esc(pf.title),
                      pf.reaction + "/100",
                      (pf.buzzGain >= 0 ? "+" : "") + pf.buzzGain,
                      esc(pf.sentiment),
                      pf.surprise ? "Surprise reveal!" : "Scheduled",
                    ]),
                  )
                : "") +
              "</div>",
          )
        : "")
    );
  }
  function roadmap() {
    const brands = brandOptions(s),
      people = s.characters.map((c) => [c.id, c.name]),
      universes = s.universes || [],
      actors = s.people
        .filter((p) => p.role === "Actor" && !p.retired)
        .map((p) => [p.id, p.name]);
    const uniOpts = [["", "None / Inherit"], ...universes.map((u) => [u.id, u.title])];
    const phaseOpts = [
      ["", "No phase"],
      ...universes.flatMap((u) =>
        allPhases(u).map(({ phase, saga }) => [
          phase.id,
          u.title + " · " + (saga ? saga.title + " / " : "") + phase.title,
        ]),
      ),
    ];
    const scopeOpts = [
      ["all", "Studio-wide master roadmap"],
      ...universes.map((u) => ["u:" + u.id, "Universe · " + u.title]),
      ...universes.flatMap((u) =>
        (u.sagas || []).map((sg) => ["s:" + sg.id, "Saga · " + u.title + " / " + sg.title]),
      ),
      ...universes.flatMap((u) =>
        allPhases(u).map(({ phase }) => ["p:" + phase.id, "Phase · " + u.title + " / " + phase.title]),
      ),
      ...listedBrands(s).map((b) => ["b:" + b.id, "Franchise · " + b.title]),
    ];
    const curScope = h.filters.roadmapScope || "all";
    const curView = h.filters.roadmapView || "timeline";
    const matchesScope = (r) => {
      if (curScope === "all") return true;
      if (curScope.startsWith("u:")) return planUniverse(s, r) === +curScope.slice(2);
      if (curScope.startsWith("s:")) return r.sagaId === +curScope.slice(2);
      if (curScope.startsWith("p:")) return r.phaseId === +curScope.slice(2);
      if (curScope.startsWith("b:"))
        return r.brand === +curScope.slice(2) || (r.participatingBrands || []).includes(+curScope.slice(2));
      return true;
    };
    const open = s.plans.filter((r) => !r.closed);
    const filteredPlans = s.plans.filter(matchesScope);
    const unlinked = s.films.filter(
      (f) =>
        !f.distributionOnly &&
        f.stage !== "Cancelled" &&
        !s.plans.some((p) => p.film === f.id),
    );
    const released = unlinked
      .filter((f) => f.release && f.release <= s.week)
      .sort((a, b) => b.release - a.release);
    const overdue = open.filter((r) => r.due < s.week);
    const renderPlanCard = (r, i) => {
      const film = s.films.find((x) => x.id === r.film);
      const u = getUniverse(s, planUniverse(s, r));
      const phInfo = u && r.phaseId != null ? getPhase(u, r.phaseId) : null;
      const primaryTitle = r.brand != null ? s.brands[r.brand]?.title : "Standalone";
      const partTitles = (r.participatingBrands || [])
        .map((id) => s.brands[id]?.title)
        .filter(Boolean);
      const chars = s.characters
        .filter((c) => c.parts.some((p) => p.plan === r.id && !p.cancelled))
        .map((c) => c.name);
      const talentNames = film?.cast
        ? film.cast.map((id) => (id === "PLAYER" ? s.producer || "President" : s.people[id]?.name)).filter(Boolean)
        : [];
      const linkable = unlinked.filter((x) => {
        if (x.release) return false;
        const ids = new Set(x.brands);
        if (r.brand != null) ids.add(r.brand);
        return r.kind === "Crossover" ? ids.size >= 2 : ids.size <= 1;
      });
      const releasedMatch = released.filter(
        (x) => !!x.series === (r.format === "Series"),
      );
      const announcementLabel = r.public
        ? "Publicly announced"
        : r.secret
          ? "Internal · Secret project"
          : "Internal studio plan";
      return (
        '<div class="plan-card">' +
        "<strong>" +
        esc(r.title) +
        "</strong> · " +
        esc(primaryTitle) +
        (partTitles.length ? " (+" + esc(partTitles.join(", ")) + ")" : "") +
        (u ? " · " + esc(u.title) : "") +
        (phInfo
          ? " · " +
            (phInfo.saga ? esc(phInfo.saga.title) + " / " : "") +
            esc(phInfo.phase.title)
          : "") +
        "<br><small>" +
        esc(r.kind) +
        " · " +
        esc(r.format || "Feature") +
        " · Target " +
        when(r.due) +
        " · " +
        esc(r.status) +
        " · " +
        esc(announcementLabel) +
        " · Budget " +
        (film ? money(film.budget) + " / Spent " + money(film.cost) : "$0 (Conceptual)") +
        (talentNames.length ? " · Talent: " + esc(talentNames.join(", ")) : "") +
        (chars.length ? " · Characters: " + esc(chars.join(", ")) : "") +
        (r.buzz ? " · Buzz " + r.buzz : "") +
        "</small>" +
        (film ? " " + filmLink(film) : "") +
        "<details><summary>Manage entry</summary>" +
        form(
          "editPlan",
          field("Title", "title", r.title) +
            select("Primary franchise", "brand", [["", "Standalone"], ...brandOptions(s, r.brand)], r.brand ?? "") +
            select("Shared universe", "universe", uniOpts, r.universe ?? "") +
            select("Phase", "phaseId", phaseOpts, r.phaseId ?? "") +
            select("Grouping", "group", groups, r.group) +
            optField("Story arc", "arc", r.arc),
          "Save edits",
          r.id,
        ) +
        btn("Delete from roadmap", "deletePlan", r.id) +
        (i + 1 < s.plans.length ? btn("Move down", "downPlan", r.id) : "") +
        (r.historical ? btn("Unlink release", "detachHistory", r.id) : "") +
        (i ? btn("Move up", "move", r.id) : "") +
        (!r.closed
          ? (!r.public ? btn("Announce publicly", "announce", r.id) : "") +
            form(
              "revisePlan",
              field(
                "New target in weeks",
                "wait",
                Math.max(1, r.due - s.week),
                1,
                1040,
              ),
              "Reschedule",
              r.id,
            ) +
            (!r.film
              ? btn("Cancel plan", "shelve", r.id) +
                (linkable.length
                  ? form(
                      "link",
                      select(
                        "Link active production",
                        "film",
                        linkable.map((x) => [x.id, x.title + " · " + x.stage]),
                      ),
                      "Link production",
                      r.id,
                    )
                  : "") +
                (releasedMatch.length
                  ? form(
                      "attachHistory",
                      select(
                        "Link released film",
                        "film",
                        releasedMatch.map((x) => [
                          x.id,
                          x.title + " · " + when(x.release),
                        ]),
                      ),
                      "Attach release",
                      r.id,
                    )
                  : "")
              : "")
          : "") +
        "</details></div>"
      );
    };
    const timelineList = [...filteredPlans]
      .sort((a, b) => a.due - b.due)
      .map((r) => renderPlanCard(r, s.plans.indexOf(r)))
      .join("");
    const hierarchyHtml = (() => {
      const blocks = [];
      for (const u of universes) {
        const uPlans = filteredPlans.filter((r) => planUniverse(s, r) === u.id);
        if (!uPlans.length) continue;
        let inner = "";
        for (const sg of u.sagas || []) {
          const sgPhases = sg.phases || [];
          const sgItems = uPlans.filter((r) => r.sagaId === sg.id);
          if (!sgItems.length) continue;
          inner += "<h4>Saga: " + esc(sg.title) + " (" + esc(sg.status) + ")</h4>";
          for (const ph of sgPhases) {
            const phItems = sgItems
              .filter((r) => r.phaseId === ph.id)
              .sort((a, b) => a.due - b.due);
            if (!phItems.length) continue;
            inner +=
              "<h5>" +
              esc(ph.title) +
              " (" +
              esc(ph.status) +
              ")</h5>" +
              phItems.map((r) => renderPlanCard(r, s.plans.indexOf(r))).join("");
          }
          const unphasedSg = sgItems.filter((r) => r.phaseId == null);
          if (unphasedSg.length)
            inner += unphasedSg.map((r) => renderPlanCard(r, s.plans.indexOf(r))).join("");
        }
        for (const ph of u.phases || []) {
          const phItems = uPlans
            .filter((r) => r.phaseId === ph.id)
            .sort((a, b) => a.due - b.due);
          if (!phItems.length) continue;
          inner +=
            "<h4>" +
            esc(ph.title) +
            " (" +
            esc(ph.status) +
            ")</h4>" +
            phItems.map((r) => renderPlanCard(r, s.plans.indexOf(r))).join("");
        }
        const unassignedU = uPlans.filter((r) => r.sagaId == null && r.phaseId == null);
        if (unassignedU.length) {
          inner +=
            "<h4>Unassigned in " +
            esc(u.title) +
            "</h4>" +
            unassignedU.map((r) => renderPlanCard(r, s.plans.indexOf(r))).join("");
        }
        blocks.push(panel("Universe · " + esc(u.title), inner));
      }
      const nonUni = filteredPlans
        .filter((r) => planUniverse(s, r) == null)
        .sort((a, b) => a.due - b.due);
      if (nonUni.length) {
        blocks.push(
          panel(
            "Standalone Franchises & Titles",
            nonUni.map((r) => renderPlanCard(r, s.plans.indexOf(r))).join(""),
          ),
        );
      }
      return blocks.join("") || "<p>No roadmap entries match this filter.</p>";
    })();
    return (
      panel(
        "Master Development Roadmap",
        stats([
          ["Open", open.length],
          ["Conceptual (unfunded)", open.filter((r) => !r.film).length],
          ["Public", open.filter((r) => r.public).length],
          ["Internal", open.filter((r) => !r.public).length],
          ["Overdue", overdue.length],
          ["Released", s.plans.filter((r) => r.status === "Released").length],
        ]) +
          form(
            "roadmapScope",
            select("Roadmap scope", "scope", scopeOpts, curScope),
            "Filter",
          ) +
          '<div class="sub">' +
          btn(
            "Chronological Timeline",
            "roadmapView",
            "timeline",
            curView === "timeline" ? "selected" : "",
          ) +
          btn(
            "Hierarchical View",
            "roadmapView",
            "hierarchy",
            curView === "hierarchy" ? "selected" : "",
          ) +
          "</div>" +
          "<details><summary>+ Add conceptual roadmap entry (no funding required)</summary>" +
          form(
            "plan",
            select("Primary franchise (optional)", "brand", [
              ["", "Standalone"],
              ...brands,
            ]) +
              select("Shared universe (optional)", "universe", uniOpts) +
              select("Phase (optional)", "phaseId", phaseOpts) +
              field("Title", "title") +
              select("Format", "format", ["Feature", "Streaming film", "Series"]) +
              select("Kind", "kind", [
                "Original",
                "Sequel",
                "Spin-off",
                "Crossover",
                "Reboot",
              ]) +
              select("Grouping", "group", groups) +
              optField("Story arc", "arc") +
              field("Target release in weeks (up to 20 yrs)", "wait", 52, 1, 1040) +
              '<label><input type="checkbox" name="secret"> Secret project (surprise Comic-Con reveal)</label>',
            "Add to roadmap",
          ) +
          "</details>" +
          (curView === "hierarchy"
            ? hierarchyHtml
            : '<div class="roadmap-list">' +
              (timelineList || "<p>No roadmap entries yet.</p>") +
              "</div>"),
      )
    );
  }
  function records(year) {
    const rows = rankings(s, year);
    return (
      panel(
        "Industry records",
        go(19, "All-time box office") +
          "<p>Statistics below cover simulated releases.</p>" +
          select(
            "Release year",
            "yearFilter",
            [
              ["", "All time"],
              ...Array.from({ length: Math.floor(s.week / 52) + 1 }, (_, i) => [
                i,
                s.year + i,
              ]),
            ],
            year ?? "",
          ) +
          Object.entries(rows)
            .map(([key, list]) =>
              block(
                key +
                  " · " +
                  esc(list[0].label) +
                  " · " +
                  recordValue(key, list[0].value),
                table(
                  "Rank|Holder|Result",
                  list
                    .slice(0, 20)
                    .map((x, i) => [
                      i + 1,
                      esc(x.label),
                      recordValue(key, x.value),
                    ]),
                ),
              ),
            )
            .join(""),
      ) +
      panel(
        "Milestone history",
        lines(
          s.milestones
            .slice()
            .reverse()
            .map(
              (x) =>
                when(x.week) +
                " · " +
                x.key +
                " · " +
                esc(x.label) +
                " · " +
                recordValue(x.key, x.value),
            ),
        ),
      ) +
      panel(
        "Studio profiles",
        [s, ...s.companies]
          .map((c, i) =>
            block(
              esc(c.label ? studioDisplayNameAt(s, c.label) : s.studio) + " · " + esc(c.focus || s.producer),
              profile(
                all(s).filter((f) =>
                  i ? f.company === i - 1 : f.company == null,
                ),
                c,
              ),
            ),
          )
          .join(""),
      )
    );
  }
  function profile(films, p) {
    return (
      table(
        "Release|Film|Worldwide|Net",
        films
          .filter((f) => f.release <= s.week)
          .map((f) => [
            when(f.release),
            filmTitle(f),
            money(f.dom + f.int),
            money(f.revenue - f.cost),
          ]),
      ) +
      lines(
        (p.awards || []).map(
          (a) =>
            filmTitle(all(s).find((f) => f.id === a.film)) +
            " · " +
            when(a.week) +
            " · " +
            a.show +
            " · " +
            a.category +
            " · " +
            (a.win ? "Winner" : "Nominee") +
            (a.manual ? " †" : ""),
        ),
      )
    );
  }
  function career(p) {
    return panel(
      "Professional history",
      (Math.max(p.exclusive || 0, exclusiveUntil(s, p.id)) > s.week
        ? "Exclusive until " +
          when(Math.max(p.exclusive || 0, exclusiveUntil(s, p.id))) +
          " · "
        : "") +
        (p.option?.until > s.week
          ? "Sequel option " +
            money(p.option.price) +
            " until " +
            when(p.option.until) +
            " · "
          : "") +
        "Loyalty " +
        (p.loyalty || 0) +
        " · " +
        (p.retired ? "Retired" : "Active") +
        " · " +
        Object.entries(p.rivals || {})
          .filter(([i]) => s.companies[i])
          .map(([i, v]) => esc(studioDisplayNameAt(s, s.companies[i].label)) + " " + v)
          .join(" · ") +
        lines(
          Object.entries(s.ties)
            .filter(([k]) => k.split("-").includes(String(p.id)))
            .map(
              ([k, v]) =>
                person(+k.split("-").find((i) => +i !== p.id)) + " · " + v,
            ),
        ) +
        profile(
          all(s).filter((f) => participants(f).includes(p.id)),
          p,
        ),
    );
  }
  function publicity(f) {
    return block(
      "Press office & honors",
      form(
        "press",
        select("Statement", "type", [
          "Official update",
          "Confirm cast",
          "Delay release",
          "Address dispute",
          "Franchise update",
        ]) + field("Statement", "text"),
        "Publish · $30K",
        f.id,
      ) + profile([f], f),
    );
  }
  return {
    brief,
    calendar,
    career,
    publicity,
    campaignResults,
    menu,
    records,
    views: [
      events,
      awards,
      marketing,
      festivalsPage,
      records,
      roadmap,
      licensing,
    ],
  };
}

export function licenseBook(s, view, query, offset) {
  const groups = { Offers: [], Active: [], Expiring: [], History: [] };
  const match = (f, x) =>
    [f.title, x.buyer, x.channel, x.region]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase().trim());
  for (const f of [...s.films, ...acquiredLibraryFilms(s)]) {
    if (f.stage !== "Library") continue;
    f.offers?.forEach((x, i) => {
      if (match(f, x)) groups.Offers.push({ f, x, i });
    });
    for (const x of f.deals || []) {
      if (!match(f, x)) continue;
      if (x.end <= s.week) groups.History.push({ f, x });
      else {
        groups.Active.push({ f, x });
        if (x.end <= s.week + 13) groups.Expiring.push({ f, x });
      }
    }
  }
  const rows = groups[view];
  rows.sort((a, b) =>
    view === "Offers"
      ? b.x.upfront - a.x.upfront
      : view === "History"
        ? b.x.end - a.x.end
        : a.x.end - b.x.end,
  );
  const start = Math.max(
    0,
    Math.min(offset, 20 * Math.floor((rows.length - 1) / 20)),
  );
  return { groups, start, items: rows.slice(start, start + 20) };
}

// Upcoming openings first, then past releases from newest to oldest.
export function campaignList(s, { query = "", scope = "All releases" } = {}) {
  const q = query.trim().toLowerCase();
  return s.films
    .filter((f) => {
      if (f.indieSale || !f.release || !f.title.toLowerCase().includes(q)) return false;
      if (scope === "Scheduled") return f.stage === "Scheduled";
      if (scope === "No placements")
        return f.stage === "Scheduled" && !f.spots?.length;
      if (scope === "Released") return f.release <= s.week;
      return true;
    })
    .sort((a, b) => {
      const upcoming = a.release > s.week;
      if (upcoming !== b.release > s.week) return upcoming ? -1 : 1;
      return (
        (upcoming ? a.release - b.release : b.release - a.release) ||
        a.title.localeCompare(b.title)
      );
    });
}
