// Talent page layout: Agency Roster / Producers Leaderboard sub-tabs,
// exclusive profile view, compact filters, column sort, and pager.
import { date, genres } from "./world.js";
import { free, fee } from "./engine.js";
import { hasRole, personRoles } from "./talent.js";
import { normalizeName } from "./roster.js";
import { renderTalentProfile } from "./talent-profile-ui.js";
import { producersLeaderboardPanel } from "./history-ui.js";

export const TALENT_PAGE_SUB_TABS = [
  ["roster", "Agency Roster"],
  ["leaderboard", "Producers Leaderboard"],
];

export const TALENT_SORT_COLUMNS = [
  "Name",
  "Skill",
  "Popularity",
  "Reputation",
  "Reliability",
  "Fee",
  "Available",
];

export const TALENT_PAGE_SIZES = [25, 50, 100];

const DEFAULT_SORT_DIR = {
  Name: "asc",
  Skill: "desc",
  Popularity: "desc",
  Reputation: "desc",
  Reliability: "desc",
  Fee: "asc",
  Available: "asc",
};

export function newTalentDirectory() {
  return {
    talentQuery: "",
    talentRole: "All",
    talentGenre: "All",
    talentStatus: "All",
    talentOrder: "Roster",
    talentDir: "asc",
    talentPageSize: 50,
    offset: 0,
  };
}

export function normalizeTalentPageTab(tab) {
  return TALENT_PAGE_SUB_TABS.some(([id]) => id === tab) ? tab : "roster";
}

export function talentPageSize(directory) {
  const n = Number(directory?.talentPageSize);
  return TALENT_PAGE_SIZES.includes(n) ? n : 50;
}

export function talentSortKey(order) {
  if (order === "Lowest fee") return "Fee";
  return TALENT_SORT_COLUMNS.includes(order) ? order : "Roster";
}

export function talentSortDir(directory) {
  const key = talentSortKey(directory?.talentOrder);
  if (key === "Roster") return "asc";
  if (directory?.talentOrder === "Lowest fee") return "asc";
  return directory?.talentDir === "desc" ? "desc" : directory?.talentDir === "asc" ? "asc" : DEFAULT_SORT_DIR[key];
}

export function nextTalentSort(directory, column) {
  const key = talentSortKey(column);
  if (!TALENT_SORT_COLUMNS.includes(key)) {
    return { talentOrder: "Roster", talentDir: "asc" };
  }
  const current = talentSortKey(directory?.talentOrder);
  if (current === key) {
    const dir = talentSortDir(directory) === "asc" ? "desc" : "asc";
    return { talentOrder: key, talentDir: dir };
  }
  return { talentOrder: key, talentDir: DEFAULT_SORT_DIR[key] };
}

function availabilityLabel(s, p) {
  if (p.retired && !s.rules?.available) return "Retired";
  if (p.debutWeek > s.week && !s.rules?.available) return "Debuts " + date(s, p.debutWeek);
  if (free(s, p)) return "Now";
  if (p.rivalDeal?.left) return "Rival agreement · " + p.rivalDeal.left + " left";
  if (p.job) return "On set";
  return date(s, p.until);
}

function availabilityRank(s, p) {
  if (free(s, p) && !(p.retired && !s.rules?.available) && !(p.debutWeek > s.week && !s.rules?.available)) return 0;
  if (p.retired && !s.rules?.available) return 3;
  if (p.debutWeek > s.week && !s.rules?.available) return 2;
  return 1;
}

export function compareTalent(s, a, b, order, dir) {
  const key = talentSortKey(order);
  const sign = dir === "desc" ? -1 : 1;
  let cmp = 0;
  if (key === "Name") cmp = a.name.localeCompare(b.name);
  else if (key === "Skill") cmp = a.skill - b.skill;
  else if (key === "Popularity") cmp = a.pop - b.pop;
  else if (key === "Reputation") cmp = a.rep - b.rep;
  else if (key === "Reliability") cmp = (a.reliable || 0) - (b.reliable || 0);
  else if (key === "Fee") cmp = fee(a) - fee(b);
  else if (key === "Available") {
    cmp = availabilityRank(s, a) - availabilityRank(s, b);
    if (!cmp) cmp = String(availabilityLabel(s, a)).localeCompare(String(availabilityLabel(s, b)));
  }
  if (cmp) return cmp * sign;
  return a.name.localeCompare(b.name);
}

