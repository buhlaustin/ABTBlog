import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { office } from "../work/studio-empire/empire-ui.js";
import { getIpMarketCatalog, renderIpMarketCatalogHtml } from "../work/studio-empire/ip-market-ui.js";
import {
  syncRealAdaptationRights,
  REAL_ADAPTATION_RIGHTS,
  marketCategories,
} from "../work/studio-empire/ip-market.js";
import { readFileSync } from "node:fs";

function studio(opts = {}) {
  const s = create(
    {
      studio: "Market Pictures",
      producer: "Austin Buhl",
      level: 1,
      cash: "1000000",
      year: 2026,
      mode: "Sandbox",
      ...opts,
    },
    4242,
  );
  return migrate(s);
}

const realOf = (s) => s.empire.ips.filter((x) => x.realWorld);

test("historical and foundation modes list a rich, era-gated real-world roster", () => {
  for (const timeline of ["historical", "foundation"]) {
    const now = studio({ timeline, year: 2026 });
    const real = realOf(now);
    assert.ok(real.length >= 250, timeline + " 2026 roster too small: " + real.length);
    const cats = new Set(real.map((x) => x.category));
    for (const c of marketCategories) assert.ok(cats.has(c), timeline + " missing " + c);
    const types = new Set(real.map((x) => x.type));
    for (const t of ["Novel", "Book series", "Comic book", "Graphic novel", "Video game", "Stage play", "Biography", "Dormant franchise"])
      assert.ok(types.has(t), timeline + " missing type " + t);
    assert.ok(real.some((x) => x.price >= 150 && x.price <= 500), "affordable tier missing");
    assert.ok(real.some((x) => x.price >= 5000 && x.price <= 25000), "blockbuster tier missing");
    assert.ok(real.some((x) => x.price > 25000), "top blockbuster tier missing");
    for (const title of ["Dune", "Foundation", "The Three-Body Problem", "Neuromancer", "Hyperion", "Project Hail Mary", "Invincible", "Saga", "Watchmen", "BioShock", "Mass Effect", "Elden Ring", "Hamlet", "Moneyball"])
      assert.ok(real.some((x) => x.title === title), timeline + " missing " + title);

    const past = studio({ timeline, year: 1995 });
    const pastReal = realOf(past);
    assert.ok(pastReal.length >= 120, timeline + " 1995 roster too small");
    assert.ok(pastReal.every((x) => x.published <= 1995), "future property leaked into 1995");
    assert.ok(!pastReal.some((x) => x.title === "Project Hail Mary"));
    assert.ok(!pastReal.some((x) => x.title === "Elden Ring"));
    assert.ok(pastReal.some((x) => x.title === "Dune"));
    assert.ok(pastReal.some((x) => x.title === "Neuromancer"));
  }
});

test("newly published properties rotate in as the simulation years pass", () => {
  const s = studio({ timeline: "foundation", year: 1995 });
  assert.ok(!realOf(s).some((x) => x.title === "Project Hail Mary"));
  const before = realOf(s).length;
  const owned = JSON.parse(JSON.stringify(s.empire.ips[0]));
  s.week = 52 * 27; // 2022
  syncRealAdaptationRights(s);
  const after = realOf(s);
  assert.ok(after.length > before, "roster did not grow with the years");
  assert.ok(after.some((x) => x.title === "Project Hail Mary"), "2021 novel missing in 2022");
  const keys = after.map((x) => x.realKey);
  assert.equal(new Set(keys).size, keys.length, "duplicate real-world listings");
  assert.deepEqual(s.empire.ips[0], owned, "rotation must not alter existing listings");
  const n = s.empire.ips.length;
  syncRealAdaptationRights(s);
  assert.equal(s.empire.ips.length, n, "repeat sync duplicated listings");
});

test("fictional mode stays purely fictional", () => {
  let s = studio({ timeline: "fictional", year: 2026 });
  assert.equal(realOf(s).length, 0);
  s = command(s, "advance", { weeks: 60 });
  assert.equal(realOf(s).length, 0);
  const titles = new Set(REAL_ADAPTATION_RIGHTS.map((r) => r.title));
  assert.ok(!s.empire.ips.some((x) => titles.has(x.title)));
  assert.equal(s.empire.ips.length >= 16, true);
});

