import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { money } from "../work/studio-empire/currency.js";
import { quoteIP, franchiseSaleValue } from "../work/studio-empire/empire.js";
import { isPublicDomainRight } from "../work/studio-empire/ip-market.js";
import { journal } from "../work/studio-empire/press-ui.js";
import {
  marketplaceTitles,
  quoteStreamingLicense,
  listStreamingLicenses,
} from "../work/studio-empire/streaming-licenses.js";
import { acquisition } from "../work/studio-empire/coverage.js";

function studio(opts = {}, seed = 42) {
  return create(
    {
      studio: "Novux Studios",
      producer: "Austin Buhl",
      year: 2026,
      cash: "100000000",
      level: 1,
      mode: "Sandbox",
      unlimited: true,
      timeline: "historical",
      ...opts,
    },
    seed,
  );
}

function articleText(article) {
  return [article.headline, ...(article.body || [])].join(" ");
}

function rightsArticle(s, title) {
  return s.press.items.find(
    (a) => a.angle === "rights" && articleText(a).includes(title),
  );
}

const waitOutCooldown = (s) => command(s, "advance", { weeks: 13 });

function pressHelpers() {
  const esc = (x) =>
    String(x ?? "").replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  return {
    esc,
    btn: (label, action, id = "", cls = "") =>
      '<button data-action="' + action + '" data-id="' + id + '" class="' + cls + '">' + label + "</button>",
    select: () => "",
  };
}

test("billion-dollar formatter renders $10.98B", () => {
  assert.equal(money(10980000), "$10.98B");
});

test("IP purchase articles include the formatted transaction price", () => {
  let s = studio();
  const ip = s.empire.ips.find((x) => x.title === "Star Wars");
  assert.ok(ip, "Star Wars is on the 2026 historical market");
  const cost = quoteIP(s, ip, "Purchase");
  assert.ok(cost > 0);
  s = command(s, "secure", { id: ip.id, term: "Purchase" });
  const paid = s.empire.ips.find((x) => x.title === "Star Wars").paid;
  assert.equal(paid, cost);
  const article = rightsArticle(s, "Star Wars");
  assert.ok(article, "purchase publishes a Franchises article");
  const fee = money(paid);
  assert.match(article.headline, new RegExp(fee.replace("$", "\\$")));
  assert.match(article.body.join(" "), new RegExp(fee.replace("$", "\\$")));
  assert.match(articleText(article), /\$[\d.]+B/);
  assert.doesNotMatch(articleText(article), /for \$0\b/);
  const html = journal(s, { id: article.id }, pressHelpers());
  assert.match(html, new RegExp(fee.replace("$", "\\$")));
});

test("a constructed $10.98B IP purchase prints that price in the article", () => {
  let s = studio({ timeline: "fictional" });
  const ip = s.empire.ips.find((x) => !x.deal && !x.realWorld);
  assert.ok(ip);
  ip.discount = 1;
  ip.price = 10980000;
  const unit = quoteIP(s, ip, "Exclusive", "Standalone");
  ip.price = Math.round((10980000 * ip.price) / unit);
  const cost = quoteIP(s, ip, "Exclusive", "Standalone");
  s = command(s, "secure", {
    id: ip.id,
    term: "Exclusive",
    rightsScope: "Standalone",
  });
  const paid = s.empire.ips[ip.id].paid;
  assert.equal(paid, cost);
  const article = rightsArticle(s, ip.title);
  assert.ok(article);
  assert.match(articleText(article), new RegExp(money(paid).replace("$", "\\$")));
  assert.match(articleText(article), /\$10\.98B/);
});

test("public-domain IP articles omit a $0 price", () => {
  let s = studio();
  const ip = s.empire.ips.find((x) => x.title === "Hamlet");
  assert.ok(ip && isPublicDomainRight(ip));
  assert.equal(quoteIP(s, ip, "Purchase"), 0);
  s = command(s, "secure", { id: ip.id, term: "Purchase" });
  assert.equal(s.empire.ips.find((x) => x.title === "Hamlet").paid, 0);
  const article = rightsArticle(s, "Hamlet");
  assert.ok(article);
  assert.doesNotMatch(articleText(article), /\$0\b/);
  assert.doesNotMatch(article.headline, /deal/);
  assert.match(article.body.join(" "), /no cost/);
});

