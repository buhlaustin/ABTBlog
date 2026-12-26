import { platformForStudio } from "./streamers.js";
import { acquiredLibraryFilms } from "./acquired-library.js";
import { departmentOperationalEffects } from "./staffing.js";
import { announce, skill } from "./empire.js";
import { check, name, num, sum, roll, clamp, title, date } from "./world.js";
export const requirements = {
  features: 25,
  available: 15,
  cash: 100000,
  rep: 60,
  investment: 25000,
};
export const availableOn = (s, f) =>
  Math.max(
    s.week,
    f.legacyUntil || 0,
    ...(f.deals || [])
      .filter((x) => x.exclusive && x.channel.includes("streaming"))
      .map((x) => x.end),
  );
const ownLibrary = (s) =>
  s.films.filter((f) => f.stage === "Library" && !f.distributionOnly);
// Player library plus owned acquired subsidiary catalog titles (kept out of s.films
// so pre-acquisition box office never counts toward player stats).
export const library = (s) => [...ownLibrary(s), ...acquiredLibraryFilms(s)];
export function eligibility(s) {
  const films = library(s).filter((f) => !f.series);
  return {
    features: films.length,
    available: films.filter((f) => availableOn(s, f) <= s.week).length,
    cash: s.cash,
    rep: s.rep,
  };
}
export const competition = (s) =>
  s.rules?.soloStreaming || s.rules?.noStudios
    ? []
    : (s.empire?.networks || []).filter((c) => c && (c.platformId || s.companies?.[c.company]));