test("existing saves with the old marketplace pool upgrade cleanly", () => {
  for (const timeline of ["historical", "foundation"]) {
    const s = studio({ timeline, year: 2026 });
    // Simulate a pre-expansion save: only the original procedural pool, with deals.
    s.empire.ips = s.empire.ips.filter((x) => !x.realWorld);
    assert.equal(s.empire.ips.length, 16);
    Object.assign(s.empire.ips[0], { deal: "Purchase", paid: 100, end: 0, deadline: 0 });
    Object.assign(s.empire.ips[1], { deal: "Option", paid: 50, deadline: s.week + 52, end: s.week + 156 });
    s.empire.ips[2].rival = s.week + 78;
    s.empire.ips[2].bidder = 0;
    const snapshot = JSON.parse(JSON.stringify(s.empire.ips));
    const seed = s.empire.seed;
    const upgraded = migrate(JSON.parse(JSON.stringify(s)));
    assert.equal(upgraded.empire.seed, seed, "upgrade must not consume RNG");
    snapshot.forEach((old, i) => {
      assert.deepEqual(upgraded.empire.ips[i], old, "existing IP " + i + " changed");
      assert.equal(upgraded.empire.ips[i].id, i);
    });
    assert.ok(realOf(upgraded).length >= 250);
    upgraded.empire.ips.forEach((x, i) => assert.equal(x.id, i, "ids must match indexes"));
    const again = migrate(JSON.parse(JSON.stringify(upgraded)));
    assert.equal(again.empire.ips.length, upgraded.empire.ips.length, "second load duplicated listings");
  }
  const fic = studio({ timeline: "fictional" });
  fic.empire.ips = fic.empire.ips.filter((x) => !x.realWorld);
  const loaded = migrate(JSON.parse(JSON.stringify(fic)));
  assert.equal(realOf(loaded).length, 0);
});

test("purchasing, optioning and licensing real-world properties works end to end", () => {
  let s = studio({ timeline: "historical", year: 2026, cash: "1000000" });
  const find = (title) => s.empire.ips.find((x) => x.title === title);
  const dune = find("Dune");
  const hamlet = find("Hamlet");
  const bioshock = find("BioShock");
  assert.ok(dune && hamlet && bioshock);
  const cash0 = s.cash;
  s = command(s, "secure", { id: dune.id, term: "Purchase" });
  assert.equal(s.empire.ips[dune.id].deal, "Purchase");
  assert.ok(s.empire.ips[dune.id].brand != null);
  assert.ok(s.cash < cash0);
  assert.ok(s.brands.some((b) => b.title === "Dune"));

  s = command(s, "secure", { id: hamlet.id, term: "Option" });
  assert.equal(s.empire.ips[hamlet.id].deal, "Option");
  assert.equal(s.empire.ips[hamlet.id].deadline, s.week + 52);

  s = command(s, "secure", { id: bioshock.id, term: "Exclusive" });
  assert.equal(s.empire.ips[bioshock.id].deal, "Exclusive");

  const reloaded = migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(reloaded.empire.ips.find((x) => x.title === "Dune").deal, "Purchase");
  assert.equal(reloaded.empire.ips.find((x) => x.title === "Hamlet").deal, "Option");
  assert.equal(realOf(reloaded).length, realOf(s).length);
});