export function filterTalent(s, directory) {
  const { talentQuery, talentRole, talentStatus } = directory;
  const query = normalizeName(talentQuery);
  return s.people.filter(
    (p) =>
      (talentRole === "All" || hasRole(p, talentRole, s)) &&
      (directory.talentGenre === "All" || [p.genre, p.secondary].includes(directory.talentGenre)) &&
      normalizeName(p.name).includes(query) &&
      (talentStatus === "All" ||
        talentStatus === (p.retired ? "Retired" : free(s, p) ? "Available" : "Booked")),
  );
}

export function sortedTalent(s, directory) {
  const matches = filterTalent(s, directory);
  const key = talentSortKey(directory.talentOrder);
  if (key !== "Roster") {
    const dir = talentSortDir(directory);
    matches.sort((a, b) => compareTalent(s, a, b, key, dir));
  }
  return matches;
}

function sortHeader(label, column, directory, btn) {
  if (!TALENT_SORT_COLUMNS.includes(column)) return "<th>" + label + "</th>";
  const active = talentSortKey(directory.talentOrder) === column;
  const dir = active ? talentSortDir(directory) : "";
  const arrow = !active ? "" : dir === "desc" ? " ↓" : " ↑";
  const aria = !active ? "none" : dir === "desc" ? "descending" : "ascending";
  return (
    '<th aria-sort="' +
    aria +
    '">' +
    btn(label + arrow, "talentSort", column, "talent-sort" + (active ? " selected" : "")) +
    "</th>"
  );
}

function talentPager(directory, matchCount, h) {
  const size = talentPageSize(directory);
  const pages = Math.max(1, Math.ceil(matchCount / size) || 1);
  const page = Math.min(pages, Math.floor((directory.offset || 0) / size) + 1);
  const prevOff = Math.max(0, (page - 2) * size);
  const nextOff = page * size;
  const prevBtn =
    page <= 1
      ? '<button type="button" class="talent-page-btn" disabled>Previous</button>'
      : h.btn("Previous", "talentOffset", prevOff, "talent-page-btn");
  const nextBtn =
    page >= pages
      ? '<button type="button" class="talent-page-btn" disabled>Next</button>'
      : h.btn("Next", "talentOffset", nextOff, "talent-page-btn");
  return (
    '<div class="talent-pager">' +
    prevBtn +
    '<span class="talent-page-label">Page ' +
    page +
    " of " +
    pages +
    "</span>" +
    nextBtn +
    '<label class="talent-page-size">Show<select name="talentPageSize">' +
    TALENT_PAGE_SIZES.map(
      (n) =>
        '<option value="' +
        n +
        '"' +
        (n === size ? " selected" : "") +
        ">" +
        n +
        "</option>",
    ).join("") +
    "</select></label></div>"
  );
}

export function talentResultsHtml(s, directory, h) {
  const size = talentPageSize(directory);
  const matches = sortedTalent(s, directory);
  if (!matches.length) return "<p>No matches. Try a different name or profession.</p>";
  directory.offset = Math.min(directory.offset || 0, Math.floor((matches.length - 1) / size) * size);
  const { offset } = directory;
  const pageRows = matches.slice(offset, offset + size);
  const head =
    "<tr>" +
    sortHeader("Name", "Name", directory, h.btn) +
    "<th>Role</th><th class=\"talent-genre-head\">Primary / secondary</th>" +
    sortHeader("Skill", "Skill", directory, h.btn) +
    sortHeader("Popularity", "Popularity", directory, h.btn) +
    sortHeader("Reputation", "Reputation", directory, h.btn) +
    sortHeader("Reliability", "Reliability", directory, h.btn) +
    sortHeader("Fee", "Fee", directory, h.btn) +
    sortHeader("Available", "Available", directory, h.btn) +
    "</tr>";
  const body = pageRows
    .map(
      (p) =>
        "<tr>" +
        "<td>" +
        h.btn(h.esc(p.name), "openPerson", p.id, "link") +
        "</td>" +
        "<td>" +
        h.esc(personRoles(p, s).join(" · ")) +
        "</td>" +
        "<td>" +
        h.esc(p.genre + " / " + p.secondary) +
        "</td>" +
        "<td>" +
        p.skill +
        "</td>" +
        "<td>" +
        p.pop +
        "</td>" +
        "<td>" +
        p.rep +
        "</td>" +
        "<td>" +
        p.reliable +
        "</td>" +
        "<td>" +
        h.money(fee(p)) +
        "</td>" +
        "<td>" +
        availabilityLabel(s, p) +
        "</td></tr>",
    )
    .join("");
  return (
    talentPager(directory, matches.length, h) +
    '<p class="talent-range" aria-live="polite">' +
    (offset + 1) +
    "–" +
    Math.min(matches.length, offset + size) +
    " of " +
    matches.length.toLocaleString("en-US") +
    "</p>" +
    '<div class="scroll talent-roster-table"><table>' +
    "<colgroup>" +
    '<col class="talent-col-name">' +
    '<col class="talent-col-role">' +
    '<col class="talent-col-genre">' +
    '<col class="talent-col-skill">' +
    '<col class="talent-col-pop">' +
    '<col class="talent-col-rep">' +
    '<col class="talent-col-rel">' +
    '<col class="talent-col-fee">' +
    '<col class="talent-col-avail">' +
    "</colgroup><thead>" +
    head +
    "</thead><tbody>" +
    body +
    "</tbody></table></div>" +
    talentPager(directory, matches.length, h)
  );
}

