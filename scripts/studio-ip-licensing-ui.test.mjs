import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { studioValuation } from "../work/studio-empire/production.js";
import { computeBalanceSheet } from "../work/studio-empire/corporate.js";
import {
  IP_CATEGORY_LIST,
  initIpPortfolio,
  syncIpPortfolio,
  ipPortfolioValuation,
  ipEntryValuation,
  quoteIpLicense,
} from "../work/studio-empire/ip.js";
import {
  IP_LICENSING_TABS,
  ipPortfolioPanel,
  ipLicenseDealPreviewText,
} from "../work/studio-empire/phase4b-ui.js";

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
  field: (label, key, value = "", min) =>
    "<label>" +
    label +
    '<input required name="' +
    key +
    '" value="' +
    esc(value) +
    '" ' +
    (min == null ? 'maxlength="150"' : 'type="number" min="' + min + '"') +
    "></label>",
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
    cash: "200000",
    seed: 4242,
    year: 2026,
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

test("IP licensing sub-tabs: four tabs, KPI strip, and persisted active tab across re-renders", () => {
  assert.equal(IP_LICENSING_TABS.length, 4);
  assert.deepEqual(
    IP_LICENSING_TABS.map(([id]) => id),
    ["portfolio", "license", "contracts", "commission"],
  );

  const s = freshStudio();
  withIp(s);

  const state = { ipSubTab: "portfolio", ipLicenseIpId: "" };
  const portfolio = ipPortfolioPanel(s, helpers, state);
  assert.match(portfolio, /Owned IPs/);
  assert.match(portfolio, /Active Licenses/);
  assert.match(portfolio, /Lifetime Licensing Income/);
  assert.match(portfolio, /Incremental IP Valuation/);
  assert.match(portfolio, /class="stats ip-kpis"/);
  assert.match(portfolio, /data-action="ipSubTab" data-id="portfolio"/);
  assert.match(portfolio, /data-action="ipSubTab" data-id="license"/);
  assert.match(portfolio, /data-action="ipSubTab" data-id="contracts"/);
  assert.match(portfolio, /data-action="ipSubTab" data-id="commission"/);
  assert.match(portfolio, /Owned Intellectual Property/);
  assert.match(portfolio, /data-action="licenseIpPrefill"/);
  assert.doesNotMatch(portfolio, /Commission Standalone Original IP/);
  assert.doesNotMatch(portfolio, /Sign IP Licensing Agreement/);

  state.ipSubTab = "license";
  const license = ipPortfolioPanel(s, helpers, state);
  assert.match(license, /Sign Licensing Deal/);
  assert.match(license, /form class="ip-license-form" data-action="licenseIpDeal"/);
  assert.match(license, /class="ip-deal-preview"/);
  assert.match(license, /form-actions/);
  assert.doesNotMatch(license, /Owned Intellectual Property/);

  state.ipSubTab = "contracts";
  const contracts = ipPortfolioPanel(s, helpers, state);
  assert.match(contracts, /Active Contracts/);
  assert.match(contracts, /Adaptations &amp; Releases|Adaptations & Releases/);
  assert.match(contracts, /Activity Log/);
  assert.match(contracts, /data-action="ipContractsTab" data-id="active"/);
  assert.doesNotMatch(contracts, /Active Licensing Contracts/);
  assert.doesNotMatch(contracts, /Adaptation &amp; Licensing History|Adaptation & Licensing History/);

  state.ipSubTab = "commission";
  const commission = ipPortfolioPanel(s, helpers, state);
  assert.match(commission, /Creates a new standalone franchise\/IP seed your studio owns outright and can develop or license/);
  assert.match(commission, /data-action="commissionOriginalIp"/);
  assert.doesNotMatch(commission, /COMMISSION STANDALONE ORIGINAL IP/);

  // Persist across re-render: same tab stays selected without vertical stacking of all sections
  const again = ipPortfolioPanel(s, helpers, state);
  assert.match(again, /class="selected"[^>]*data-id="commission"|data-id="commission"[^>]*class="selected"/);
  assert.equal((again.match(/data-action="commissionOriginalIp"/g) || []).length, 1);
  assert.equal((again.match(/data-action="licenseIpDeal"/g) || []).length, 0);
});

