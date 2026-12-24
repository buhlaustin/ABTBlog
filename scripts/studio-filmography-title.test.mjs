import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { founderFilmography, initCareer } from "../work/studio-empire/career.js";
import { personalCareerPanel } from "../work/studio-empire/phase4a-ui.js";

// Mirror the real ui.js helpers: esc stringifies (so undefined renders as "undefined"),
// and filmLink takes a film OBJECT, exactly like ui.js's filmLink.
function realHelpers() {
  const esc = (x) => String(x).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const btn = (label, action, id = "", cls = "") => '<button data-action="' + action + '" data-id="' + id + '" class="' + cls + '">' + label + "</button>";
  const table = (cols, rows) =>
    "<table><thead><tr>" + cols.split("|").map((c) => "<th>" + c + "</th>").join("") + "</tr></thead><tbody>" +
    rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") + "</tbody></table>";
  const stats = (items) => '<div class="stats">' + items.map(([k, v]) => "<div><span>" + k + "</span><strong>" + v + "</strong></div>").join("") + "</div>";
  const panel = (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>";
  const select = () => "<select></select>";
  const filmLink = (f) => btn(esc(f.title) + (f.manual ? " †" : ""), "film", f.id, "link");
  return { esc, btn, table, stats, panel, select, money: (n) => "$" + n, filmLink };
}

function titleCell(html, title) {
  const panelStart = html.indexOf("Personal Filmography (");
  assert.ok(panelStart >= 0, "Personal Filmography panel rendered");
  const rows = [...html.slice(panelStart).matchAll(/<tr>(.*?)<\/tr>/g)].map((m) => m[1]);
  return rows.find((r) => r.includes(">" + title));
}

test("Personal Filmography shows real titles (never undefined) for in-development, in-production and released projects, with working links", () => {
  const s = create({ studio: "Buhl Pictures", producer: "Austin Buhl", year: 2018, cash: 50000, level: 1 }, 3);
  s.films.push({ id: 501, title: "Harbor Lights", stage: "Writing", genre: "Drama", release: null, company: null, founderRoles: ["Executive Producer", "Writer", "Director"] });
  s.films.push({ id: 502, title: "Midnight Signal", stage: "Filming", genre: "Thriller", release: null, company: null, founderRoles: ["Producer"] });
  s.films.push({ id: 503, title: "Post House", stage: "Post", genre: "Drama", release: null, company: null, founderRoles: ["Director"] });
  s.films.push({ id: 504, title: "Released Gem", stage: "Library", genre: "Drama", release: 2, actualRelease: 2, dom: 1000, int: 2000, company: null, founderRoles: ["Director"] });
  s.week = 10;

  const rows = founderFilmography(s, { role: "All", includeUnreleased: true });
  assert.equal(rows.find((x) => x.id === 501).status, "In Development");
  assert.equal(rows.find((x) => x.id === 502).status, "Upcoming");
  assert.equal(rows.find((x) => x.id === 504).status, "Released");

  const html = personalCareerPanel(s, { careerSubTab: "filmography" }, realHelpers());
  const panelHtml = html.slice(html.indexOf("Personal Filmography ("));
  assert.ok(panelHtml.includes("Personal Filmography (4)"), "all four credited projects listed");
  assert.equal(/>undefined</.test(panelHtml), false, "no title renders as undefined");
  assert.equal(/data-id=""/.test(panelHtml), false, "no film link has an empty id");

  for (const [id, title] of [[501, "Harbor Lights"], [502, "Midnight Signal"], [503, "Post House"]]) {
    const cell = titleCell(html, title);
    assert.ok(cell, title + " appears in Personal Filmography");
    assert.ok(cell.includes('<button data-action="film" data-id="' + id + '" class="link">' + title + "</button>"), title + " links to its film page");
  }
  const released = titleCell(html, "Released Gem");
  assert.ok(released, "Released Gem appears in Personal Filmography");
  assert.ok(released.includes('<button data-action="openFilmDb" data-id="sim:504" class="link">Released Gem</button>'), "released title links to the Film Database");
});

test("Personal Filmography keeps titles for archived show credits (string ids) and manual films keep their marker", () => {
  const s = create({ studio: "Buhl Pictures", producer: "Austin Buhl", year: 2018, cash: 50000, level: 1 }, 5);
  s.films.push({ id: 601, title: "Hand Written", stage: "Writing", genre: "Drama", release: null, company: null, manual: true, founderRoles: ["Writer"] });
  const c = initCareer(s);
  c.showCredits.push({ id: "show-1", title: "Night Shift", genre: "Drama", year: 2017, week: 0, roles: ["Showrunner"], gross: 0, quality: 70, earnings: 0 });

  const html = personalCareerPanel(s, { careerSubTab: "filmography" }, realHelpers());
  const panelHtml = html.slice(html.indexOf("Personal Filmography ("));
  assert.equal(/>undefined</.test(panelHtml), false, "no title renders as undefined");
  assert.ok(panelHtml.includes('data-action="film" data-id="601" class="link">Hand Written †</button>'), "manual in-development film shows title and † marker");
  assert.ok(panelHtml.includes("Night Shift"), "archived show credit shows its title");
});
