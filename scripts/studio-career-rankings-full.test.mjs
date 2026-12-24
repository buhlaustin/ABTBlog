import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { careerLeaderboard, CREATIVE_ROLES } from "../work/studio-empire/career.js";
import { personRoles } from "../work/studio-empire/talent.js";
import { PRODUCER_ROSTER } from "../work/studio-empire/production.js";
import { HISTORICAL_LEGEND_NAMES } from "../work/studio-empire/talent-history.js";
import { personalCareerPanel, CAREER_LB_PAGE_SIZE } from "../work/studio-empire/phase4a-ui.js";

function makeStubHelpers() {
  const esc = (x) => String(x ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const btn = (label, action, id = "", cls = "") => '<button data-action="' + action + '" data-id="' + id + '" class="' + cls + '">' + label + "</button>";
  const select = (label, key, opts, v) =>
    "<label>" + label + '<select name="' + key + '">' +
    opts.map((o) => {
      const [id, t] = Array.isArray(o) ? o : [o, o];
      return '<option value="' + esc(id) + '"' + (id === v ? " selected" : "") + ">" + esc(t) + "</option>";
    }).join("") +
    "</select></label>";
  const table = (cols, rows) =>
    "<table><thead><tr>" + cols.split("|").map((c) => "<th>" + c + "</th>").join("") + "</tr></thead><tbody>" +
    rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") + "</tbody></table>";
  const stats = (items) => '<div class="stats">' + items.map(([k, v]) => "<div><span>" + k + "</span><strong>" + v + "</strong></div>").join("") + "</div>";
  const panel = (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>";
  return { esc, btn, select, table, stats, panel, money: (n) => "$" + n };
}

const mk = (year = 2026, timeline) =>
  create({ studio: "Rankings Co", producer: "Riley Stone", year, cash: 50000, level: 1, ...(timeline ? { timeline } : {}) }, 5);
const debuted = (s, p) => !(p.debutWeek != null && p.debutWeek > (s.week || 0));
const rowCount = (html) => (html.match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1].match(/<tr>/g) || []).length;

test("Career Rankings: full talent database is ranked in the All view (~1,650+ entries)", () => {
  for (const year of [2016, 2026]) {
    const s = mk(year);
    const lb = careerLeaderboard(s, "All", "totalGross");
    const names = new Set(lb.map((r) => r.name));
    assert.equal(names.size, lb.length, "no duplicate rows");
    for (const p of s.people) {
      if (!debuted(s, p)) {
        assert.ok(!names.has(p.name), p.name + " has not debuted yet and must not be ranked");
        continue;
      }
      assert.ok(names.has(p.name), p.name + " from s.people must be ranked even with zero credits");
    }
    for (const n of HISTORICAL_LEGEND_NAMES) assert.ok(names.has(n), "legend " + n + " must be ranked");
    for (const pr of PRODUCER_ROSTER) assert.ok(names.has(pr.name), "producer " + pr.name + " must be ranked");
    assert.equal(lb.filter((r) => r.isPlayer).length, 1, "player appears exactly once");
    assert.ok(lb.length >= 1650, "All leaderboard should list the full roster, got " + lb.length);
    assert.ok(lb.some((r) => !r.isPlayer && r.credits <= 0 && r.totalGross <= 0), "zero-credit talent is included");
    lb.forEach((r, i) => assert.equal(r.rank, i + 1));
  }
  const fict = careerLeaderboard(mk(2026, "fictional"), "All", "totalGross");
  assert.ok(fict.length >= 1650, "fictional timeline also ranks the full database");
  assert.equal(fict.some((r) => r.name === "Kevin Feige"), false, "fictional timeline still excludes historical legends");
});

test("Career Rankings: role filters include every debuted person holding that role", () => {
  const s = mk(2026);
  for (const role of ["Actor", "Director", "Writer"]) {
    const lb = careerLeaderboard(s, role, "totalGross");
    const names = new Set(lb.map((r) => r.name));
    const expected = s.people.filter((p) => debuted(s, p) && personRoles(p, s).includes(role));
    for (const p of expected) assert.ok(names.has(p.name), role + ": " + p.name + " missing");
    assert.ok(lb.length >= expected.length, role + " leaderboard too small");
    assert.ok(lb.some((r) => r.isPlayer));
  }
  const actors = careerLeaderboard(s, "Actor", "totalGross");
  assert.ok(actors.length > 800, "Actor filter should include ~880 actors, got " + actors.length);
  const writers = careerLeaderboard(s, "Writer", "totalGross");
  assert.ok(writers.length > 300, "Writer filter should include ~330 writers, got " + writers.length);
  const producers = careerLeaderboard(s, "Producer", "totalGross");
  for (const pr of PRODUCER_ROSTER) assert.ok(producers.some((r) => r.name === pr.name), "Producer filter includes " + pr.name);
  assert.ok(CREATIVE_ROLES.includes("Producer"));
});

test("Career Rankings: deterministic tie-breaking (metric, gross, credits, reputation, name)", () => {
  const s = mk(2026);
  for (const sortBy of ["totalGross", "wins", "credits", "avgQuality", "reputation"]) {
    const lb = careerLeaderboard(s, "All", sortBy);
    for (let i = 1; i < lb.length; i++) {
      const a = lb[i - 1];
      const b = lb[i];
      const cmp =
        (b[sortBy] || 0) - (a[sortBy] || 0) ||
        (b.totalGross || 0) - (a.totalGross || 0) ||
        (b.credits || 0) - (a.credits || 0) ||
        (b.reputation || 0) - (a.reputation || 0) ||
        String(a.name).localeCompare(String(b.name));
      assert.ok(cmp <= 0, sortBy + " out of order at rank " + (i + 1) + ": " + a.name + " / " + b.name);
    }
    const again = careerLeaderboard(s, "All", sortBy).map((r) => r.name);
    assert.deepEqual(again, lb.map((r) => r.name), "ordering is stable across calls");
  }
});

test("Career Rankings: player rank and Next Rank Ahead are computed against the full roster", () => {
  const s = mk(2026);
  const lb = careerLeaderboard(s, "All", "totalGross");
  const me = lb.find((r) => r.isPlayer);
  assert.ok(me.rank > 1 && me.rank <= lb.length);
  const html = personalCareerPanel(s, { careerSubTab: "rankings" }, makeStubHelpers());
  assert.ok(html.includes("#" + me.rank + " of " + lb.length), "shows rank out of full count");
  const above = lb[me.rank - 2];
  assert.ok(html.includes("#" + above.rank + " " ), "shows next rank ahead");
});

test("Career Rankings UI: search + pagination render at most one page of rows and keep overall rank", () => {
  const s = mk(2026);
  const h = makeStubHelpers();
  const lb = careerLeaderboard(s, "All", "totalGross");
  const me = lb.find((r) => r.isPlayer);
  const rankText = "#" + me.rank + " of " + lb.length;

  const first = personalCareerPanel(s, { careerSubTab: "rankings" }, h);
  assert.equal(CAREER_LB_PAGE_SIZE, 50);
  assert.equal(rowCount(first), 50, "first page renders 50 rows, not the whole roster");
  assert.ok(first.includes('name="careerLbQuery"'), "search box present");
  assert.ok(first.includes('data-action="careerLbPage" data-id="2"'), "Next button present");
  assert.ok(first.includes('data-action="careerLbJump"'), "Jump to My Rank present");
  assert.ok(!first.includes("calibrated"), "old calibrated meta copy removed");
  assert.ok(first.includes("Career totals combine pre-2026 historical credits with simulated releases since 2026."));

  const pages = Math.ceil(lb.length / 50);
  const last = personalCareerPanel(s, { careerSubTab: "rankings", careerLbPage: pages }, h);
  assert.equal(rowCount(last), lb.length - (pages - 1) * 50);
  assert.ok(last.includes('data-action="careerLbPage" data-id="' + (pages - 1) + '"'), "Previous button present");
  const clamped = personalCareerPanel(s, { careerSubTab: "rankings", careerLbPage: 9999 }, h);
  assert.equal(rowCount(clamped), lb.length - (pages - 1) * 50, "out-of-range page clamps to last page");

  // Searching narrows rows but never the player's overall rank.
  const target = lb.find((r) => !r.isPlayer && r.rank > 100);
  const searched = personalCareerPanel(s, { careerSubTab: "rankings", careerLbQuery: target.name }, h);
  assert.ok(rowCount(searched) >= 1 && rowCount(searched) < 50);
  assert.ok(searched.includes(h.esc(target.name)));
  assert.ok(searched.includes("<td>" + target.rank + "</td>"), "searched row keeps its overall rank");
  assert.ok(searched.includes(rankText), "Your Current Rank stays computed from the full leaderboard");

  const none = personalCareerPanel(s, { careerSubTab: "rankings", careerLbQuery: "zzzz-no-such-person" }, h);
  assert.ok(none.includes("No talent matches that name."));
  assert.ok(none.includes(rankText));

  const fict = personalCareerPanel(mk(2026, "fictional"), { careerSubTab: "rankings" }, h);
  assert.ok(fict.includes("Fictional timeline"));
  assert.ok(!fict.includes("calibrated"));
});

test("Career Rankings: 2016 start keeps zero future real-world leakage with the full roster", () => {
  const s2016 = mk(2016);
  const lb = careerLeaderboard(s2016, "All", "totalGross");
  const feige = lb.find((r) => r.name === "Kevin Feige");
  const nolan = lb.find((r) => r.name === "Christopher Nolan");
  assert.ok(feige && feige.totalGross < 15000000 && feige.credits <= 14);
  assert.ok(nolan && nolan.wins === 0 && nolan.nominations === 3 && nolan.credits === 9);
  const peele = lb.find((r) => r.name === "Jordan Peele");
  if (peele) assert.ok(peele.totalGross < 100000 && peele.wins === 0);
});