test("IP Marketplace stays its own nav item and offers search and category filters", () => {
  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  assert.ok(ui.includes('navItem(4) + navItem(28) + navItem(27) + navItem(21) + navItem(7)'), "IP Marketplace stays under Entertainment");
  const s = studio({ timeline: "foundation" });
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const views = office(s, {
    filters: {},
    btn: (label) => "<button>" + esc(label) + "</button>",
    field: () => "",
    form: (_a, body, label) => "<form>" + body + esc(label) + "</form>",
    go: () => "",
    stats: () => "",
    select: (_l, _k, opts) => "<select>" + opts.map((o) => "<option>" + esc(Array.isArray(o) ? o[1] : o) + "</option>").join("") + "</select>",
    table: () => "",
    panel: (title, body) => "<section><h2>" + esc(title) + "</h2>" + body + "</section>",
    esc,
    money: (n) => "$" + n,
  }).views;
  const html = views[0]() + renderIpMarketCatalogHtml();
  assert.ok(html.includes("data-ip-market-search"));
  assert.ok(html.includes("data-ip-market-category"));
  assert.ok(html.includes("Dune"));
  assert.ok(html.includes("BioShock"));
  const duneAt = html.indexOf(">Dune");
  const firstProcedural = s.empire.ips.find((x) => !x.realWorld);
  assert.ok(duneAt >= 0 && duneAt < html.indexOf(esc(firstProcedural.title)), "real-world rights should be listed ahead of procedural ones");
});

test("installment titles are sold as franchise-level rights", () => {
  const titles = new Set(REAL_ADAPTATION_RIGHTS.map((r) => r.title));
  for (const t of ["Grand Theft Auto", "Super Mario", "Metal Gear", "Red Dead", "Baldur's Gate", "Alan Wake", "The Chronicles of Narnia", "Tarzan", "NieR", "Horizon", "Cyberpunk"])
    assert.ok(titles.has(t), "missing franchise " + t);
  for (const t of ["Grand Theft Auto III", "Super Mario Bros.", "Metal Gear Solid", "Red Dead Redemption", "Red Dead Redemption 2", "Baldur's Gate 3", "Alan Wake 2", "The Lion, the Witch and the Wardrobe", "Tarzan of the Apes", "NieR: Automata", "Horizon Zero Dawn", "Cyberpunk 2077"])
    assert.ok(!titles.has(t), "installment title still sold: " + t);
  assert.equal(REAL_ADAPTATION_RIGHTS.find((r) => r.title === "Grand Theft Auto").year, 1997);
  const installment = /\b(II|III|IV|V|VI|VII|VIII|IX|X|\d)\b$/;
  for (const r of REAL_ADAPTATION_RIGHTS)
    if (r.category === "Video games") assert.ok(!installment.test(r.title), "sequel-numbered game " + r.title);
  const keys = REAL_ADAPTATION_RIGHTS.map((r) => r.key);
  assert.equal(new Set(keys).size, keys.length, "duplicate franchise keys");
});

test("Marvel rights follow film-rights packages with fixed licensors", () => {
  const byTitle = new Map(REAL_ADAPTATION_RIGHTS.map((r) => [r.title, r]));
  const sony = byTitle.get("Spider-Man");
  assert.ok(sony);
  assert.equal(sony.holder, "Sony / Columbia Pictures");
  for (const c of ["Peter Parker", "Miles Morales", "Venom", "Carnage", "Green Goblin", "Doctor Octopus"])
    assert.ok(sony.description.includes(c), "Spider-Man package missing " + c);
  assert.equal(sony.price, 8000000, "Spider-Man mature buyout is $8B");
  const marvel = {
    "The Avengers": [15000000, 15000000],
    "X-Men": [4000000, 4000000],
    "Fantastic Four": [2000000, 2000000],
    "Guardians of the Galaxy": [150000, 600000],
    Blade: [30000, 150000],
    Daredevil: [30000, 150000],
    "Ghost Rider": [30000, 150000],
    "The Punisher": [30000, 150000],
    Eternals: [30000, 150000],
  };
  for (const [t, [lo, hi]] of Object.entries(marvel)) {
    const r = byTitle.get(t);
    assert.ok(r, "missing Marvel package " + t);
    assert.equal(r.holder, "Marvel", t + " licensor");
    assert.ok(r.price >= lo && r.price <= hi, t + " price " + r.price);
  }
  const avengers = byTitle.get("The Avengers").description;
  for (const c of ["Iron Man", "Captain America", "Thor", "Hulk", "Black Widow", "Hawkeye", "Ant-Man", "Doctor Strange", "Black Panther", "Captain Marvel", "Shang-Chi"])
    assert.ok(avengers.includes(c), "Avengers package missing " + c);
  assert.ok(!avengers.includes("Guardians") && !avengers.includes("Eternals"), "Guardians and Eternals are separate packages");
  const xmen = byTitle.get("X-Men").description;
  for (const c of ["Wolverine", "Deadpool", "New Mutants"]) assert.ok(xmen.includes(c));
  assert.ok(byTitle.get("Daredevil").description.includes("Elektra"));
  for (const t of ["Iron Man", "Thor", "Captain America", "Black Panther", "Deadpool", "Wolverine", "Hulk", "The Incredible Hulk", "Venom", "Doctor Strange", "Ant-Man", "Captain Marvel", "Black Widow", "Hawkeye", "Elektra", "Silver Surfer"])
    assert.ok(!byTitle.has(t), "individual Marvel character sold separately: " + t);
  // Licensors do not switch by era: the same holder applies at every start year.
  for (const year of [1980, 1995, 2005, 2016, 2026]) {
    const s = studio({ timeline: "historical", year });
    const sp = s.empire.ips.find((x) => x.title === "Spider-Man");
    if (sp) assert.equal(sp.holder, "Sony / Columbia Pictures");
    for (const x of realOf(s)) if (x.holder === "Sony / Columbia Pictures") assert.equal(x.title, "Spider-Man");
  }
});

