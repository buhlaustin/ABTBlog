import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import {
  buildRetrospective,
  filterRetrospectiveEvents,
  groupByYear,
  retrospectiveText,
  biographyFilename,
} from "../work/studio-empire/retrospective.js";
import { retrospectivePanel } from "../work/studio-empire/retrospective-ui.js";
import { buildBiographyPdf, pdfSafeText, wrapText } from "../work/studio-empire/retrospective-pdf.js";
import { PERSONAL_CAREER_TABS } from "../work/studio-empire/phase4a-ui.js";
import { founderFilmography, initCareer, checkCareerMilestones, syncCareerTimeline } from "../work/studio-empire/career.js";

function fresh() {
  return create(
    { studio: "Novux Studios", producer: "Austin Buhl", year: 2016, level: 1, cash: 100000, mode: "Sandbox", noIncident: true, rivals: 0, accept: true },
    7,
  );
}

function richSave() {
  const s = fresh();
  s.week = 52 * 4 + 10; // 2020
  s.films.push(
    { id: 1, title: "Isaac", company: null, release: 60, stage: "Library", dom: 900000, int: 400000, quality: 78, critics: 81, founderRoles: ["Producer", "Writer"] },
    { id: 2, title: "No Way Out of Vegas", company: null, release: 120, stage: "Library", dom: 50000, int: 20000, quality: 66, founderRoles: [] },
    { id: 3, title: "Rival Flick", company: 0, release: 70, stage: "Library", dom: 10, int: 10 },
    { id: 4, title: "Unreleased", company: null, release: 400, stage: "Post" },
  );
  s.television = {
    series: [
      { id: 1, title: "Lighthouse", seasons: [
        { seasonNumber: 1, premiereWeek: 80, partner: "Netflix", quality: 74, revenue: 3000, founderRoles: ["Showrunner"] },
        { seasonNumber: 2, premiereWeek: 140, partner: "Netflix", quality: 76, revenue: 3500, founderRoles: [] },
        { seasonNumber: 3, premiereWeek: null },
      ] },
    ],
    awards: [
      { year: 2018, week: 130, label: "2018 Television Academy Awards", categories: [
        { category: "Outstanding Drama Series", nominees: [{ title: "Lighthouse (S1)", isPlayer: true }], winner: { title: "Lighthouse (S1)", isPlayer: true } },
      ] },
    ],
  };
  s.career.awards.push({ week: 104, year: 2018, filmId: 1, filmTitle: "Isaac", show: "Academy Awards", category: "Best Picture", role: "Producer", won: true });
  s.ceremonies.push({ index: 0, label: "Golden Globes", week: 100, categories: [
    { cat: "Best Drama", nominees: [2, -1], winner: 2 },
  ] });
  s.career.personalLife = {
    done: { "college-tuition": { week: 5, count: 1 }, "college-graduate": { week: 200, count: 1 } },
    timeline: [
      { week: 200, id: "college-graduate", category: "Education", label: "Graduate College", detail: "Earned credential: Bachelor's Degree", amount: -2, balanceAfter: 1500 },
      { week: 90, id: "cruise", category: "Travel", label: "Go on a Cruise", detail: "Milestone", amount: -8, balanceAfter: 1200 },
      { week: 5, id: "college-tuition", category: "Education", label: "Attend College · Pay Tuition Debt-Free", detail: "Earned credential: College (Debt-Free)", amount: -120, balanceAfter: 300 },
    ],
  };
  s.career.lifestyle = "apartment";
  s.career.personalAssets = [{ id: "classic-sports-car", week: 150, paid: 185 }];
  s.career.personalSpendLog = [
    { week: 160, kind: "lifestyle", label: "Lifestyle changed: Home / Dorm → Apartment", amount: 0, balanceAfter: 1400 },
    { week: 150, kind: "purchase", label: "Bought Classic Sports Car", amount: -185, balanceAfter: 1400 },
  ];
  s.career.personalWealth = 1400;
  s.corporateLife = { history: [{ id: 1, week: 30, year: 2016, kind: "event", title: "Holiday Party (Standard)", detail: "Hosted the annual holiday party." }] };
  s.corporate = { ...(s.corporate || {}), subsidiaries: [{ id: 1, name: "Northlight Pictures", kind: "Rival Studio", acquiredWeek: 170, purchasePrice: 5000, companyIndex: 1 }] };
  s.empire.reports = [
    { year: 2016, values: { Revenue: 2000, Profit: -500 } },
    { year: 2017, values: { Revenue: 9000, Profit: 3000 } },
    { year: 2018, values: { Revenue: 20000, Profit: 8000 } },
  ];
  return s;
}

