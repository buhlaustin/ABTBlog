import { pathToFileURL } from "node:url";
import path from "node:path";
import { fileURLToPath } from "node:url";

const defaultRoot = fileURLToPath(new URL("../../work/studio-empire/", import.meta.url));

export async function loadGame(root = defaultRoot) {
  const load = (name) => import(pathToFileURL(path.join(root, name)).href);
  const [world, ip, ui, cache] = await Promise.all([
    load("world.js"), load("ip.js"), load("phase4b-ui.js"), load("render-cache.js"),
  ]);
  return { ...world, ...ip, ...ui, ...cache };
}

const money = (n) => "$" + Math.round(n || 0).toLocaleString("en-US");
const esc = (x) => String(x ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const helpers = {
  panel: (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>",
  stats: () => "",
  table: (cols, rows) => "<table><thead><tr>" + cols.split("|").map((c) => "<th>" + c + "</th>").join("") +
    "</tr></thead><tbody>" + rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") + "</tbody></table>",
  form: (action, html, label) => '<form data-action="' + action + '">' + html + "<button>" + label + "</button></form>",
  field: (label, key, value = "") => '<label>' + label + '<input name="' + key + '" value="' + esc(value) + '"></label>',
  select: (label, key, opts) => "<label>" + label + '<select name="' + key + '">' +
    opts.map((o) => "<option>" + esc(o) + "</option>").join("") + "</select></label>",
  btn: (label, action, id = "", cls = "") => '<button class="' + cls + '" data-action="' + action + '" data-id="' + esc(id) + '">' + label + "</button>",
  esc, money,
};

export function freshState(g) {
  return g.create({ studio: "Portfolio Test Studio", producer: "Austin", level: "1", cash: "200000", seed: 4242, year: 2026 });
}

// Populates a fresh or previously played save with a mixed IP portfolio.
export function populateIp(g, s, { brands = 20, ledgerRows = 500, template = null } = {}) {
  const week = Math.max(s.week || 0, 400);
  s.week = week;
  const uniCount = Math.max(1, Math.floor(brands / 15));
  s.universes = Array.from({ length: uniCount }, (_, i) => ({
    id: 100000 + i, title: "Shared Universe " + (i + 1), description: "", status: "Active",
    recognition: 30, momentum: 0, fatigue: 0, continuity: 100, rebootCount: 0,
    lastReleaseWeek: null, createdWeek: 10, sagas: [], phases: [],
  }));
  s.brands = [];
  s.empire ??= { ips: [], networks: [], reports: [], staff: [] };
  s.empire.ips ??= [];
  const seedIp = s.empire.ips[0] || {
    title: "", type: "Novel", hero: "Hero", description: "", genre: "Action", pop: 50,
    fans: 1000, potential: 60, expect: 60, franchise: 2, holder: "Other studio", price: 1000,
    rate: 6, weeks: 156,
  };
  const baseMarket = s.empire.ips.slice(brands);
  const market = [];
  const deals = ["Purchase", "Exclusive", "Option", "Royalty", "Sharing", "Purchase"];
  for (let i = 0; i < brands; i++) {
    const acquired = i % 3 === 0;
    const deal = deals[Math.floor(i / 3) % deals.length];
    const x = s.empire.ips[i] || { ...structuredClone(seedIp), id: 200000 + i, title: "Acquired Property " + (i + 1) };
    const title = x.title || "Franchise " + (i + 1);
    s.brands.push({
      id: i, title, description: "", characters: "", canon: "", confidence: 50,
      genre: g.genres[i % g.genres.length], recognition: 30 + (i * 7) % 65,
      loyalty: 10, fatigue: 0, universe: i % 5 === 0 ? 100000 + ((i / 5) % uniCount) : null,
      hiatus: false, hiatusSince: null, rebootCount: 0,
    });
    const m = structuredClone(x);
    if (acquired) {
      Object.assign(m, {
        deal, brand: i, paid: 5000 + (i % 9) * 30000,
        end: deal === "Purchase" ? 0 : week + 80,
      });
      if (deal === "Purchase") m.holder = s.studio;
      if (deal === "Option") m.deadline = week + 30;
    }
    market.push(m);
  }
  s.empire.ips = [...market, ...baseMarket];

  s.films = [];
  const filmCount = brands + Math.ceil(brands * 0.25);
  for (let i = 0; i < filmCount; i++) {
    const brand = i < brands ? i : (i % brands);
    const standalone = i >= brands * 0.9 && i < brands;
    const f = template ? structuredClone(template) : {};
    Object.assign(f, {
      id: 300000 + i, title: (standalone ? "Standalone Feature " : "Franchise Feature ") + (i + 1),
      genre: g.genres[i % g.genres.length], stage: "Library", company: null,
      primaryBrand: standalone ? null : brand, brands: standalone ? [] : [brand],
      universe: null, universeId: null, ipId: null, original: true,
      start: week - 200 + (i % 50), release: week - 150 + (i % 50),
      dom: 3000 + (i * 431) % 90000, int: 4000 + (i * 337) % 100000,
      quality: 40 + (i * 11) % 55, audienceScore: 40 + (i * 13) % 55,
    });
    if (standalone === false && i % 6 === 0) {
      const m = market[brand];
      f.ipRights = { ownership: true, deal: m.deal };
    }
    if (i % 29 === 28) f.ipRights = { ownership: false, deal: "Royalty" };
    s.films.push(f);
  }

  const showCount = Math.max(2, Math.floor(brands / 3));
  s.television = {
    ...(s.television || {}), awards: s.television?.awards || [], totalRevenue: 0, totalCost: 0,
    nextId: showCount + 1,
    series: Array.from({ length: showCount }, (_, i) => ({
      id: "tv_" + (i + 1), title: "Television Series " + (i + 1), format: "Ongoing Series",
      genre: g.genres[i % g.genres.length],
      brandId: i % 4 === 0 ? null : (i * 2) % brands,
      universeId: null, phaseId: null, sagaId: null, ipId: null,
      parentFilmId: null, parentSeriesId: null, createdWeek: week - 120,
      status: "Ended", multiSeasonOrder: 1, avgQuality: 50 + (i * 7) % 40,
      totalRevenue: 2000 + i * 100, totalCost: 1500, syndication: null,
      seasons: [], subsidiaryId: null,
    })),
  };

  delete s.ipPortfolio;
  const p = g.initIpPortfolio(s);
  for (let i = 0; i < Math.max(2, Math.floor(brands / 10)); i++) {
    p.entries.push({
      id: "ip_" + p.nextId++, title: "Commissioned IP " + (i + 1), genre: "Sci-Fi",
      origin: "Standalone Commission", premise: "", brandId: null, universeId: null,
      filmIds: [], seriesIds: [], recognition: 55, sentiment: 4, createdWeek: week - 100,
      commissionCost: 800, acquisitionCost: 0, marketIpId: null, licensingRecognitionDelta: 0,
      baseRecognition: 55, worldwide: 0, tvRevenue: 0, totalLicensingIncome: 0,
      adaptations: [], licenses: [],
      restrictions: { creativeApprovalRequired: false, territoryCarveOuts: [], reversionNotes: "" },
    });
  }
  g.syncIpPortfolio(s);

  const ledger = [[0, "Capital", s.cash || 200000, 0]];
  const payments = [];
  let total = 0;
  p.entries.forEach((entry, i) => {
    for (let k = 0; k < 2; k++) {
      const expired = k === 1 && i % 3 === 0;
      const cat = k === 0
        ? g.IP_CATEGORIES.video_game
        : Object.values(g.IP_CATEGORIES)[1 + (i % 7)];
      const startWeek = expired ? week - 250 : week - 60 + (i % 10);
      const releaseWeek = startWeek + cat.devWeeks;
      const endWeek = startWeek + (expired ? 104 : 208);
      const upfrontOnly = k === 1 && i % 2 === 0;
      const upfront = 500 + (i * 17) % 2000;
      const royalty = upfrontOnly ? 0 : 0.1;
      const lic = {
        id: "lic_" + entry.id + "_" + (k + 1) + "_" + startWeek,
        ipId: entry.id, category: cat.id, categoryLabel: cat.label,
        partner: cat.id === "television" ? "Netflix" : cat.defaultPartner,
        territory: k === 0 ? "Worldwide" : "North America",
        exclusive: k === 0 && i % 4 === 0, creativeApproval: true,
        upfrontFee: upfront, baseUpfrontFee: upfront, royaltyRate: royalty,
        quarterlyRoyaltyEst: upfrontOnly ? 0 : 200, baseQuarterlyRoyaltyEst: upfrontOnly ? 0 : 200,
        startWeek, releaseWeek, endWeek, reversionWeek: endWeek,
        quality: 70, reception: "Solid", settled: true, totalRoyalties: 0, active: !expired,
        _forcedQuality: null,
      };
      let earned = 0;
      payments.push([startWeek, "IP License Upfront · " + entry.title + " (" + cat.label + ")", upfront, 0]);
      if (!upfrontOnly) {
        for (let q = 0; q < 2; q++) {
          const amount = 150 + (i + q) % 100;
          earned += amount;
          payments.push([releaseWeek + 5 + q * 13, "IP Royalties · " + entry.title + " (" + cat.label + ")", amount, 0]);
        }
      }
      lic.totalRoyalties = earned;
      entry.licenses.push(lic);
      entry.adaptations.push({
        id: "ad_" + lic.id, category: cat.id, categoryLabel: cat.label,
        title: entry.title + " · " + cat.label, partner: lic.partner,
        startWeek, releaseWeek, quality: 70, upfrontFee: upfront, totalRoyalties: earned,
        reception: "Solid", recognitionDelta: 0, demandDelta: 0.01, status: "Released",
      });
      entry.totalLicensingIncome += upfront + earned;
      total += upfront + earned;
      p.history.push({ week: startWeek, ipId: entry.id, kind: "license", summary: entry.title + " licensed for " + cat.label });
    }
  });
  p.totalLicensingRevenue = total;
  const filler = Math.max(0, ledgerRows - payments.length - 1);
  for (let i = 0; i < filler; i++) {
    ledger.push([Math.floor((i / Math.max(1, filler)) * week), ["Box office", "Marketing", "Production", "Streaming revenue"][i % 4], i % 2 ? 120 : -80, 0]);
  }
  s.ledger = ledger.concat(payments).sort((a, b) => a[0] - b[0]);
  return s;
}

export function smallFixture(g, n = 12, ledgerRows = 500) {
  return populateIp(g, freshState(g), { brands: n, ledgerRows });
}

export const views = () => {
  const list = [
    ["IP Portfolio", { ipSubTab: "portfolio" }],
    ["Sign Licensing Deal", { ipSubTab: "license" }],
    ["Prefilled licensing deal", { ipSubTab: "license", ipLicenseIpId: "ip_3" }],
  ];
  for (const tab of ["active", "adaptations", "activity"]) {
    list.push(["Contracts: " + tab, { ipSubTab: "contracts", ipContractsTab: tab }]);
    list.push(["Contracts: " + tab + " filtered", { ipSubTab: "contracts", ipContractsTab: tab, ipContractsIpFilter: "ip_2", ipContractsPage: { [tab]: 2 } }]);
  }
  list.push(["Commission Original IP", { ipSubTab: "commission" }]);
  return list;
};

export function render(g, s, state) {
  g.beginRenderCache();
  try {
    return g.ipPortfolioPanel(s, helpers, state);
  } finally {
    g.endRenderCache();
  }
}