test("realistic price tiers: public domain is free, crown jewels reach post-MCU valuations", () => {
  for (const r of REAL_ADAPTATION_RIGHTS) {
    if (r.tier === "pd" || r.holder === "Public domain") assert.equal(r.price, 0, r.title + " public-domain price " + r.price);
    else assert.ok(r.price >= 250, r.title + " below $250K");
  }
  const mature = {
    "Pokémon": 25000000,
    "The Avengers": 15000000,
    "Star Wars": 12000000,
    "Spider-Man": 8000000,
    "Harry Potter": 8000000,
    Batman: 6000000,
    "Grand Theft Auto": 5000000,
    "X-Men": 4000000,
    "Jurassic Park": 3000000,
    "Fantastic Four": 2000000,
  };
  for (const [t, p] of Object.entries(mature)) assert.equal(REAL_ADAPTATION_RIGHTS.find((r) => r.title === t).price, p, t + " mature buyout");
  for (const t of ["Grand Theft Auto", "The Avengers", "Spider-Man", "Batman", "Superman", "X-Men", "Harry Potter", "The Lord of the Rings", "Pokémon", "Super Mario", "The Legend of Zelda"])
    assert.ok(REAL_ADAPTATION_RIGHTS.find((r) => r.title === t).price >= 100000, t + " should cost $100M+");
  const ui = readFileSync(new URL("../work/studio-empire/ip-market-ui.js", import.meta.url), "utf8");
  for (const label of ["Under $1M", "Free (Public Domain)", "Under $1M", "$1M–$25M", "$25M–$150M", "$150M–$1B", "$1B+"]) assert.ok(ui.includes(label), "price filter missing " + label);
  assert.ok(!ui.includes("Under $500K"));
});

test("rival studios never reserve IP Marketplace real-world rights, but still buy at festivals", () => {
  let s = studio({ timeline: "historical", year: 2016, cash: "1000000" });
  const avengers = s.empire.ips.find((x) => x.title === "The Avengers");
  avengers.rival = s.week + 78;
  avengers.bidder = 0;
  let rivalFestivalBuys = 0;
  let proceduralReserved = 0;
  for (let i = 0; i < 30; i++) {
    s = command(s, "advance", { weeks: 4 });
    for (const x of realOf(s)) assert.ok(!x.rival || x.deal, "rival reserved " + x.title + " at week " + s.week);
    proceduralReserved += s.empire.ips.filter((x) => !x.realWorld && x.rival > s.week).length;
  }
  const newsText = [...(s.news || []), ...(s.log || [])].map((n) => (typeof n === "string" ? n : n.text || ""));
  rivalFestivalBuys = newsText.filter((t) => /Festival · .+ buys /.test(t)).length + (s.competition || []).filter((f) => f.premiere).length;
  assert.ok(rivalFestivalBuys > 0, "rival studios should still buy films at festivals");
  assert.ok(proceduralReserved > 0, "simulated marketplace rival reservations should continue");
  assert.ok(!s.empire.ips.some((x) => x.realWorld && x.rival && !x.deal));
});