test("license, option, and sharing deals include the formatted fee", () => {
  let s = studio();
  const dune = s.empire.ips.find((x) => x.title === "Dune");
  const bioshock = s.empire.ips.find((x) => x.title === "BioShock");
  const share = s.empire.ips.find((x) => !x.deal && !x.realWorld);
  assert.ok(dune && bioshock && share);

  const licenseCost = quoteIP(s, dune, "Exclusive");
  s = command(s, "secure", { id: dune.id, term: "Exclusive" });
  const licenseArticle = rightsArticle(s, "Dune");
  assert.match(articleText(licenseArticle), new RegExp(money(licenseCost).replace("$", "\\$")));

  s = waitOutCooldown(s);
  const optionCost = quoteIP(s, bioshock, "Option");
  s = command(s, "secure", { id: bioshock.id, term: "Option" });
  const optionArticle = rightsArticle(s, "BioShock");
  assert.match(articleText(optionArticle), new RegExp(money(optionCost).replace("$", "\\$")));

  s = waitOutCooldown(s);
  const shareIp = s.empire.ips.find((x) => x.id === share.id);
  const shareCost = quoteIP(s, shareIp, "Sharing");
  s = command(s, "secure", { id: share.id, term: "Sharing" });
  const shareArticle = s.press.items.find(
    (a) => a.angle === "rights" && articleText(a).includes(share.hero),
  );
  assert.ok(shareArticle);
  if (shareCost > 0)
    assert.match(articleText(shareArticle), new RegExp(money(shareCost).replace("$", "\\$")));
});

test("rights upgrade articles include the upgrade fee", () => {
  let s = studio({ timeline: "fictional" });
  const ip = s.empire.ips[0];
  s = command(s, "secure", {
    id: ip.id,
    term: "Exclusive",
    rightsScope: "Standalone",
  });
  const before = s.empire.ips[0].paid;
  s = waitOutCooldown(s);
  s = command(s, "upgradeRights", { id: ip.id, rightsScope: "Sequel" });
  const diff = s.empire.ips[0].paid - before;
  assert.ok(diff > 0);
  const article = s.press.items.find(
    (a) => a.angle === "rights" && /upgrade|expand/i.test(articleText(a)),
  );
  assert.ok(article, "upgrade publishes a rights article");
  assert.match(articleText(article), new RegExp(money(diff).replace("$", "\\$")));
});

test("brand sale articles include the sale price", () => {
  let s = studio({ timeline: "fictional" });
  const ip = s.empire.ips[2];
  s = command(s, "secure", { id: ip.id, term: "Purchase" });
  const brand = s.empire.ips[2].brand;
  s = waitOutCooldown(s);
  const sale = franchiseSaleValue(s, brand);
  const proceeds = sale.proceeds;
  s = command(s, "sellBrand", { id: brand });
  const sold = s.empire.ips.find((x) => x.brand === brand);
  assert.equal(sold.price, sale.value);
  assert.equal(proceeds, Math.floor(sale.value * 0.95));
  assert.ok(proceeds > 0);
  const article = s.press.items.find((a) =>
    (a.body || []).some((p) => /distribution of completed titles/.test(p)),
  );
  assert.ok(article, "sale publishes a rights article");
  assert.match(articleText(article), new RegExp(money(proceeds).replace("$", "\\$")));
});

test("existing saved articles stay immutable snapshots", () => {
  let s = studio({ timeline: "fictional" });
  s.press.items.push(
    Object.freeze({
      id: 1,
      week: 0,
      year: 2026,
      section: "Franchises",
      score: 78,
      breaking: false,
      angle: "rights",
      source: "empire/rights/legacy/0",
      template: "rights.0",
      headline: "Novux Studios lands Star Wars",
      body: Object.freeze([
        "Dormant franchise rights change hands under a purchase agreement.",
      ]),
      refs: Object.freeze(["s-1"]),
      related: Object.freeze([]),
      manual: false,
    }),
  );
  s.press.sources["empire/rights/legacy/0"] = 1;
  const snapshot = structuredClone(s.press.items[0]);
  const ip = s.empire.ips[0];
  s = command(s, "secure", { id: ip.id, term: "Purchase" });
  assert.deepEqual(s.press.items[0], snapshot);
  assert.doesNotMatch(articleText(s.press.items[0]), /\$/);
});