test("Retrospective is a Personal Career sub-tab", () => {
  assert.ok(PERSONAL_CAREER_TABS.some(([id, label]) => id === "retrospective" && label === "Retrospective"));
});

test("aggregates every source in chronological order", () => {
  const s = richSave();
  const before = JSON.stringify(s);
  const r = buildRetrospective(s);
  assert.equal(JSON.stringify(s), before, "aggregator must not mutate the save");
  const titles = r.events.map((e) => e.title);
  for (let i = 1; i < r.events.length; i++) assert.ok(r.events[i].week >= r.events[i - 1].week, "sorted by week");
  assert.equal(titles[0], "Founded Novux Studios");
  const has = (cat, re) => r.events.some((e) => e.category === cat && re.test(e.title + " " + e.detail));
  assert.ok(has("personal", /Graduate College/));
  assert.ok(has("personal", /Cruise/));
  assert.ok(has("personal", /Classic Sports Car/));
  assert.ok(has("personal", /Lifestyle changed/));
  assert.ok(has("corporate", /Holiday Party/));
  assert.ok(has("corporate", /Northlight Pictures/));
  assert.ok(has("film", /Released Isaac.*|Released Isaac/));
  assert.ok(r.events.some((e) => e.title === "Released Isaac" && /Your credit: Producer, Writer/.test(e.detail) && /Critics 81/.test(e.detail)));
  assert.ok(r.events.some((e) => e.title === "Released No Way Out of Vegas" && /Studio release/.test(e.detail)));
  assert.ok(!titles.some((t) => /Rival Flick|Unreleased/.test(t)));
  assert.ok(has("film", /Premiered Lighthouse/));
  assert.ok(has("film", /Premiered Season 2 of Lighthouse/));
  assert.ok(!has("film", /Season 3/));
  assert.ok(has("awards", /Won Best Picture/));
  assert.ok(has("awards", /Won Best Drama/));
  assert.ok(has("awards", /Outstanding Drama Series/));
  assert.ok(has("finance", /Best revenue year: FY 2018/));
  assert.ok(has("finance", /First profitable year: FY 2017/));
  assert.ok(has("finance", /Personal cash passed \$1M/));
  const years = r.years.map((y) => y.year);
  assert.deepEqual(years, [...years].sort((a, b) => a - b));
  assert.equal(years[0], 2016);
});

test("header, credentials, net worth and narrative", () => {
  const r = buildRetrospective(richSave());
  const h = r.header;
  assert.equal(h.founder, "Austin Buhl");
  assert.equal(h.studio, "Novux Studios");
  assert.equal(h.startYear, 2016);
  assert.equal(h.currentYear, 2020);
  assert.equal(h.filmsReleased, 2);
  assert.equal(h.tvSeasonsPremiered, 2);
  assert.equal(h.lifestyle, "Apartment");
  assert.deepEqual(h.credentials, ["College (Debt-Free)", "Bachelor's Degree"]);
  assert.equal(h.awardWins, 1);
  assert.ok(h.netWorth.total >= h.netWorth.equity + h.netWorth.cash - 1e-6);
  assert.ok(h.netWorth.assets > 0);
  const sentences = h.narrative.split(/(?<=\.)\s+/).filter(Boolean);
  assert.ok(sentences.length >= 2 && sentences.length <= 3, h.narrative);
  assert.match(h.narrative, /Austin Buhl founded Novux Studios in 2016/);
});

test("category filters and newest-first ordering", () => {
  const r = buildRetrospective(richSave());
  const personal = filterRetrospectiveEvents(r.events, "personal");
  assert.ok(personal.length >= 4 && personal.every((e) => e.category === "personal"));
  assert.equal(filterRetrospectiveEvents(r.events, "all").length, r.events.length);
  const newest = groupByYear(r.events, "newest").map((g) => g.year);
  assert.deepEqual(newest, [...newest].sort((a, b) => b - a));
  const txt = retrospectiveText(richSave(), { filter: "awards" });
  assert.match(txt, /Won Best Picture/);
  assert.doesNotMatch(txt, /Released Isaac/);
});

test("brand-new and legacy saves work without personalLife or personalAssets", () => {
  const s = fresh();
  const r = buildRetrospective(s);
  assert.equal(r.events.length, 1);
  assert.equal(r.events[0].title, "Founded Novux Studios");
  assert.match(r.header.narrative, /debut slate is still ahead/);

  const legacy = fresh();
  delete legacy.career;
  delete legacy.television;
  delete legacy.corporateLife;
  delete legacy.ceremonies;
  delete legacy.empire;
  const l = buildRetrospective(legacy);
  assert.ok(l.events.length >= 1);
  assert.doesNotThrow(() => buildRetrospective(null));
  assert.doesNotThrow(() => buildRetrospective({ career: { personalLife: "bad", personalSpendLog: null, awards: "x" }, films: null }));
});