test("older saves upgrade installment titles, prices and rival holds without breaking player deals", () => {
  const s = studio({ timeline: "historical", year: 2026 });
  const ips = s.empire.ips;
  const gta = ips.find((x) => x.title === "Grand Theft Auto");
  Object.assign(gta, { realKey: "grand-theft-auto-iii", title: "Grand Theft Auto III", price: 9000, published: 2001 });
  const rdr = ips.find((x) => x.title === "Red Dead");
  Object.assign(rdr, { realKey: "red-dead-redemption", title: "Red Dead Redemption", price: 14000 });
  ips.push({ ...JSON.parse(JSON.stringify(rdr)), id: ips.length, realKey: "red-dead-redemption-2", title: "Red Dead Redemption 2", price: 16000 });
  const avengers = ips.find((x) => x.title === "The Avengers");
  avengers.rival = s.week + 78;
  avengers.bidder = 0;
  avengers.price = 26000;
  ips.push({ ...JSON.parse(JSON.stringify(avengers)), id: ips.length, realKey: "iron-man", title: "Iron Man", price: 18000, rival: 0 });
  const dune = ips.find((x) => x.title === "Dune");
  Object.assign(dune, { deal: "Purchase", paid: 14000, price: 14000, end: 0, deadline: 0 });
  const before = ips.length;
  const up = migrate(JSON.parse(JSON.stringify(s)));
  const live = up.empire.ips.filter((x) => !x.retired);
  assert.ok(live.some((x) => x.title === "Grand Theft Auto"));
  assert.ok(!live.some((x) => /Grand Theft Auto III|Red Dead Redemption|Iron Man/.test(x.title)), "legacy installment still listed");
  assert.equal(live.filter((x) => x.title === "Red Dead").length, 1, "Red Dead duplicated");
  const upAv = up.empire.ips.find((x) => x.title === "The Avengers");
  assert.ok(!upAv.rival, "stale rival hold on The Avengers not cleared");
  assert.equal(upAv.price, 15000000);
  assert.equal(live.find((x) => x.title === "Grand Theft Auto").price, 5000000);
  const upDune = up.empire.ips.find((x) => x.title === "Dune");
  assert.equal(upDune.deal, "Purchase");
  assert.equal(upDune.paid, 14000);
  assert.equal(upDune.price, 14000, "owned rights keep their signed price");
  assert.ok(up.empire.ips.length >= before);
  up.empire.ips.forEach((x, i) => assert.equal(x.id, i));
  const again = migrate(JSON.parse(JSON.stringify(up)));
  assert.equal(again.empire.ips.length, up.empire.ips.length, "second load duplicated listings");
  assert.equal(again.empire.ips.filter((x) => !x.retired && x.title === "Red Dead").length, 1);

  // A player who signed an individual Marvel character keeps that deal.
  const s2 = studio({ timeline: "historical", year: 2026 });
  const iron = s2.empire.ips.find((x) => x.title === "The Avengers");
  s2.empire.ips.push({ ...JSON.parse(JSON.stringify(iron)), id: s2.empire.ips.length, realKey: "deadpool", title: "Deadpool", deal: "Option", paid: 2000, price: 9000 });
  const up2 = migrate(JSON.parse(JSON.stringify(s2)));
  const dp = up2.empire.ips.find((x) => x.realKey === "deadpool");
  assert.equal(dp.deal, "Option");
  assert.equal(dp.title, "Deadpool");
  assert.ok(!dp.retired);
});

import { quoteIP } from "../work/studio-empire/empire.js";
import { dynamicBuyout, PACKAGE_ROSTERS } from "../work/studio-empire/ip-market.js";