export const mrr = (p) => (p.subs * p.price) / 1000;
export function summary(s) {
  const p = s.empire.service;
  return {
    Subscribers: p.subs,
    MRR: mrr(p),
    ARR: (p.subs * p.price * 12) / 1000,
    "Share %":
      Math.round(
        (1000 * p.subs) /
          Math.max(1, p.subs + sum(competition(s), (x) => x.subs)),
      ) / 10,
  };
}
function settings(p, d) {
  p.price = num(d.price, 1, 100);
  p.marketing = num(d.marketing, 0, 10000);
  p.content = num(d.content, 0, 10000);
  p.territories = num(d.territories, 1, 3);
}
function place(s, f, start, exclusive) {
  check(
    s.empire.service &&
      f?.stage === "Library" &&
      !f.distributionOnly &&
      availableOn(s, f) <= start &&
      (!exclusive ||
        !f.deals?.some(
          (x) => x.channel.includes("streaming") && x.end > start,
        )),
    "Wait for outstanding rights to expire",
  );
  check(
    !f.original || (start === f.onAir && exclusive),
    "Originals stay exclusive",
  );
  f.onAir = start;
  f.exclusiveHome = exclusive;
}
export function networkAction(s, f, a, d, pay) {
  const e = s.empire,
    p = e.service;
  switch (a) {
    case "launch": {
      check(
        !p &&
          (s.rules?.openStreaming ||
            Object.entries(eligibility(s)).every(
              ([k, v]) => v >= requirements[k],
            )),
        "Meet all launch requirements first",
      );
      pay(s, null, "Platform launch", -requirements.investment);
      const service = (e.service = {
        name: name(d.title),
        launch: s.week + num(d.wait),
        subs: 0,
        peak: 0,
        reputation: s.rep,
        subsStart: 0,
        lost: 0,
        base: 220,
        history: [],
        leases: [],
        expense: 0,
        income: 0,
        adds: 0,
        drops: 0,
        churn: 0,
        library: 0,
      });
      settings(service, d);
      for (const film of library(s))
        if (
          d["include" + film.id] ||
          (d.initial === "All" && availableOn(s, film) <= s.week)
        )
          place(s, film, service.launch, false);
      announce(
        s,
        "platform",
        "home",
        s.studio + " unveils " + service.name,
        "Subscriptions begin " +
          date(s, service.launch) +
          " at $" +
          service.price +
          " a month.",
        -1,
        !!s.rules?.openStreaming,
        86,
      );
      break;
    }
    case "configureService": {
      check(p);
      const old = p.price;
      settings(p, d);
      if (Math.abs(old - p.price) >= 2)
        announce(
          s,
          "price",
          "home",
          p.name + " moves to $" + p.price + " a month",
          "The previous monthly price was $" + old + ".",
        );
      break;
    }
    case "directStream":
      check(p && s.rules);
      p.subs = num(d.subs, 0, 1e9);
      p.price = num(d.price, 1, 100);
      p.base = num(d.base, 0, 1e7);
      p.fixed = d.fixed === "Yes";
      p.manual = true;
      break;
    case "window":
      check(p);
      place(
        s,
        f,
        Math.max(p.launch, s.week + num(d.wait)),
        d.exclusive === "Yes",
      );
      break;
    case "removeWindow":
      check(p && f?.onAir != null && !f.original);
      delete f.onAir;
      delete f.exclusiveHome;
      break;
    case "lease": {
      const film = s.competition.find((x) => x.id === +d.id);
      check(
        p &&
          film?.done &&
          (film.rightsEnd || 0) <= s.week &&
          !film.acquiredByPlayer &&
          !p.leases.some((x) => x.id === film.id && x.end > s.week),
        "Rights unavailable",
      );
      const fee = Math.ceil(
        film.power * 0.08 * (1 - 0.1 * skill(s, "Acquisitions")),
      );
      pay(s, null, "Streaming rights", -fee);
      film.rightsEnd = s.week + 52;
      p.leases.push({
        id: film.id,
        title: film.title,
        quality: film.quality,
        end: film.rightsEnd,
      });
      if (fee >= 1000)
        announce(
          s,
          "lease",
          film.id,
          p.name + " wins " + film.title,
          "The exclusive streaming window lasts one year.",
        );
      break;
    }
    case "format": {
      check(
        p &&
          f &&
          !f.original &&
          !f.release &&
          !f.cast &&
          !f.distributionOnly &&
          f.stage !== "Cancelled" &&
          !f.series,
      );
      check(["Series", "Film"].includes(d.format));
      f.original = true;
      if (d.format === "Series") {
        f.series = f.id;
        f.season = 1;
        f.seriesTitle = f.title;
        announce(
          s,
          "seriesOrder",
          f.id,
          p.name + " orders " + f.title,
          "The " +
            f.genre.toLowerCase() +
            " series will premiere exclusively on the service.",
        );
      }
      break;
    }
    case "endSeries":
    case "renew": {
      check(
        p && f?.series && f.stage === "Library" && !f.nextSeason && !f.ended,
      );
      if (a === "endSeries") {
        f.ended = true;
        announce(
          s,
          "cancelSeries",
          f.id,
          p.name + " ends " + f.seriesTitle,
          "The series concludes after season " + f.season + ".",
        );
        break;
      }
      check(
        !f.brands.some((b) =>
          e.ips.some((x) => x.brand === b && (!x.deal || x.deal === "Sharing")),
        ),
        "Renew adaptation rights first",
      );
      const next = {
        id: ++s.seq,
        title: f.seriesTitle + " · S" + (f.season + 1),
        seriesTitle: f.seriesTitle,
        series: f.series,
        season: f.season + 1,
        original: true,
        stage: "Development",
        genre: f.genre,
        premise: f.premise,
        brands: [...f.brands],
        kind: "Sequel",
        rating: f.rating,
        audience: f.audience,
        budget: f.perEpisode,
        target: f.perEpisode,
        script: 0,
        revisions: 0,
        contracts: [],
        cost: 0,
        revenue: 0,
        dom: 0,
        int: 0,
        weekly: [],
        history: [],
      };
      s.films.push(next);
      f.nextSeason = next.id;
      announce(
        s,
        "renewal",
        f.id,
        p.name + " renews " + f.seriesTitle,
        "Season " + next.season + " is in development.",
      );
      break;
    }
    default:
      return false;
  }
  return true;
}
function compete(s, c) {
  const e = s.empire;
  c.leases = (c.leases || []).filter((x) => x.end > s.week);
  c.exclusive = c.leases.filter((x) => !x.shared).at(-1)?.title ?? null;
  c.catalogue ??= c.library;

  if (s.week % 13 === 0) {
    const price = c.price;
    c.price = Math.min(25, Math.max(5, c.price + roll(e, 5) - 2));
    c.marketing = 30 + roll(e, 450);
    if (Math.abs(price - c.price) >= 2 && s.week % 52 === 0)
      announce(
        s,
        "price",
        c.company,
        c.name + " sets a $" + c.price + " monthly rate",
        "The subscription previously cost $" + price + ".",
        c.company,
      );
    const carries = (f) =>
      c.platformId
        ? platformForStudio(s, f.company)?.id === c.platformId
        : f.company === c.company;
    const film = s.competition.find(
      (f) =>
        carries(f) &&
        f.done &&
        (f.rightsEnd || 0) <= s.week &&
        f.quality >= 65,
    );
    if (film) {
      film.rightsEnd = s.week + 26;
      film.streamingPlatform = c.name;
      c.leases.push({ title: film.title, end: film.rightsEnd });
      c.exclusive = film.title;
      if (film.quality > 90)
        announce(
          s,
          "lease",
          film.id,
          c.name + " bags " + film.title,
          "The film streams exclusively for six months.",
          c.company,
        );
    }
    const ip = e.ips.find(
      (x) => x.rival > s.week && x.bidder === c.company && !x.adapted,
    );
    if (ip) ip.adapted = true;
    c.latest = (ip?.title || title(e)) + (roll(e, 2) ? " (series)" : " (film)");
    c.originals++;
    c.catalogue++;
    c.quality = 30 + roll(e, 71);

    if (c.quality >= 96)
      announce(
        s,
        "original",
        c.company,
        c.latest + " breaks out on " + c.name,
        "The original drew a " + c.quality + " audience score.",
        c.company,
      );
  }
  c.library = c.catalogue + c.leases.length;
  const target =
    ((c.quality * 80000 +
      c.marketing * 5000 +
      Math.min(200, c.library) * 20000) *
      10) /
    c.price;
  c.subs = Math.round(c.subs + (target - c.subs) * 0.022);
}
function milestone(s, c) {
  const high = [100000000, 50000000, 10000000, 5000000, 1000000, 100000].find(
    (n) => c.subs >= n && c.peak < n,
  );
  if (high && (c.platformId ? s.week > (c.launchedWeek ?? 0) + 4 : c.company == null || s.week > 1))
    announce(
      s,
      "subscribers",
      c.name,
      c.name + " reaches " + high.toLocaleString("en-US") + " paid subscribers",
      "The service charges $" + c.price + " per month.",
      c.company,
      c.manual,
    );
  c.peak = Math.max(c.peak, c.subs);
}
export function networkWeek(s, pay) {
  const e = s.empire,
    p = e.service,
    rivals = competition(s);
  for (const c of rivals) {
    compete(s, c);
    milestone(s, c);
  }
  if (!p || s.week < p.launch) return;
  p.leases = p.leases.filter((x) => x.end > s.week);
  const films = library(s).filter((f) => f.onAir <= s.week),
    count = films.length + p.leases.length;
  p.library = count;
  for (const f of films)
    if (f.series)
      f.aired =
        f.cadence === "Weekly"
          ? Math.min(f.episodes, s.week - f.onAir + 1)
          : f.episodes;

  const score =
    (sum(films, (f) => f.audienceScore) + sum(p.leases, (x) => x.quality)) /
    Math.max(count, 1);
  const fresh = films.filter(
    (f) =>
      f.onAir + ((f.cadence === "Weekly" ? f.episodes : 1) - 1) >= s.week - 3,
  );
  const pull = sum(
    fresh,
    (f) =>
      Math.max(0, f.audienceScore - 35) +
      sum(
        f.brands,
        (i) => (s.brands[i].recognition - s.brands[i].fatigue) * 0.3,
      ),
  );
  const pressure =
    sum(
      rivals,
      (c) =>
        (c.quality + Math.min(20, c.library / 10) + c.marketing / 100) /
        c.price,
    ) / 400;
  const streamFx = departmentOperationalEffects(s);
  const satisfaction = clamp(
    score * 0.55 +
      (streamFx.streamingSatisfactionBonus || 0) +
      Math.min(20, count * 0.7) +
      Math.min(15, fresh.length * 6) +
      Math.min(10, Math.sqrt(p.content)) +
      Math.min(10, films.filter((f) => f.exclusiveHome).length) -
      p.price,
  );
  p.satisfaction = satisfaction;
  p.reputation = clamp((p.reputation * 8 + satisfaction * 2) / 10);
  const max = p.territories * 20000000;
  const boost = skill(s, "Streaming");
  const demand =
    ((((((Math.sqrt(count) * 950 +
      Math.sqrt(p.marketing) * 360 +
      Math.sqrt(p.content) * 250 +
      Math.max(0, pull) * 120) *
      (p.reputation + 25)) /
      100) *
      10) /
      p.price) *
      (1 + boost * 0.08) *
      Math.sqrt(p.territories)) /
    (1 + pressure);
  const churn =
    Math.min(
      0.35,
      0.004 +
        (100 - satisfaction) * 0.00022 +
        Math.max(0, p.price - 12) * 0.002 +
        pressure * 0.02 +
        (fresh.length ? 0 : 0.006),
    ) *
    (1 - 0.08 * boost) *
    (1 - (streamFx.streamingChurnReduction || 0));
  p.drops = p.fixed ? 0 : Math.min(p.subs, Math.round(p.subs * churn));
  p.churn = p.subs ? (100 * p.drops) / p.subs : 0;
  p.lost += p.drops;
  p.adds = p.fixed
    ? 0
    : Math.max(
        0,
        Math.min(
          max - p.subs + p.drops,
          Math.round(demand * (1 - p.subs / max)),
        ),
      );
  p.subs += p.adds - p.drops;
  milestone(s, p);
  for (const f of fresh)
    if (f.original)
      f.signups = (f.signups || 0) + Math.floor(p.adds / fresh.length);
  // Carry the fractional thousands forward to avoid weekly rounding drift.
  const units = (p.carry || 0) + p.subs * p.price * 12;
  p.income = Math.floor(units / 52000);
  p.carry = units % 52000;
  p.expense =
    p.base * p.territories +
    p.content +
    p.marketing +
    Math.ceil(p.subs * 0.0004);
  pay(s, null, "Subscriptions", p.income);
  pay(s, null, "Streaming operations", -p.expense, true);
  if (s.week % 4 === 0) {
    p.history.push([s.week, p.subs, p.income - p.expense]);
    if (p.history.length > 130) p.history.shift();
  }
}
