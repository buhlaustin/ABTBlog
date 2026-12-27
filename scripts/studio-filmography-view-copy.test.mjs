import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { founderFilmography, initCareer } from "../work/studio-empire/career.js";
import { money } from "../work/studio-empire/currency.js";
import {
  personalCareerPanel,
  filteredPersonalFilmography,
  formatPersonalFilmographyText,
  PERSONAL_FILMOGRAPHY_PAGE_SIZE,
} from "../work/studio-empire/phase4a-ui.js";

function realHelpers() {
  const esc = (x) => String(x).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const btn = (label, action, id = "", cls = "") =>
    '<button data-action="' + action + '" data-id="' + id + '" class="' + cls + '">' + label + "</button>";
  const table = (cols, rows) =>
    "<table><thead><tr>" +
    cols.split("|").map((c) => "<th>" + c + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
    "</tbody></table>";
  const stats = (items) =>
    '<div class="stats">' + items.map(([k, v]) => "<div><span>" + k + "</span><strong>" + v + "</strong></div>").join("") + "</div>";
  const panel = (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>";
  const select = () => "<select></select>";
  const filmLink = (f) => btn(esc(f.title) + (f.manual ? " †" : ""), "film", f.id, "link");
  return { esc, btn, table, stats, panel, select, money, filmLink };
}

function filmographyPanel(html) {
  const start = html.indexOf("Personal Filmography (");
  assert.ok(start >= 0, "Personal Filmography panel rendered");
  return html.slice(start);
}

function filmographyRowCount(html) {
  const panel = filmographyPanel(html);
  const body = panel.match(/<tbody>([\s\S]*?)<\/tbody>/);
  return body ? (body[1].match(/<tr>/g) || []).length : 0;
}

function seedCareer(count = 16) {
  const s = create({ studio: "Buhl Pictures", producer: "Austin Buhl", year: 2018, cash: 50000, level: 1 }, 7);
  const c = initCareer(s);
  for (let i = 0; i < count; i++) {
    const drama = i < 12;
    s.films.push({
      id: 700 + i,
      title: (drama ? "Drama Title " : "Comedy Title ") + String(i + 1).padStart(2, "0"),
      stage: "Library",
      genre: drama ? "Drama" : "Comedy",
      release: 2 + i,
      actualRelease: 2 + i,
      dom: 1000 * (i + 1),
      int: 2000 * (i + 1),
      quality: 60 + i,
      critics: 61 + i,
      audienceScore: 62 + i,
      company: null,
      founderRoles: i % 3 === 0 ? ["Director"] : ["Producer"],
    });
  }
  c.awards.push({ filmId: 700, filmTitle: "Drama Title 01", show: "Academy Awards", category: "Best Director", role: "Director", year: 2018, won: true });
  c.earningsLog.push({ filmId: 700, role: "Director", amount: 40 });
  s.week = 40;
  return s;
}

test("View all renders every Personal Filmography entry instead of the 10-per-page slice", () => {
  const s = seedCareer(16);
  const helpers = realHelpers();
  const paged = personalCareerPanel(s, { careerSubTab: "filmography" }, helpers);
  const pagedPanel = filmographyPanel(paged);

  assert.equal(PERSONAL_FILMOGRAPHY_PAGE_SIZE, 10);
  assert.equal(filmographyRowCount(paged), 10, "default view stays paginated at 10");
  assert.ok(pagedPanel.includes("Showing 1–10 of 16"));
  assert.ok(pagedPanel.includes('data-action="careerFilmViewAll"') && pagedPanel.includes(">View all</button>"));
  assert.ok(pagedPanel.includes(">Next</button>"));
  assert.ok(pagedPanel.includes('data-action="copyCareerFilmography"') && pagedPanel.includes(">Copy as text</button>"));
  assert.ok(pagedPanel.includes("justify-content:flex-start"), "toolbar keeps View all and Copy as text beside the pager");
  assert.equal(pagedPanel.includes("Drama Title 01"), false, "oldest titles stay off page 1");

  const all = personalCareerPanel(s, { careerSubTab: "filmography", careerFilmViewAll: true }, helpers);
  const allPanel = filmographyPanel(all);
  assert.equal(filmographyRowCount(all), 16, "View all lists every filtered credit");
  assert.ok(allPanel.includes("Showing all 16"));
  assert.ok(allPanel.includes(">Paginate (10)</button>"));
  assert.equal(allPanel.includes(">Next</button>"), false, "Next is hidden while viewing all");
  assert.equal(allPanel.includes(">Previous</button>"), false, "Previous is hidden while viewing all");
  assert.ok(allPanel.includes("Drama Title 01"));
  assert.ok(allPanel.includes("Comedy Title 16"));
});

test("formatPersonalFilmographyText includes founder, count, and every filtered field in sort order", () => {
  const s = seedCareer(16);
  const uiState = { careerFilmSort: "gross", careerFilmKind: "Film" };
  const entries = filteredPersonalFilmography(s, uiState);
  assert.equal(entries.length, 16);
  assert.ok(entries[0].totalGross >= entries[1].totalGross, "gross sort is applied before formatting");

  const text = formatPersonalFilmographyText(entries, { founderName: "Austin Buhl", money });
  assert.ok(text.startsWith("Personal Filmography — Austin Buhl\n16 titles\n"));
  for (const field of ["Type:", "Year:", "Status:", "Roles:", "WW Gross:", "Critics / Audience:", "Awards:", "Personal Comp:"]) {
    assert.ok(text.includes(field), "formatter includes " + field);
  }
  for (const entry of entries) {
    assert.ok(text.includes(entry.title), entry.title + " is in the copied text");
    assert.ok(text.includes("Roles: " + entry.roles.join(", ")));
  }
  const top = entries[0];
  assert.ok(text.includes("1. " + top.title), "copied list keeps the current sort");
  assert.ok(text.includes("WW Gross: " + money(top.totalGross)));
  assert.ok(text.includes("Critics / Audience: " + top.critics + " / " + top.audience));
  const awarded = entries.find((x) => x.id === 700);
  assert.ok(text.includes("Awards: " + awarded.wins + "W / " + awarded.nominations + "N"));
  assert.ok(text.includes("Personal Comp: " + money(awarded.earnings)));

  const pagedOnly = founderFilmography(s, { role: "All", includeUnreleased: true, sortBy: "gross" }).slice(0, 10);
  const omitted = entries.find((x) => !pagedOnly.some((p) => p.id === x.id));
  assert.ok(omitted, "fixture has titles beyond the first page");
  assert.ok(text.includes(omitted.title), "copy uses the full filtered list, not the current page");
});

test("View all keeps Search, Role, Status, Type, Genre, Year, and Sort working", () => {
  const s = seedCareer(16);
  const helpers = realHelpers();
  const uiState = {
    careerSubTab: "filmography",
    careerFilmViewAll: true,
    careerFilmGenre: "Drama",
    careerFilmKind: "Film",
    careerFilmStatus: "Released",
    careerFilmQuery: "Drama Title",
    careerFilmSort: "quality",
  };
  const expected = filteredPersonalFilmography(s, uiState);
  assert.equal(expected.length, 12, "Drama search keeps the twelve matching titles");
  assert.ok(expected.every((x) => x.genre === "Drama" && x.title.includes("Drama Title")));
  for (let i = 1; i < expected.length; i++) {
    assert.ok((expected[i - 1].quality || 0) >= (expected[i].quality || 0), "quality sort stays applied");
  }

  const html = personalCareerPanel(s, uiState, helpers);
  const panel = filmographyPanel(html);
  assert.equal(filmographyRowCount(html), expected.length, "View all shows every remaining filtered row");
  assert.ok(panel.includes("Personal Filmography (" + expected.length + ")"));
  if (expected.length > PERSONAL_FILMOGRAPHY_PAGE_SIZE) {
    assert.ok(panel.includes("Showing all " + expected.length));
    assert.ok(panel.includes(">Paginate (10)</button>"));
    assert.equal(panel.includes(">Next</button>"), false);
  }
  for (const entry of expected) assert.ok(panel.includes(entry.title), entry.title + " remains visible");
  assert.equal(panel.includes("Comedy Title"), false, "genre filter still hides unmatched titles");

  const text = formatPersonalFilmographyText(expected, { founderName: s.producer, money });
  assert.ok(text.includes(expected.length + (expected.length === 1 ? " title" : " titles")));
  for (const entry of expected) assert.ok(text.includes(entry.title));
  assert.equal(text.includes("Comedy Title"), false, "copied text follows the same filters");

  const directorState = { ...uiState, careerRole: "Director", careerFilmYear: String(expected[0].year) };
  const directors = filteredPersonalFilmography(s, directorState);
  assert.ok(directors.length > 0 && directors.length < expected.length);
  const directorHtml = personalCareerPanel(s, directorState, helpers);
  assert.equal(filmographyRowCount(directorHtml), directors.length, "Role and Year filters still apply in View all");
});