const renderMarket = (s) => {
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  return office(s, {
    filters: {},
    btn: (label, action, id) => "<button data-action=\"" + action + "\" data-id=\"" + id + "\">" + esc(label) + "</button>",
    field: () => "",
    form: (a, body, label, id) => "<form data-action=\"" + a + "\" data-id=\"" + id + "\">" + body + esc(label) + "</form>",
    go: () => "",
    stats: () => "",
    select: (_l, k, opts) => "<select name=\"" + k + "\">" + opts.map((o) => "<option>" + esc(Array.isArray(o) ? o[1] : o) + "</option>").join("") + "</select>",
    table: () => "",
    panel: (title, body) => "<section><h3>" + esc(title) + "</h3>" + body + "</section>",
    esc,
    money: (n) => "$" + n,
  }).views[0]() + renderIpMarketCatalogHtml();
};

test("catalog is a huge, curated, duplicate-free franchise-level roster", () => {
  assert.ok(REAL_ADAPTATION_RIGHTS.length >= 500, "catalog should hold 500+ franchises, got " + REAL_ADAPTATION_RIGHTS.length);
  const titles = REAL_ADAPTATION_RIGHTS.map((r) => r.title.toLowerCase());
  assert.equal(new Set(titles).size, titles.length, "duplicate titles");
  const cats = new Set(REAL_ADAPTATION_RIGHTS.map((r) => r.category));
  for (const c of ["Comics & graphic novels", "Video games", "Novels & series", "Anime & manga", "Classic franchises", "Television", "Tabletop & toys", "Stage", "Biography & non-fiction"])
    assert.ok(cats.has(c), "missing category " + c);
  for (const t of ["Justice League", "The Flash", "Green Lantern", "Aquaman", "Teen Titans", "Death Note", "Cowboy Bebop", "Neon Genesis Evangelion", "Jujutsu Kaisen", "Chainsaw Man", "Sailor Moon", "Bleach", "Dungeons & Dragons", "Warhammer 40,000", "Magic: The Gathering", "Transformers", "Gears of War", "Minecraft", "Call of Duty", "Warcraft", "Diablo", "StarCraft", "League of Legends", "James Bond", "Mission: Impossible", "John Wick", "Fast & Furious", "Star Wars", "Star Trek", "Alien", "Predator", "Terminator", "Mad Max", "The Matrix", "Percy Jackson", "The Stormlight Archive"])
    assert.ok(REAL_ADAPTATION_RIGHTS.some((r) => r.title === t), "missing " + t);
  for (const t of ["Batman", "Superman", "Wonder Woman", "Justice League"])
    assert.equal(REAL_ADAPTATION_RIGHTS.find((r) => r.title === t).holder, "DC / Warner Bros.");
  for (const t of ["Dragon Ball", "One Piece", "Naruto", "Demon Slayer"])
    assert.equal(REAL_ADAPTATION_RIGHTS.find((r) => r.title === t).category, "Anime & manga");
  const sequel = /\b(II|III|IV|VI|VII|VIII|IX)\b$/;
  for (const r of REAL_ADAPTATION_RIGHTS) assert.ok(!sequel.test(r.title), "installment title " + r.title);
});

test("dynamic pricing: crown jewels cost less in 2016 than at 2022+ peak, public domain stays $0", () => {
  const spidey = REAL_ADAPTATION_RIGHTS.find((r) => r.title === "Spider-Man");
  assert.ok(dynamicBuyout(spidey, 2016) < dynamicBuyout(spidey, 2022), "Spider-Man 2016 should cost less than 2022");
  assert.equal(dynamicBuyout(spidey, 2022), 8000000);
  assert.equal(dynamicBuyout(spidey, 2026), 8000000);
  const s2016 = studio({ timeline: "historical", year: 2016 });
  const s2026 = studio({ timeline: "historical", year: 2026 });
  const p = (s, t) => s.empire.ips.find((x) => x.title === t).price;
  assert.ok(p(s2016, "Spider-Man") < p(s2026, "Spider-Man"));
  assert.equal(p(s2026, "The Avengers"), 15000000);
  assert.equal(p(s2026, "Pokémon"), 25000000);
  for (const s of [s2016, s2026]) for (const x of realOf(s)) if (x.tier === "pd") assert.equal(x.price, 0);
  // Prices rise as the years pass.
  let s = studio({ timeline: "foundation", year: 2000 });
  const before = p(s, "Batman");
  s.week = 52 * 24;
  syncRealAdaptationRights(s);
  assert.ok(p(s, "Batman") > before, "Batman should appreciate toward its mature value");
});