function rosterFilters(directory, h) {
  return (
    '<div class="talent-roster-filters">' +
    '<label>Search<input type="search" name="talentQuery" value="' +
    h.esc(directory.talentQuery) +
    '" placeholder="Name"></label>' +
    h.select("Profession", "talentRole", ["All", "Actor", "Director", "Writer", "Producer", "Showrunner"], directory.talentRole) +
    h.select("Specialty", "talentGenre", ["All", ...genres], directory.talentGenre) +
    h.select("Availability", "talentStatus", ["All", "Available", "Booked", "Retired"], directory.talentStatus) +
    "</div>"
  );
}

function talentTabBar(active) {
  return (
    '<div class="sub-tabs finance-overview-tabs" role="tablist" aria-label="Talent views" data-talent-page-tabs>' +
    TALENT_PAGE_SUB_TABS.map(
      ([id, label]) =>
        '<button type="button" role="tab" aria-selected="' +
        (active === id) +
        '" class="' +
        (active === id ? "selected" : "") +
        '" data-action="talentPageTab" data-id="' +
        id +
        '">' +
        label +
        "</button>",
    ).join("") +
    "</div>"
  );
}

function profileBackBar(returnTab, h) {
  const toLeaderboard = returnTab === "leaderboard";
  return (
    '<div class="talent-profile-back">' +
    h.btn(toLeaderboard ? "← Back to leaderboard" : "← Back to roster", "closePerson", 0, "talent-back") +
    "</div>"
  );
}

export function talentPageHtml(s, view, h) {
  const {
    detail,
    directory,
    talentPageTab,
    talentProfileReturn,
    p4aState,
    p3bState,
  } = view;
  const person = detail != null ? s.people[detail] : null;
  if (person) {
    return (
      '<div class="talent-page talent-profile-only">' +
      profileBackBar(talentProfileReturn, h) +
      renderTalentProfile(s, person, p4aState, h) +
      "</div>"
    );
  }
  if (p3bState?.selectedProducer != null && p3bState.selectedProducer !== "") {
    return (
      '<div class="talent-page talent-profile-only">' +
      '<div class="talent-profile-back">' +
      h.btn("← Back to leaderboard", "inspectProducer", "", "talent-back") +
      "</div>" +
      producersLeaderboardPanel(s, h, { ...p3bState, profileOnly: true }) +
      "</div>"
    );
  }
  const tab = normalizeTalentPageTab(talentPageTab);
  const body =
    tab === "leaderboard"
      ? producersLeaderboardPanel(s, h, { ...p3bState, omitDetail: true })
      : h.panel(
          "Agency roster",
          "<p>Starting ratings are estimates. Careers and fees are simulated.</p>" +
            rosterFilters(directory, h) +
            '<div id="talentResults">' +
            talentResultsHtml(s, directory, h) +
            "</div>",
        );
  return '<div class="talent-page">' + talentTabBar(tab) + body + "</div>";
}