test("PDF biography is a valid multi-page PDF with the founder, studio and timeline", () => {
  const s = richSave();
  for (let i = 0; i < 80; i++) {
    s.films.push({ id: 100 + i, title: "Catalog Title " + i + " With A Long Name That Must Wrap Across The Page Width Properly", company: null, release: 10 + i * 2, stage: "Library", dom: 1000, int: 500, founderRoles: ["Producer"] });
  }
  const bytes = buildBiographyPdf(s);
  const txt = Buffer.from(bytes).toString("latin1");
  assert.ok(txt.startsWith("%PDF-1.4"));
  assert.match(txt, /%%EOF\s*$/);
  const sx = /startxref\n(\d+)\n%%EOF/.exec(txt);
  assert.ok(sx);
  assert.equal(txt.slice(Number(sx[1]), Number(sx[1]) + 4), "xref");
  // Every xref offset points at its object header.
  const xrefBody = txt.slice(Number(sx[1]));
  const entries = [...xrefBody.matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
  entries.forEach((off, i) => assert.ok(txt.startsWith(i + 1 + " 0 obj", off), "xref entry " + (i + 1)));
  const pages = (txt.match(/\/Type \/Page\b/g) || []).length;
  assert.ok(pages >= 2, "multi-page, got " + pages);
  assert.match(txt, new RegExp("/Count " + pages + "\\b"));
  assert.ok(txt.includes("(Austin Buhl)"));
  assert.ok(txt.includes("Novux Studios"));
  assert.ok(txt.includes("Released Isaac"));
  assert.ok(txt.includes("Graduate College"));
  assert.ok(txt.includes("Career in Numbers"));
  assert.equal(biographyFilename(s), "novux-studios-biography.pdf");
  assert.equal(biographyFilename(fresh(), "txt"), "novux-studios-biography.txt");
});

test("PDF text helpers wrap and sanitize", () => {
  const lines = wrapText("word ".repeat(80), 10, false, 200);
  assert.ok(lines.length > 3);
  assert.equal(pdfSafeText("2016\u20132020 \u00b7 Bachelor\u2019s \ud83c\udfc6"), "2016-2020 \u00b7 Bachelor's ");
  const small = Buffer.from(buildBiographyPdf(fresh())).toString("latin1");
  assert.ok(small.startsWith("%PDF-1.4"));
});

function retroHelpers() {
  const esc = (x) => String(x).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const btn = (label, action, id = "", cls = "") => '<button data-action="' + action + '" data-id="' + id + '" class="' + cls + '">' + label + "</button>";
  const panel = (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>";
  return { esc, btn, panel };
}

test("festival distributionOnly debut appears in filmography and retrospective with matching count and gross", () => {
  const s = fresh();
  s.week = 52 * 4 + 10;
  const debut = {
    id: 1,
    title: "Summer in Vienna",
    company: null,
    distributionOnly: true,
    rightsPackage: "Worldwide theatrical",
    release: 20,
    actualRelease: 20,
    stage: "Library",
    dom: 42000,
    int: 18000,
    quality: 74,
    critics: 76,
    founderRoles: ["Producer"],
  };
  s.films.push(debut);
  for (let i = 2; i <= 16; i++) {
    s.films.push({
      id: i,
      title: "Studio Picture " + i,
      company: null,
      release: 20 + i * 4,
      actualRelease: 20 + i * 4,
      stage: "Library",
      dom: 10000 + i * 100,
      int: 4000 + i * 50,
      quality: 70,
      founderRoles: ["Producer"],
    });
  }
  s.films.push(
    { id: 90, title: "Rival Pickup", company: 0, distributionOnly: true, release: 24, stage: "Library", dom: 9, int: 9, founderRoles: ["Producer"] },
    { id: 91, title: "Cancelled Pickup", company: null, distributionOnly: true, release: 24, stage: "Cancelled", dom: 8, int: 8, founderRoles: ["Producer"] },
    { id: 92, title: "Shelved Pickup", company: null, distributionOnly: true, release: 24, stage: "Shelved", dom: 7, int: 7, founderRoles: ["Producer"] },
    { id: 93, title: "Unreleased Pickup", company: null, distributionOnly: true, release: 400, stage: "Marketing", founderRoles: ["Producer"] },
    { id: 94, title: "Series Pickup", company: null, distributionOnly: true, series: true, release: 24, stage: "Library", dom: 6, int: 6, founderRoles: ["Showrunner"] },
  );

  const filmography = founderFilmography(s, "All").filter((x) => x.kind === "Film" && x.stage !== "Shelved");
  const r = buildRetrospective(s);
  const filmEvents = r.events.filter((e) => e.kind === "Film");
  const filmographyGross = filmography.reduce((n, x) => n + (x.totalGross || 0), 0);

  assert.equal(filmography.length, 16);
  assert.ok(filmography.some((x) => x.title === "Summer in Vienna"), "debut festival pickup is in Personal Filmography");
  assert.equal(r.header.filmsReleased, 16);
  assert.equal(filmEvents.length, 16);
  assert.ok(r.events.some((e) => e.title === "Released Summer in Vienna"), "debut festival pickup is on the retrospective timeline");
  assert.equal(r.header.careerBoxOffice, filmographyGross);
  assert.ok(!r.events.some((e) => /Rival Pickup|Cancelled Pickup|Shelved Pickup|Unreleased Pickup|Series Pickup/.test(e.title)));

  const html = retrospectivePanel(s, {}, retroHelpers());
  assert.match(html, /Released Summer in Vienna/);
  assert.match(html, /Studio Picture 16/);
  assert.equal((html.match(/class="retro-event retro-film"/g) || []).length >= 16, true);
});

test("Lifetime Achievement and Hall of Fame appear once even when career timeline already lists them", () => {
  const s = fresh();
  s.week = 200;
  const c = initCareer(s);
  c.lifetimeAchievement = { week: 160, year: 2019, citation: "Honored for enduring creative excellence and box office impact." };
  c.hallOfFame = { week: 180, year: 2019, citation: "Inducted into the Cinema Hall of Fame." };
  c.milestones.push(
    { id: "lifetime_achievement", label: "Lifetime Achievement Award", detail: "Conferred the Academy Lifetime Achievement Award.", week: 160 },
    { id: "hall_of_fame", label: "Hall of Fame Inductee", detail: "Inducted into the Cinema Hall of Fame.", week: 180 },
    { id: "lifetime_achievement", label: "Lifetime Achievement Award", detail: "Duplicate milestone.", week: 161 },
    { id: "hall_of_fame", label: "Hall of Fame Inductee", detail: "Duplicate milestone.", week: 181 },
  );
  c.timeline.push(
    { id: "ms_lifetime_achievement", week: 160, year: 2019, category: "Legacy", title: "Lifetime Achievement Award", detail: "Conferred the Academy Lifetime Achievement Award." },
    { id: "ms_hall_of_fame", week: 180, year: 2019, category: "Legacy", title: "Hall of Fame Inductee", detail: "Inducted into the Cinema Hall of Fame." },
    { id: "m_lifetime_achievement", week: 160, year: 2019, category: "Legacy", title: "Academy Lifetime Achievement Award", detail: "Older save duplicate." },
    { id: "m_hall_of_fame", week: 180, year: 2019, category: "Legacy", title: "Cinema Hall of Fame Induction", detail: "Older save duplicate." },
  );

  const beforeCareer = initCareer(s);
  assert.equal(beforeCareer.milestones.filter((m) => m.id === "lifetime_achievement").length, 1);
  assert.equal(beforeCareer.milestones.filter((m) => m.id === "hall_of_fame").length, 1);
  checkCareerMilestones(s);
  syncCareerTimeline(s);
  checkCareerMilestones(s);
  assert.equal(s.career.milestones.filter((m) => m.id === "lifetime_achievement").length, 1);
  assert.equal(s.career.milestones.filter((m) => m.id === "hall_of_fame").length, 1);
  assert.equal(s.career.timeline.filter((t) => t.id === "ms_lifetime_achievement").length, 1);
  assert.equal(s.career.timeline.filter((t) => t.id === "ms_hall_of_fame").length, 1);

  const r = buildRetrospective(s);
  const lifetime = r.events.filter((e) => /lifetime achievement/i.test(e.title));
  const hof = r.events.filter((e) => /hall of fame/i.test(e.title));
  assert.equal(lifetime.length, 1, lifetime.map((e) => e.title).join(" | "));
  assert.equal(hof.length, 1, hof.map((e) => e.title).join(" | "));
  assert.equal(lifetime[0].title, "Academy Lifetime Achievement Award");
  assert.equal(hof[0].title, "Cinema Hall of Fame Induction");
});