test("license and option fees stay proportional to the dynamic buyout", () => {
  const s = studio({ timeline: "historical", year: 2026, cash: "100000000" });
  const av = s.empire.ips.find((x) => x.title === "The Avengers");
  const buy = quoteIP(s, av, "Purchase");
  const lic = quoteIP(s, av, "Exclusive");
  const opt = quoteIP(s, av, "Option");
  assert.ok(lic / buy >= 0.08 && lic / buy <= 0.15, "license ratio " + lic / buy);
  assert.ok(opt / buy >= 0.015 && opt / buy <= 0.03, "option ratio " + opt / buy);
  for (const n of [buy, lic, opt]) assert.ok(Number.isSafeInteger(n) && n > 0);
});

test("public-domain classics are free, non-exclusive and claimable with $0 cash", () => {
  let s = studio({ timeline: "historical", year: 2026, cash: "0" });
  s.cash = 0;
  const hamlet = s.empire.ips.find((x) => x.title === "Hamlet");
  assert.equal(hamlet.price, 0);
  for (const t of ["Purchase", "Exclusive", "Option"]) assert.equal(quoteIP(s, hamlet, t), 0);
  s = command(s, "secure", { id: hamlet.id, term: "Purchase" });
  const claimed = s.empire.ips[hamlet.id];
  assert.equal(claimed.deal, "Purchase");
  assert.equal(s.cash, 0);
  assert.ok(s.brands.some((b) => b.title === "Hamlet"));
  const html = renderMarket(s);
  assert.ok(html.includes("Non-exclusive adaptation"));
  assert.ok(html.includes("Adapt ($0)"));
  assert.ok(html.includes("Non-exclusive · Public Domain ($0)"));
  assert.ok(!html.includes("Buy outright"));
});

test("acquiring a universe package seeds its included characters under the brand", () => {
  let s = studio({ timeline: "historical", year: 2026, cash: "100000000" });
  s.cash = 100000000;
  const av = s.empire.ips.find((x) => x.title === "The Avengers");
  s = command(s, "secure", { id: av.id, term: "Purchase" });
  const brand = s.empire.ips[av.id].brand;
  const names = s.characters.filter((c) => c.brand === brand).map((c) => c.name);
  for (const c of ["Iron Man", "Captain America", "Thor", "Hulk", "Black Widow", "Doctor Strange", "Black Panther"])
    assert.ok(names.includes(c), "Avengers brand missing " + c + ": " + names.join(", "));
  assert.equal(new Set(names).size, names.length, "duplicate characters");
  const reloaded = migrate(JSON.parse(JSON.stringify(s)));
  const again = reloaded.characters.filter((c) => c.brand === brand).map((c) => c.name);
  assert.equal(again.length, names.length, "reload duplicated package characters");
  for (const t of ["Spider-Man", "X-Men", "Fantastic Four", "Guardians of the Galaxy", "Batman", "Justice League"])
    assert.ok(PACKAGE_ROSTERS[t]?.length >= 2, "roster missing for " + t);
});