test("festival acquisition articles include the purchase price", () => {
  let s = studio({ festivals: true, cash: 500000 }, 44);
  s.cash = Math.max(s.cash, 500000);
  s.rules = { ...(s.rules || {}), festivals: true };
  const target = s.week + ((3 - (s.week % 52) + 52) % 52 || 52);
  s = command(s, "advance", { weeks: Math.max(1, target - s.week) });
  const listing = (s.markets || []).find(
    (m) => !m.sold && s.week < m.end && (m.availableRights || []).includes("Worldwide theatrical"),
  );
  assert.ok(listing, "open festival listing");
  s = command(s, "acquire", { id: listing.id, rights: "Worldwide theatrical" });
  const film = s.films.at(-1);
  assert.ok(film.acquisitionCost > 0);
  const article = s.press.items.find(
    (a) => a.angle === "acquisition" && articleText(a).includes(s.studio),
  );
  assert.ok(article, "festival buy publishes an acquisition article");
  assert.match(
    articleText(article),
    new RegExp(money(film.acquisitionCost).replace("$", "\\$")),
  );
});

test("rival festival acquisition articles include the listed price", () => {
  const s = studio();
  const film = {
    id: -1,
    title: "Night Market",
    company: 0,
    genre: "Drama",
    cost: 2400,
    budget: 1800,
    brands: [],
  };
  s.competition.push(film);
  acquisition(s, film, "Sundance Film Festival");
  const article = s.press.items.find((a) => a.angle === "acquisition");
  assert.ok(article);
  assert.match(articleText(article), /\$2\.4M/);
});

test("streaming license articles include the license fee", () => {
  let s = studio({ openStreaming: true, rivals: 20, year: 2021 });
  s.cash = Math.max(s.cash, 500000);
  s.rep = 70;
  s = command(s, "advance", { weeks: 24 });
  const offer = marketplaceTitles(s).find((t) => {
    if (t.media !== "film") return false;
    const quote = quoteStreamingLicense(s, {
      offerId: t.key,
      exclusive: "Yes",
      territory: "worldwide",
      weeks: 52,
      payment: "upfront",
    });
    return (quote.upfront || quote.total) >= 1000;
  });
  assert.ok(offer, "licensable rival film");
  s = command(s, "signStreamLicense", {
    offerId: offer.key,
    exclusive: "Yes",
    territory: "worldwide",
    weeks: 52,
    payment: "upfront",
  });
  const license = listStreamingLicenses(s, { status: "Active" }).at(-1);
  const fee = license?.streaming?.upfront || license?.streaming?.total;
  assert.ok(fee >= 1000, "license fee is large enough to publish");
  const article = s.press.items.find((a) => a.angle === "lease");
  assert.ok(article, "streaming license publishes a lease article");
  assert.match(articleText(article), new RegExp(money(fee).replace("$", "\\$")));
});

test("annual library licensing articles include the license fee", () => {
  let s = studio({ timeline: "fictional" });
  const film = {
    id: ++s.seq,
    title: "Night Ferry",
    genre: "Drama",
    stage: "Library",
    brands: [],
    deals: [],
    offers: [],
    weekly: [],
    history: [],
    contracts: [],
    cost: 2000,
    revenue: 4000,
    dom: 3000,
    int: 2000,
    audienceScore: 80,
    license: 0,
    onAir: null,
  };
  s.films.push(film);
  const fee = Math.round(((100 + (film.dom + film.int) * 0.025) * film.audienceScore) / 100);
  s = command(s, "license", { id: film.id });
  const article = s.press.items.find((a) => a.angle === "license");
  assert.ok(article);
  assert.match(articleText(article), new RegExp(money(fee).replace("$", "\\$")));
});

test("library license offers include the upfront fee", () => {
  let s = studio({ timeline: "fictional" });
  const film = {
    id: ++s.seq,
    title: "Harbor Lights",
    genre: "Drama",
    stage: "Library",
    brands: [],
    deals: [],
    offers: [
      {
        channel: "Exclusive streaming",
        buyer: "Beam",
        exclusive: true,
        duration: 52,
        upfront: 1800,
        royalty: 0,
      },
    ],
    weekly: [],
    history: [],
    contracts: [],
    cost: 2000,
    revenue: 0,
    audienceScore: 70,
    license: 0,
    onAir: null,
  };
  s.films.push(film);
  s = command(s, "accept", { id: film.id, index: 0 });
  const article = s.press.items.find((a) => a.angle === "license");
  assert.ok(article);
  assert.match(articleText(article), /\$1\.8M/);
});
