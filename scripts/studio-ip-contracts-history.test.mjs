import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  IP_CATEGORY_LIST,
  initIpPortfolio,
  quoteIpLicense,
  migrateIpLicensePayments,
} from "../work/studio-empire/ip.js";
import {
  IP_CONTRACTS_TABS,
  IP_CONTRACTS_PAGE_SIZE,
  ipPortfolioPanel,
} from "../work/studio-empire/phase4b-ui.js";
import { IP_ARM_KIND, boostedIpLicenseIncome } from "../work/studio-empire/operating-division-benefits.js";

const act = (s, a, d = {}) => Object.assign(s, command(s, a, d));
const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
const esc = (x) =>
  String(x ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const helpers = {
  panel: (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>",
  stats: (items) =>
    '<div class="stats">' +
    items.map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>").join("") +
    "</div>",
  table: (cols, rows) =>
    rows.length
      ? '<div class="scroll"><table><thead><tr>' +
        cols
          .split("|")
          .map((c) => "<th>" + c + "</th>")
          .join("") +
        "</tr></thead><tbody>" +
        rows.map((row) => "<tr>" + row.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
        "</tbody></table></div>"
      : "<p>No entries yet.</p>",
  btn: (label, action, id = "", cls = "") =>
    '<button type="button" class="' + cls + '" data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  form: (action, html, label, id = "") =>
    '<form data-action="' + action + '" data-id="' + id + '">' + html + '<button class="gold">' + label + "</button></form>",
  field: (label, key, value = "") => "<label>" + label + '<input name="' + key + '" value="' + esc(value) + '"></label>',
  select: (label, key, opts) =>
    "<label>" +
    label +
    '<select name="' +
    key +
    '">' +
    opts.map((o) => '<option value="' + esc(o) + '">' + esc(o) + "</option>").join("") +
    "</select></label>",
  esc,
  money,
};

function freshStudio() {
  return create({
    studio: "Novux Pictures",
    producer: "Austin Buhl",
    level: "1",
    cash: "400000",
    seed: 4242,
    year: 2026,
    mode: "Sandbox",
    unlimited: true,
    accept: true,
  });
}

function withIp(s, title = "Aether Chronicles") {
  act(s, "commissionOriginalIp", {
    title,
    genre: "Sci-Fi",
    budget: 800,
    premise: "A dynasty across five galaxies.",
    creativeApproval: true,
  });
  return initIpPortfolio(s).entries.find((e) => e.title === title);
}

function ledgerLicensingIncome(s) {
  return (s.ledger || [])
    .filter((row) => /^IP License Upfront · |^IP Royalties · /.test(row?.[1] || ""))
    .reduce((n, row) => n + (Number(row[2]) || 0), 0);
}

function contractsHtml(s, state = {}) {
  return ipPortfolioPanel(s, helpers, { ipSubTab: "contracts", ...state });
}

test("Contracts & History renders three sub-tabs, filters, empty states, and persisted tab/page", () => {
  assert.deepEqual(
    IP_CONTRACTS_TABS.map(([id]) => id),
    ["active", "adaptations", "activity"],
  );
  assert.equal(IP_CONTRACTS_PAGE_SIZE, 10);

  const s = freshStudio();
  const ipA = withIp(s, "Aether Chronicles");
  const ipB = withIp(s, "Starfall Protocol");

  const empty = contractsHtml(s);
  assert.match(empty, /data-action="ipContractsTab" data-id="active"/);
  assert.match(empty, /data-action="ipContractsTab" data-id="adaptations"/);
  assert.match(empty, /data-action="ipContractsTab" data-id="activity"/);
  assert.match(empty, /name="ipContractsIpFilter"/);
  assert.match(empty, />All IPs</);
  assert.match(empty, new RegExp(">" + ipA.title + "<"));
  assert.match(empty, /No active licensing deals/);
  assert.doesNotMatch(empty, /Active Licensing Contracts/);
  assert.doesNotMatch(empty, /Adaptation &amp; Licensing History|Adaptation & Licensing History/);

  const emptyAdapt = contractsHtml(s, { ipContractsTab: "adaptations" });
  assert.match(emptyAdapt, /No adaptations or releases yet/);
  const emptyLog = contractsHtml(freshStudio(), { ipContractsTab: "activity" });
  assert.match(emptyLog, /No licensing activity yet/);

  act(s, "licenseIpDeal", {
    ipId: ipA.id,
    category: "video_game",
    territory: "Worldwide",
    exclusive: true,
    termWeeks: 104,
  });
  act(s, "licenseIpDeal", {
    ipId: ipB.id,
    category: "comic_book",
    territory: "Worldwide",
    exclusive: true,
    termWeeks: 52,
  });

  const active = contractsHtml(s, { ipContractsTab: "active" });
  assert.match(active, /Aether Chronicles/);
  assert.match(active, /Starfall Protocol/);
  assert.match(active, /Video Games/);
  assert.match(active, /Comic Books/);

  const filtered = contractsHtml(s, { ipContractsTab: "active", ipContractsIpFilter: ipA.id });
  assert.match(filtered, /<td>Aether Chronicles<\/td>/);
  assert.doesNotMatch(filtered, /<td>Starfall Protocol<\/td>/);
  assert.match(filtered, new RegExp('value="' + ipA.id + '" selected'));

  const licensed = initIpPortfolio(s).entries.find((e) => e.id === ipB.id);
  licensed.licenses[0].active = false;
  licensed.licenses[0].endWeek = s.week;
  const afterExpiry = contractsHtml(s, { ipContractsTab: "active" });
  assert.match(afterExpiry, /Aether Chronicles/);
  assert.doesNotMatch(afterExpiry, /Comic Books/);

  const persisted = contractsHtml(s, {
    ipContractsTab: "activity",
    ipContractsPage: { active: 2, adaptations: 1, activity: 1 },
  });
  assert.match(persisted, /class="selected"[^>]*data-id="activity"|data-id="activity"[^>]*class="selected"/);
  assert.match(persisted, /License/);
  assert.doesNotMatch(persisted, /<th>Category<\/th>/);
  assert.match(persisted, /<th>Summary<\/th>/);
});

test("Contracts sub-tabs paginate at 10 rows and keep page state", () => {
  const s = freshStudio();
  const ip = withIp(s);
  const p = initIpPortfolio(s);
  for (let i = 0; i < 12; i++) {
    ip.licenses.push({
      id: "lic_page_" + i,
      ipId: ip.id,
      category: "merchandise",
      categoryLabel: "Merchandise",
      partner: "Partner " + i,
      territory: "Worldwide",
      exclusive: false,
      upfrontFee: 1000 + i,
      startWeek: i,
      releaseWeek: i + 6,
      endWeek: 200,
      quality: null,
      reception: "In Development",
      totalRoyalties: 0,
      active: true,
    });
    ip.adaptations.push({
      id: "ad_page_" + i,
      category: "merchandise",
      categoryLabel: "Merchandise",
      partner: "Partner " + i,
      releaseWeek: i + 6,
      quality: 70,
      upfrontFee: 1000 + i,
      totalRoyalties: 50 + i,
      reception: "Solid",
    });
    p.history.push({
      week: i,
      ipId: ip.id,
      kind: i === 11 ? "reversion" : "license",
      summary: "Event " + i,
    });
  }

  const page1 = contractsHtml(s, { ipContractsTab: "active", ipContractsPage: { active: 1, adaptations: 1, activity: 1 } });
  assert.match(page1, /Partner 11/);
  assert.match(page1, /Partner 2/);
  assert.doesNotMatch(page1, /Partner 1</);
  assert.match(page1, /data-action="ipContractsPage" data-id="active:2"/);
  assert.match(page1, /1–10 of 12/);

  const page2 = contractsHtml(s, { ipContractsTab: "active", ipContractsPage: { active: 2, adaptations: 1, activity: 1 } });
  assert.match(page2, /Partner 1/);
  assert.match(page2, /Partner 0/);
  assert.doesNotMatch(page2, /Partner 11/);
  assert.match(page2, /11–12 of 12/);
  assert.match(page2, /data-action="ipContractsPage" data-id="active:1"/);

  const adaptPage2 = contractsHtml(s, {
    ipContractsTab: "adaptations",
    ipContractsPage: { active: 1, adaptations: 2, activity: 1 },
  });
  assert.match(adaptPage2, /11–12 of 12/);
  assert.match(adaptPage2, /Royalties \/ Gross/);

  const logPage2 = contractsHtml(s, {
    ipContractsTab: "activity",
    ipContractsPage: { active: 1, adaptations: 1, activity: 2 },
  });
  assert.match(logPage2, /Event 1/);
  assert.match(logPage2, /Event 0/);
  assert.doesNotMatch(logPage2, /Event 11/);
  assert.match(logPage2, /11–13 of 13/);
  assert.match(logPage2, /Commission/);
});

test("in-house releases label worldwide box office as Gross while outside licenses stay royalties", () => {
  const s = freshStudio();
  const ip = withIp(s);
  act(s, "licenseIpDeal", {
    ipId: ip.id,
    category: "novel",
    termWeeks: 104,
    _forcedQuality: 80,
  });
  const live = initIpPortfolio(s).entries.find((e) => e.id === ip.id);
  live.licenses[0].settled = true;
  live.licenses[0].quality = 80;
  live.licenses[0].reception = "Acclaimed Hit";
  live.licenses[0].totalRoyalties = 420;
  live.adaptations.push({
    id: "ad_" + live.licenses[0].id,
    category: "novel",
    categoryLabel: "Novels & Publishing",
    partner: live.licenses[0].partner,
    releaseWeek: live.licenses[0].releaseWeek,
    quality: 80,
    upfrontFee: live.licenses[0].upfrontFee,
    totalRoyalties: 420,
    reception: "Acclaimed Hit",
  });
  live.adaptations.push({
    id: "ad_film_99",
    category: "film",
    categoryLabel: "Feature Film",
    title: "Aether Chronicles",
    partner: s.studio,
    releaseWeek: 12,
    quality: 74,
    upfrontFee: 0,
    totalRoyalties: 185000,
    reception: "Hit",
  });

  const html = contractsHtml(s, { ipContractsTab: "adaptations" });
  assert.match(html, /Royalties \/ Gross/);
  assert.match(html, /Gross \$185,000/);
  assert.match(html, /Royalties \$420/);
  assert.doesNotMatch(html, /Gross \$420/);
});

test("signed deal stores the boosted upfront that was actually paid", () => {
  let s = freshStudio();
  s = command(s, "createSubsidiary", { name: "Consumer Co", kind: IP_ARM_KIND });
  const ip = withIp(s);
  const base = quoteIpLicense(s, ip, "merchandise", { boosted: false });
  const paid = boostedIpLicenseIncome(s, "merchandise", base.upfrontFee);
  assert.ok(paid > base.upfrontFee);

  const cashBefore = s.cash;
  const lifetimeBefore = initIpPortfolio(s).totalLicensingRevenue || 0;
  act(s, "licenseIpDeal", { ipId: ip.id, category: "merchandise", termWeeks: 104 });
  const deal = initIpPortfolio(s).entries.find((e) => e.id === ip.id).licenses.at(-1);
  const ledger = (s.ledger || []).find((row) => String(row[1] || "").startsWith("IP License Upfront · " + ip.title));

  assert.equal(s.cash - cashBefore, paid);
  assert.equal(ledger[2], paid);
  assert.equal(deal.upfrontFee, paid);
  assert.equal(deal.baseUpfrontFee, base.upfrontFee);
  assert.equal(deal.quarterlyRoyaltyEst, boostedIpLicenseIncome(s, "merchandise", base.quarterlyRoyaltyEst));
  assert.equal(deal.baseQuarterlyRoyaltyEst, base.quarterlyRoyaltyEst);

  const html = contractsHtml(s, { ipContractsTab: "active" });
  assert.match(html, new RegExp(">" + money(paid).replace(/\$/g, "\\$") + "<"));
  assert.doesNotMatch(html, new RegExp(">" + money(base.upfrontFee).replace(/\$/g, "\\$") + "<"));

  assert.equal(initIpPortfolio(s).totalLicensingRevenue, lifetimeBefore + paid);
  assert.equal(initIpPortfolio(s).totalLicensingRevenue, ledgerLicensingIncome(s));
});

test("load migration corrects an old unboosted deal from the ledger and leaves lifetime income unchanged", () => {
  let s = freshStudio();
  s = command(s, "createSubsidiary", { name: "Consumer Co", kind: IP_ARM_KIND });
  const ip = withIp(s);
  const base = quoteIpLicense(s, ip, "merchandise", { boosted: false });
  act(s, "licenseIpDeal", { ipId: ip.id, category: "merchandise", termWeeks: 104 });

  const live = initIpPortfolio(s);
  const deal = live.entries.find((e) => e.id === ip.id).licenses[0];
  const paid = deal.upfrontFee;
  const lifetime = live.totalLicensingRevenue;
  assert.equal(paid, boostedIpLicenseIncome(s, "merchandise", base.upfrontFee));

  deal.upfrontFee = base.upfrontFee;
  deal.quarterlyRoyaltyEst = base.quarterlyRoyaltyEst;
  delete deal.baseUpfrontFee;
  delete deal.baseQuarterlyRoyaltyEst;
  live.entries.find((e) => e.id === ip.id).adaptations.push({
    id: "ad_" + deal.id,
    category: deal.category,
    categoryLabel: deal.categoryLabel,
    partner: deal.partner,
    releaseWeek: deal.releaseWeek,
    quality: 70,
    upfrontFee: base.upfrontFee,
    totalRoyalties: 0,
    reception: "Solid",
  });

  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  const migrated = initIpPortfolio(loaded);
  const fixed = migrated.entries.find((e) => e.id === ip.id).licenses[0];
  const adaptation = migrated.entries.find((e) => e.id === ip.id).adaptations.find((a) => a.id === "ad_" + deal.id);

  assert.equal(fixed.upfrontFee, paid);
  assert.equal(fixed.baseUpfrontFee, base.upfrontFee);
  assert.equal(adaptation.upfrontFee, paid);
  assert.equal(migrated.totalLicensingRevenue, lifetime);
  assert.equal(migrated.totalLicensingRevenue, ledgerLicensingIncome(loaded));

  const html = contractsHtml(loaded, { ipContractsTab: "active" });
  assert.match(html, new RegExp(money(paid).replace(/\$/g, "\\$")));
});

test("migration applies the boost rule when no matching ledger upfront exists", () => {
  let s = freshStudio();
  s = command(s, "createSubsidiary", { name: "Consumer Co", kind: IP_ARM_KIND });
  const ip = withIp(s);
  const base = quoteIpLicense(s, ip, "comic_book", { boosted: false });
  act(s, "licenseIpDeal", { ipId: ip.id, category: "comic_book", termWeeks: 104 });
  const deal = initIpPortfolio(s).entries.find((e) => e.id === ip.id).licenses[0];
  deal.upfrontFee = base.upfrontFee;
  delete deal.baseUpfrontFee;
  s.ledger = (s.ledger || []).filter((row) => !String(row[1] || "").startsWith("IP License Upfront ·"));

  migrateIpLicensePayments(s);
  const fixed = initIpPortfolio(s).entries.find((e) => e.id === ip.id).licenses[0];
  assert.equal(fixed.upfrontFee, boostedIpLicenseIncome(s, "comic_book", base.upfrontFee));
});

test("ui.js persists contracts sub-tab, filter, and page while navigating", () => {
  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  assert.match(ui, /ipContractsTab:\s*"active"/);
  assert.match(ui, /ipContractsIpFilter:\s*"all"/);
  assert.match(ui, /ipContractsPage:\s*\{\s*active:\s*1,\s*adaptations:\s*1,\s*activity:\s*1\s*\}/);
  assert.match(ui, /case "ipContractsTab"/);
  assert.match(ui, /case "ipContractsPage"/);
  assert.match(ui, /name === "ipContractsIpFilter"/);
});

test("all eight categories still license after storing paid upfronts", () => {
  const s = freshStudio();
  const ip = withIp(s);
  for (const cat of IP_CATEGORY_LIST) {
    act(s, "licenseIpDeal", {
      ipId: ip.id,
      category: cat.id,
      territory: "Worldwide",
      exclusive: true,
      termWeeks: 104,
    });
  }
  const licensed = initIpPortfolio(s).entries.find((e) => e.id === ip.id);
  assert.equal(licensed.licenses.length, 8);
  for (const deal of licensed.licenses) {
    const row = (s.ledger || []).find(
      (entry) => entry[0] === deal.startWeek && entry[1] === "IP License Upfront · " + ip.title + " (" + deal.categoryLabel + ")",
    );
    assert.ok(row);
    assert.equal(deal.upfrontFee, row[2]);
  }
  assert.equal(initIpPortfolio(s).totalLicensingRevenue, ledgerLicensingIncome(s));
});