test("redesigned marketplace renders deal cards, tabs, pills, sorting and pagination", () => {
  const s = studio({ timeline: "historical", year: 2026 });
  const html = renderMarket(s);
  for (const needle of [
    "ipm-card", "ipm-kpis", "Available Rights", "Owned & Active Deals", "Affordable Now", "Showing",
    "Featured Franchises", "Browse by Category", "Affordable Opportunities", "My Rights Portfolio",
    "Comics &amp; Superheroes", "Anime &amp; Manga", "Free Public Domain", "data-ipm-sort", "Prestige / Popularity",
    "Price: Low to High", "Newest", "A–Z", "Affordable now", "Owned / Active", "data-ipm-page=\"next\"",
    "ipm-pricing", "Buyout", "License", "Option", "Iron Man", "Franchise potential", "Audience",
  ]) assert.ok(html.includes(needle), "marketplace missing " + needle);
  assert.ok(!html.includes("<details><summary>" + "Dune"), "old accordion rows should be gone");
  const cards = html.split('class="ipm-card').length - 1;
  assert.ok(cards >= 1, "expected featured deal cards, got " + cards);
  // The catalog grid mounts only the current page (24 cards) in the browser;
  // the full catalog lives in the model that drives filtering and pagination.
  const catalog = getIpMarketCatalog();
  assert.ok(catalog.entries.length >= 500, "expected full catalog model, got " + catalog.entries.length);
  assert.ok(html.includes('data-ipm-grid'), "expected catalog grid container");
  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  assert.ok(ui.includes("IPM_PAGE_SIZE = 24"));
  assert.ok(ui.includes("applyIpMarketFilters();"));
});

test("The 100 is a Dormant franchise in the IP Marketplace, era-gated to 2013 and purchasable or licensable", () => {
  const r = REAL_ADAPTATION_RIGHTS.find((x) => x.title === "The 100");
  assert.ok(r, "The 100 missing from the IP Marketplace catalog");
  assert.equal(r.key, "the-100");
  assert.equal(r.type, "Dormant franchise");
  assert.equal(r.hero, "Clarke Griffin");
  assert.equal(r.genre, "Sci-Fi");
  assert.equal(r.year, 2013);
  assert.equal(r.category, "Television");
  assert.equal(r.tier, "mid");
  assert.ok(r.price >= 250, "The 100 should be a paid right");

  // Not listed before the 2013 novel; listed for 2016+ and modern starts.
  const early = studio({ timeline: "historical", year: 2012 });
  assert.ok(!early.empire.ips.some((x) => x.title === "The 100" && !x.retired), "The 100 listed before 2013");
  for (const year of [2016, 2026]) {
    const s = studio({ timeline: "historical", year, cash: "1000000" });
    const ip = s.empire.ips.find((x) => x.title === "The 100" && !x.retired);
    assert.ok(ip, "The 100 missing from a " + year + " start");
    assert.equal(ip.type, "Dormant franchise");
    assert.ok(!ip.deal, "The 100 should start available");
    for (const t of ["Purchase", "Exclusive", "Option"]) {
      const q = quoteIP(s, ip, t);
      assert.ok(Number.isSafeInteger(q) && q > 0, "The 100 " + t + " quote " + q);
    }
  }

  // An existing save created before The 100 was added picks it up on load without shifting other listings.
  const fresh = studio({ timeline: "historical", year: 2016, cash: "1000000" });
  const old = JSON.parse(JSON.stringify(fresh));
  old.empire.ips = old.empire.ips.filter((x) => x.title !== "The 100");
  const idsBefore = old.empire.ips.map((x) => [x.id, x.title]);
  const loaded = migrate(old);
  const added = loaded.empire.ips.filter((x) => x.title === "The 100" && !x.retired);
  assert.equal(added.length, 1, "existing save should gain exactly one The 100 listing");
  for (const [id, title] of idsBefore) assert.equal(loaded.empire.ips.find((x) => x.id === id)?.title, title, "listing id " + id + " shifted");

  let bought = studio({ timeline: "historical", year: 2016, cash: "1000000" });
  const target = bought.empire.ips.find((x) => x.title === "The 100");
  bought = command(bought, "secure", { id: target.id, term: "Purchase" });
  assert.equal(bought.empire.ips[target.id].deal, "Purchase");
  assert.ok(bought.brands.some((b) => b.title === "The 100"));

  let licensed = studio({ timeline: "historical", year: 2026, cash: "1000000" });
  const lt = licensed.empire.ips.find((x) => x.title === "The 100");
  licensed = command(licensed, "secure", { id: lt.id, term: "Exclusive" });
  assert.equal(licensed.empire.ips[lt.id].deal, "Exclusive");

  const fictional = studio({ timeline: "fictional", year: 2026 });
  assert.ok(!fictional.empire.ips.some((x) => x.title === "The 100"), "The 100 should not appear in fictional timelines");
});