test("Quick License action prefills Sign Licensing Deal for the chosen IP", () => {
  const s = freshStudio();
  const a = withIp(s, "Aether Chronicles");
  const b = withIp(s, "Starfall Protocol");

  const html = ipPortfolioPanel(s, helpers, {
    ipSubTab: "license",
    ipLicenseIpId: b.id,
  });
  assert.match(html, new RegExp('<option value="' + b.id + '" selected>'));
  assert.doesNotMatch(html, new RegExp('<option value="' + a.id + '" selected>'));
  assert.match(html, /Upfront fee/);
  assert.match(html, /Est\. quarterly royalty/);
});

test("Live licensing deal preview tracks quoteIpLicense terms", () => {
  const s = freshStudio();
  const ip = withIp(s);
  const quote = quoteIpLicense(s, ip, "video_game", {
    territory: "Worldwide",
    exclusive: true,
    creativeApproval: true,
    termWeeks: 104,
  });
  const text = ipLicenseDealPreviewText(
    s,
    {
      ipId: ip.id,
      category: "video_game",
      territory: "Worldwide",
      exclusive: "true",
      creativeApproval: "true",
      termWeeks: 104,
    },
    money,
  );
  assert.match(text, new RegExp(money(quote.upfrontFee).replace(/\$/g, "\\$")));
  assert.match(text, new RegExp(money(quote.quarterlyRoyaltyEst).replace(/\$/g, "\\$")));
  assert.match(text, /Apex Interactive/);
  assert.match(text, /\(14%\)/);
});

test("IP licensing & commissioning mechanics remain intact (valuation, exclusivity, save round-trip)", () => {
  const s = freshStudio();
  const cashBefore = s.cash;
  const valBefore = studioValuation(s).ip;
  const ip = withIp(s);
  assert.ok(ip);
  assert.equal(ip.origin, "Standalone Commission");
  assert.equal(s.cash, cashBefore - 800);
  assert.equal(ipEntryValuation(s, ip), ipPortfolioValuation(s));
  assert.ok(studioValuation(s).ip > valBefore);

  const cashBeforeLic = s.cash;
  for (const cat of IP_CATEGORY_LIST) {
    act(s, "licenseIpDeal", {
      ipId: ip.id,
      category: cat.id,
      territory: "Worldwide",
      exclusive: true,
      creativeApproval: true,
      termWeeks: 104,
    });
  }
  const licensed = initIpPortfolio(s).entries.find((e) => e.id === ip.id);
  assert.equal(licensed.licenses.length, 8);
  assert.ok(s.cash > cashBeforeLic);
  assert.throws(
    () =>
      act(s, "licenseIpDeal", {
        ipId: ip.id,
        category: "video_game",
        territory: "North America",
        exclusive: false,
        termWeeks: 52,
      }),
    /exclusive/i,
  );

  const bs = computeBalanceSheet(s);
  assert.equal(bs.assets.total, bs.liabilities.total + bs.equity.netWorth);

  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  syncIpPortfolio(loaded);
  assert.equal(initIpPortfolio(loaded).entries.find((e) => e.id === ip.id).licenses.length, 8);
  assert.equal(ipPortfolioValuation(loaded), ipPortfolioValuation(s));
});

test("ui.js wires IP sub-tab state and CSS covers portfolio wrapping / KPI row", () => {
  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  assert.match(ui, /p4bState\s*=\s*\{\s*ipSubTab:\s*"portfolio"/);
  assert.match(ui, /case "ipSubTab"/);
  assert.match(ui, /case "ipContractsTab"/);
  assert.match(ui, /case "ipContractsPage"/);
  assert.match(ui, /ipContractsIpFilter/);
  assert.match(ui, /case "licenseIpPrefill"/);
  assert.match(ui, /ipPortfolioPanel\(s, \{[\s\S]*?\}, p4bState\)/);
  assert.match(ui, /ipLicenseDealPreviewText/);

  const css = readFileSync(new URL("../work/studio-empire/style.css", import.meta.url), "utf8");
  assert.match(css, /\.stats\.ip-kpis/);
  assert.match(css, /grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /\.ip-portfolio-table/);
  assert.match(css, /\.ip-license-form/);
  assert.match(css, /\.ip-deal-preview/);
  assert.match(css, /\.ip-portfolio-table th,\s*\n\.ip-portfolio-table td[\s\S]*?overflow-wrap:\s*anywhere/);
});
