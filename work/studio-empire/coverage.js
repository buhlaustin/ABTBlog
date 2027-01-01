import { benchmarks } from "./benchmarks.js";
import { publish, initPress } from "./editor.js";
import { date } from "./world.js";
import { seasonal } from "./windows.js";

import { money } from "./currency.js";
import { isFestivalAcquisition } from "./festival-acquisition.js";
import { resolveBuyer } from "./acquisition-buyers.js";
export { money };
const studio = (s, f) =>
  f?.company == null &&
  !isFestivalAcquisition(f) &&
  (f?.attributedTo === "player" || f?.filmmaker || f?.indieEntry || f?.indieFilmmaker)
    ? f.filmmaker || s.producer || "Independent filmmaker"
    : resolveBuyer(s, f.company)?.label ?? s.studio;
const gross = (f) => f.dom + f.int;
const title = (f) => "“" + f.title + "”";
const films = (s) => [...s.films, ...s.competition];
const credits = (f) => (f.crew || [f.writer, f.coWriter, ...(f.cast || []), f.coDirector]).filter((id) => typeof id === "number" || id === "PLAYER");
function refs(s, f) {
  const keys = [
    "f" + f.id,
    "s" + (f.company ?? -1),
    ...(f.brands || []).map((i) => "b" + i),
  ];
  if (f.company != null && s.companies[f.company]) {
    const brand = (s.companies[f.company].brands || []).findIndex(
      (b) => f.title === b.title || f.title.startsWith(b.title + " "),
    );
    if (brand >= 0) keys.push("r" + f.company + "-" + brand);
  } else {
    const plan = s.plans.find((r) => r.public && r.film === f.id);
    if (plan) keys.push("l" + plan.id);
  }
  return keys;
}
export function story(s, f, section, angle, score, heads, body, extra = {}) {
  return {
    source: angle + "/" + f.id,
    section,
    angle,
    score,
    heads,
    body,
    refs: refs(s, f),
    manual: f.manual,
    ...extra,
  };
}
export function talentDeal(s, p, count, company, id, brand, change = "signs") {
  const label = company < 0 ? s.studio : s.companies[company]?.label || s.studio;
  const disclosed =
    brand &&
    (company >= 0 ||
      s.plans.some((r) => r.public && r.brand === brand.id) ||
      s.films.some(
        (f) =>
          f.brands.includes(brand.id) &&
          (f.announced || f.premiere || f.release <= s.week),
      ));
  const focus = disclosed && brand.title,
    extension = change !== "signs";
  const score =
    count >= 8
      ? 97
      : count >= 5
        ? 84
        : company < 0
          ? 67
          : p.pop >= 55
            ? 55
            : 35;
  const terms = count + "-picture";
  publish(s, {
    section: "Talent",
    angle: extension ? "extension" : "deal",
    source: change + "/" + id,
    score,
    refs: [
      "p" + p.id,
      "s" + company,
      ...(disclosed && company < 0 ? ["b" + brand.id] : []),
    ],
    heads: extension
      ? [
          p.name + " expands pact with " + label + " to " + count + " films",
          label + " lines up more work for " + p.name,
          "More pictures ahead for " + p.name + " at " + label,
        ]
      : [
          p.name + " signs " + terms + " deal with " + label,
          label + " secures " + p.name + " for " + count + " films",
          focus &&
            focus + " brings " + p.name + " aboard for " + count + " pictures",
          count + " films on the books for " + p.name + " at " + label,
          p.role + " " + p.name + " makes a film commitment to " + label,
        ],
    weights: [0, 0, focus ? 14 : 0],
    body: [
      label +
        " and " +
        p.name +
        " have " +
        (extension
          ? "expanded their agreement"
          : "agreed to a " + terms + " commitment") +
        (focus ? " for the " + focus + " franchise" : "") +
        ".",
      p.credits.length
        ? "The " +
          p.role.toLowerCase() +
          " has " +
          p.credits.length +
          " completed credits, most recently “" +
          p.credits.at(-1) +
          "”."
        : "The agreement comes before the " +
          p.role.toLowerCase() +
          "’s first completed screen credit in the studio era.",
    ],
  });
}
export function retirement(s, p) {
  if (p.credits.length < 4 && p.pop < 65) return;
  publish(s, {
    source: "retire/" + p.id,
    section: "Talent",
    angle: "retirement",
    score:
      p.pop >= 90 && p.credits.length >= 10
        ? 95
        : p.credits.length >= 12
          ? 58
          : 40,
    refs: ["p" + p.id],
    heads: [
      p.name + " retires after " + p.credits.length + " screen credits",
      p.role + " " + p.name + " steps away from film",
      "A final curtain for " + p.name,
    ],
    body: [
      p.name + " has retired at age " + p.age + ".",
      p.credits.length &&
        "The last production on the " +
          p.role.toLowerCase() +
          "’s filmography is “" +
          p.credits.at(-1) +
          "”.",
    ],
  });
}
export function festivalStory(s, f, label, award, review) {
  const t = title(f);
  publish(
    s,
    story(
      s,
      f,
      "Industry Events",
      award ? "jury" : "premiere",
      award ? 82 : 57,
      [
        t + (award ? " takes a jury prize at " : " premieres at ") + label,
        award
          ? label + " jury honors " + studio(s, f) + "’s " + t
          : label + " welcomes " + studio(s, f) + "’s " + t,
        award
          ? "Jury recognition for " + t + " at " + label
          : "From " +
            label +
            ", a " +
            (review >= 80 ? "strong" : "new") +
            " showing for " +
            t,
      ],
      [
        studio(s, f) +
          (f.company == null && (f.indieEntry || f.indieFilmmaker)
            ? " brought the independently made "
            : f.company == null
              ? " brought "
              : " brought its ") +
          f.genre.toLowerCase() +
          " film " +
          t +
          " to " +
          label +
          ".",
        "The premiere drew a review score of " +
          review +
          "/100" +
          (award ? " and a jury prize" : "") +
          ".",
      ],
      { source: "festival/" + f.id + "/" + label },
    ),
  );
}
export function acquisition(s, f, label) {
  const owner = studio(s, f),
    t = title(f),
    price = Number(f.acquisitionCost ?? (f.company != null ? f.cost : 0)),
    priced = price > 0,
    fee = priced ? money(price) : "";
  publish(
    s,
    story(
      s,
      f,
      "Business",
      "acquisition",
      f.company == null ? 62 : 46,
      [
        owner +
          " picks up " +
          t +
          " at " +
          label +
          (priced ? " for " + fee : ""),
        t +
          " finds a home at " +
          owner +
          (priced ? " in a " + fee + " deal" : ""),
        label +
          " market brings " +
          owner +
          " to " +
          t +
          (priced ? " for " + fee : ""),
      ],
      [
        owner +
          " acquired " +
          (f.distributionOnly ? "distribution " : "") +
          "rights to the " +
          f.genre.toLowerCase() +
          " film at " +
          label +
          (priced ? " for " + fee : "") +
          ".",
        f.release && "The release is scheduled for " + date(s, f.release) + ".",
      ],
      { subject: "s" + (f.company ?? -1), pause: f.company == null ? 0 : 20 },
    ),
  );
}
export function awardStory(s, c, results, credit) {
  if (!c.categories.length) return;
  const byFilm = new Map();
  for (const x of c.categories) {
    const items = results
      ? [{ id: x.winner, person: x.winnerPerson }]
      : x.nominees.map((id, idx) => ({ id, person: x.nomineePeople?.[idx] }));
    for (const item of items) {
      if (!byFilm.has(item.id)) byFilm.set(item.id, []);
      byFilm.get(item.id).push({ cat: x.cat, person: item.person });
    }
  }
  const list = [...byFilm].sort((a, b) => b[1].length - a[1].length);
  const entries = list.map(([id, cats]) => ({
    film: id < 0 ? s.competition[-1 - id] : s.films.find((f) => f.id === id),
    cats,
  }));
  const { film: f, cats } = entries[0],
    t = title(f),
    show = c.label;
  const tie = entries[1]?.cats.length === cats.length;
  const count =
    cats.length +
    " " +
    (results ? "win" : "nomination") +
    (cats.length === 1 ? "" : "s");
  const top = c.categories[0],
    first = entries.find((x) => x.cats.some((e) => e.cat === top.cat)).film;
  const people = entries
    .flatMap(({ film, cats }) =>
      cats.map((e) => (e.person !== undefined ? e.person : credit(film, e.cat))),
    )
    .filter((i) => i != null);
  const lines = entries.map(
    ({ film, cats }) =>
      title(film) +
      " — " +
      cats
        .map((e) => {
          const pid = e.person !== undefined ? e.person : credit(film, e.cat);
          const pName =
            pid === "PLAYER"
              ? s.producer || "President"
              : pid != null
                ? s.people[pid]?.name
                : null;
          return e.cat + (pName ? " (" + pName + ")" : "");
        })
        .join(", ") +
      ".",
  );
  const major = c.index === 5;
  if (
    !results &&
    !major &&
    !entries.some((x) => x.film.company == null) &&
    cats.length < 4
  )
    return;
  publish(s, {
    source: "show/" + c.week + "/" + c.index + "/" + results,
    section: "Awards",
    angle: results ? "results" : "shortlist",
    score: major ? (results ? 98 : 86) : results ? 78 : 58,
    refs: [
      ...entries.flatMap((x) => refs(s, x.film)),
      ...people.map((i) => "p" + i),
    ],
    manual: entries.some((x) => x.film.manual),
    heads: [
      results
        ? title(first) + " takes " + top.cat + " at the " + show
        : show +
          " shortlist includes " +
          t +
          " in " +
          cats.length +
          " categories",
      t + " earns " + count + " at the " + show,
      show +
        " " +
        (results ? "results" : "nominations") +
        " put " +
        studio(s, f) +
        "’s " +
        t +
        " in the spotlight",
      !tie && t + " leads the " + show + " with " + count,
    ],
    body: [
      t +
        " " +
        (tie ? "shares the lead" : "tops the field") +
        " with " +
        count +
        " across " +
        c.categories.length +
        " categories at the " +
        show +
        ".",
      ...lines.slice(0, 2),
      lines.slice(2).join(" "),
    ],
    pause: 0,
  });
}
function boxStory(s, f, record, world) {
  const t = title(f),
    owner = studio(s, f),
    g = gross(f),
    w = f.weekly.at(-1),
    n = f.weekly.length;
  const total = money(g),
    opening = f.weekly[0].total;
  const end = f.done || f.stage === "Library",
    net = f.revenue - f.cost;
  const event = seasonal(s, f, s.week).event;
  const report =
    n === 1
      ? owner + " opened " + t + " to " + total + " worldwide."
      : owner +
        "’s " +
        f.genre.toLowerCase() +
        " release has earned " +
        total +
        " in worldwide ticket sales over " +
        n +
        (n === 1 ? " week." : " weeks.");
  const split =
    "Domestic theaters accounted for " +
    money(f.dom) +
    " and international markets contributed " +
    money(f.int) +
    ".";
  const options = [];
  const filmRefs = [
    ...refs(s, f),
    ...credits(f)
      .filter((i) => i === "PLAYER" || s.people[i])
      .map((i) => "p" + i),
  ];
  const lead = credits(f)
    .map((i) => s.people[i])
    .find((p) => p?.role === "Actor" && p.pop >= 70);
  function angle(key, score, heads, context, source) {
    // Smaller scores compete on public interest. Historic and breaking grades
    // depend only on the achievement, never on ownership.
    const interest =
      (f.company == null ? 3 : 0) +
      (lead ? 3 : 0) +
      (resolveBuyer(s, f.company)?.prestige >= 70 ||
      (f.company == null && s.rep >= 70)
        ? 2
        : 0);
    options.push(
      story(
        s,
        f,
        "Box Office",
        key,
        score < 75 ? Math.min(74, score + interest) : score,
        heads,
        context ? [context, report, split] : [report, split],
        { refs: filmRefs, ...(source ? { source, pause: 0 } : {}) },
      ),
    );
  }
  if (world)
    angle(
      "world",
      100,
      [
        t + " becomes the highest-grossing film on the worldwide chart",
        owner + " takes the global crown with " + t,
        total + " lifts " + t + " to No. 1 all time",
      ],
      world,
    );
  if (record && opening >= 100000)
    angle(
      "record",
      82,
      [
        t +
          " posts the biggest first week of the simulation at " +
          money(opening),
        owner + " leads the simulated opening chart with " + t,
        "A new first-week high in the simulation for " + t,
      ],
      "The previous high among simulated first weeks was " +
        money(record) +
        ".",
    );
  const ranked = s.legacy?.current ?? [],
    position = ranked.indexOf(f.id);
  const before = s.legacy?.previous ?? [];
  if (
    position > 0 &&
    before.length &&
    (!before.includes(f.id) || before.indexOf(f.id) > position)
  ) {
    const displaced = before
      .slice(position)
      .find(
        (id) =>
          typeof id === "string" &&
          id.startsWith("history") &&
          !ranked.slice(0, position + 1).includes(id),
      );
    const benchmark = displaced && benchmarks[+displaced.slice(7)];
    if (benchmark && g > benchmark[2] && g - w.total <= benchmark[2]) {
      angle(
        "benchmark",
        88,
        [
          t + " passes “" + benchmark[0] + "” on the all-time chart",
          total + " puts " + t + " at No. " + (position + 1) + " worldwide",
          owner + " moves ahead of “" + benchmark[0] + "” with " + t,
        ],
        "The film ranks No. " +
          (position + 1) +
          " after passing the " +
          money(benchmark[2]) +
          " benchmark set by “" +
          benchmark[0] +
          "”.",
        "chart/" + f.id + "/" + displaced,
      );
    }
  }
  const mark = [3e6, 2e6, 1e6, 500000, 250000, 100000, 50000].find(
    (v) => g >= v && g - w.total < v,
  );
  if (mark)
    angle(
      "milestone",
      mark >= 1e6 ? 92 : mark >= 250000 ? 80 : 65,
      [
        t + " clears " + money(mark) + " worldwide",
        money(mark) + " and counting for " + owner + "’s " + t,
        "Week " + n + " takes " + t + " past the " + money(mark) + " mark",
        f.int > f.dom &&
          "International sales propel " + t + " over " + money(mark),
      ],
      "The film added " + money(w.total) + " this week.",
      "gross/" + f.id + "/" + mark,
    );
  if (n === 1) {
    const surprise = f.estimate > 0 && opening > f.estimate * 1.25;
    const soft = f.estimate >= 5000 && opening < f.estimate * 0.6;
    if (soft)
      angle(
        "soft",
        71,
        [
          t + " opens below expectations for " + owner,
          "A slow start for " + t + " at the worldwide box office",
        ],
        "Its debut came in well below pre-release expectations.",
      );
    const big = opening >= 25000;
    const high =
      opening >= 14000 || f.company == null || (event && opening >= 10000);
    const season = seasonal(s, f, s.week);
    angle(
      "opening",
      big ? 78 : surprise ? 70 : high ? 55 : 30,
      [
        t + " opens to " + total + " worldwide",
        owner + " draws " + total + " with " + t,
        "A " + total + " debut for " + t,
        event && t + " arrives for " + event + " with " + total,
        season.season > 1.09 &&
          "In peak " +
            f.genre.toLowerCase() +
            " season, " +
            t +
            " opens to " +
            total,
        surprise && t + " beats expectations for " + owner,
        f.int > f.dom && "Overseas audiences lead the way for " + t,
        lead && lead.name + " draws " + total + " in " + t,
        f.brands?.length &&
          "A " +
            total +
            " opening for the latest " +
            s.brands[f.brands[0]].title +
            " installment",
        event && owner + " collects " + total + " over " + event,
      ],
      event ? "The release coincided with " + event + "." : null,
    );
  }
  if (n === 2 && w.change <= -65 && opening >= 5000)
    angle(
      "drop",
      63,
      [
        t + " falls " + -w.change + "% in its second week",
        "A steep second-week slide for " + owner + "’s " + t,
      ],
      "Ticket sales fell from " +
        money(opening) +
        " to " +
        money(w.total) +
        ".",
    );
  if (n >= 3 && w.total >= 2000 && w.change >= -12)
    angle(
      "hold",
      61,
      [
        t + " holds on with " + money(w.total) + " in week " + n,
        "Audiences keep coming back to " + t,
      ],
      "This week’s take was " +
        money(w.total) +
        ", compared with " +
        money(f.weekly.at(-2).total) +
        " a week earlier.",
    );
  if (end) {
    const costs =
      "The studio recorded " +
      money(f.revenue) +
      " in receipts against " +
      money(f.cost) +
      " in costs, " +
      (net < 0 ? "a loss of " : "a gain of ") +
      money(Math.abs(net)) +
      " at the close of the run.";
    if (net < 0)
      angle(
        "loss",
        -net >= 100000 ? 95 : -net >= 10000 ? 80 : 50,
        [
          t + " closes in the red despite " + total + " in ticket sales",
          owner + " faces a " + money(-net) + " shortfall on " + t,
          "Sales fall short of costs for " + t,
        ],
        costs,
      );
    else if (opening > 0 && g >= opening * 7 && g >= 10000)
      angle(
        "sleeper",
        79,
        [
          "From a " + money(opening) + " start, " + t + " climbs to " + total,
          t + " finds its audience over " + n + " weeks",
        ],
        costs,
      );
    else if (f.budget <= 10000 && net > f.cost * 2 && g >= 10000)
      angle(
        "independent",
        76,
        [
          t + " turns a modest budget into " + total + " in ticket sales",
          "A small production pays off for " + owner,
          "With " + t + ", " + owner + " lands a low-budget hit",
        ],
        costs,
      );
    else if (f.int > f.dom * 2 && g >= 100000)
      angle(
        "overseas",
        73,
        [
          "International markets deliver " + money(f.int) + " for " + t,
          t + " finds its biggest audience overseas",
        ],
        costs,
      );
    else if (g >= 50000 || f.company == null)
      angle(
        "close",
        57,
        [
          t + " ends its run at " + total,
          owner + " wraps a " + n + "-week run for " + t,
        ],
        costs,
      );
  }
  return options.sort((a, b) => b.score - a.score)[0];
}
function franchise(s, f) {
  const key = refs(s, f).find((k) => /^[br]/.test(k));
  if (!key) return;
  const prior = (f.company == null ? s.films : s.competition)
    .filter(
      (x) =>
        x.company === f.company &&
        x.release < f.release &&
        x.weekly.length &&
        refs(s, x).includes(key),
    )
    .sort((a, b) => b.release - a.release);
  const prev = prior[0];
  if (!prev) return;
  const total = prior.reduce((n, x) => n + gross(x), gross(f));
  const t = title(f),
    old = title(prev),
    strong = gross(f) > gross(prev);
  const passed = [1e7, 5e6, 1e6, 5e5, 1e5].find(
    (m) => total >= m && total - gross(f) < m,
  );
  if (gross(f) === gross(prev)) return;
  if (!passed && gross(f) < gross(prev) * 1.35 && gross(f) > gross(prev) * 0.6)
    return;
  const comparison =
    t +
    " earned " +
    money(gross(f)) +
    " worldwide, compared with " +
    money(gross(prev)) +
    " for " +
    old +
    ".";
  return story(
    s,
    f,
    "Franchises",
    "series",
    passed ? 83 : 68,
    [
      passed && t + " takes the series past " + money(passed),
      strong
        ? t + " overtakes " + old + " worldwide"
        : t + " trails " + old + " at the box office",
      strong
        ? "A bigger audience for " + studio(s, f) + "’s " + t
        : "A weaker showing for " + studio(s, f) + "’s " + t,
      strong && t + " adds " + money(gross(f)) + " to the franchise",
      !strong &&
        "After " +
          old +
          ", a drop of " +
          Math.round(100 * (1 - gross(f) / gross(prev))) +
          "% for " +
          t,
    ],
    [
      comparison,
      "The " +
        (prior.length + 1) +
        " releases have collected " +
        money(total) +
        " in combined ticket sales.",
    ],
    {
      refs: [...refs(s, f), "f" + prev.id],
      manual: !!f.manual || prior.some((x) => x.manual),
      weights: [20],
    },
  );
}
function analysis(s, all) {
  const annual = s.week % 52 === 51;
  if (!annual && s.week % 13 !== 12) return;
  const start = s.week - (annual ? 51 : 12);
  const tally = new Map(),
    groups = new Map();
  let amount = 0,
    manual = false,
    count = 0;
  for (const f of all) {
    if (!(f.release <= s.week) || f.release + f.weekly.length <= start)
      continue;
    const take = f.weekly
      .slice(Math.max(0, start - f.release))
      .reduce((n, x) => n + x.total, 0);
    if (!take) continue;
    count++;
    amount += take;
    manual ||= !!f.manual;
    tally.set(f.genre, (tally.get(f.genre) || 0) + take);
    const key = f.company ?? -1;
    groups.set(key, (groups.get(key) || 0) + take);
  }
  if (count < 7 || groups.size < 2) return;
  const leader = (map) => [...map].sort((a, b) => b[1] - a[1])[0];
  const [genre, sum] = leader(tally),
    [id, receipts] = leader(groups);
  const label = s.companies[id]?.label ?? s.studio;
  const share = Math.round((100 * sum) / amount),
    market = Math.round((100 * receipts) / amount);
  const previous = s.press.trend;
  if (
    !annual &&
    (share < 42 ||
      (previous?.genre === genre && Math.abs(previous.share - share) < 10))
  )
    return;
  s.press.trend = { genre, share };
  const period = annual
    ? String(s.year + Math.floor(s.week / 52))
    : "the quarter";
  publish(s, {
    source: "analysis/" + s.week,
    section: "Analysis",
    angle: annual ? "year" : "trend",
    score: annual ? 81 : 62,
    refs: ["s" + id],
    manual,
    heads: [
      genre + " takes " + share + "% of ticket sales in " + period,
      label + " leads " + period + " with " + market + "% of the market",
      "How " + count + " films brought in " + money(amount) + " in " + period,
      "Box office review · " + genre + " tops the genre chart for " + period,
    ],
    body: [
      "Across " +
        count +
        " films playing in " +
        period +
        ", theaters reported " +
        money(amount) +
        " worldwide. " +
        genre +
        " releases accounted for " +
        money(sum) +
        ".",
      label +
        " led distributors with " +
        money(receipts) +
        " in ticket sales, a " +
        market +
        "% share of the market.",
    ],
  });
}
export function weeklyCoverage(s) {
  initPress(s);
  const all = films(s),
    running = all
      .filter(
        (f) => f.weekly.length && f.release + f.weekly.length - 1 === s.week,
      )
      .sort((a, b) => b.weekly.at(-1).total - a.weekly.at(-1).total);
  const old = s.legacy?.history.at(-2),
    top = s.legacy?.history.at(-1);
  const candidates = [];
  for (const f of running) {
    const record = f.weekly.length === 1 && f.weekly[0].total > s.press.opening;
    const previous = s.press.opening;
    if (record) s.press.opening = f.weekly[0].total;
    const world =
      old &&
      top.id === f.id &&
      top.week === s.week &&
      "The film displaced " +
        old.title +
        " on the all-time chart. The previous leader stood at " +
        money(old.gross) +
        ".";
    const box = boxStory(s, f, record && previous, world);
    const series = (f.done || f.stage === "Library") && franchise(s, f);
    const best = series && (!box || box.score < series.score) ? series : box;
    if (best && box && series && best.score >= 75)
      best.body.push((best === box ? series : box).body[0]);
    if (
      best &&
      f.company == null &&
      f.kind &&
      f.kind !== "Original" &&
      f.audienceScore != null &&
      f.critics != null &&
      Math.abs(f.critics - f.audienceScore) >= 25
    )
      best.body.push(
        "Critics gave the " +
          f.kind.toLowerCase() +
          " " +
          f.critics +
          "/100, while audiences scored it " +
          f.audienceScore +
          "/100.",
      );
    if (best && best.angle === "world" && old.title.endsWith(" †"))
      best.manual = true;
    if (best) candidates.push(best);
    if (f.done || f.stage === "Library") {
      const veteran = credits(f)
        .map((i) => s.people[i])
        .find(
          (p) => p && p.credits.length >= 10 && p.credits.length % 10 === 0,
        );
      if (veteran)
        candidates.push(
          story(
            s,
            f,
            "Talent",
            "career",
            60,
            [
              title(f) +
                " marks screen credit No. " +
                veteran.credits.length +
                " for " +
                veteran.name,
              veteran.name +
                " reaches " +
                veteran.credits.length +
                " credits with " +
                title(f),
            ],
            [
              veteran.name +
                " worked on the " +
                f.genre.toLowerCase() +
                " release for " +
                studio(s, f) +
                ". The " +
                veteran.role.toLowerCase() +
                "’s films have grossed " +
                money(veteran.gross) +
                " combined.",
            ],
            {
              refs: [...refs(s, f), "p" + veteran.id],
              subject: "p" + veteran.id,
              source: "career/" + veteran.id + "/" + veteran.credits.length,
            },
          ),
        );
      const p = credits(f)
        .map((i) => s.people[i])
        .find(
          (p) =>
            p && p.credits.length <= 4 && p.pop >= 70 && f.revenue > f.cost,
        );
      if (p)
        candidates.push(
          story(
            s,
            f,
            "Talent",
            "breakout",
            58,
            [
              p.name + " breaks through with " + title(f),
              title(f) + " puts " + p.name + " on the map",
              "One to watch at " + studio(s, f) + " — " + p.name,
            ],
            [
              p.name +
                " has " +
                p.credits.length +
                " completed credits. The " +
                p.role.toLowerCase() +
                "’s latest film finished with " +
                money(gross(f)) +
                " in worldwide ticket sales.",
            ],
            {
              refs: [...refs(s, f), "p" + p.id],
              subject: "p" + p.id,
              source: "breakout/" + p.id,
            },
          ),
        );
    }
  }
  const [a, b] = running;
  if (
    b &&
    a.weekly.at(-1).total >= 5000 &&
    b.weekly.at(-1).total >= a.weekly.at(-1).total * 0.95
  ) {
    const gap = a.weekly.at(-1).total - b.weekly.at(-1).total;
    candidates.push(
      story(
        s,
        a,
        "Box Office",
        "race",
        73,
        [
          gap
            ? title(a) + " narrowly edges " + title(b)
            : title(a) + " and " + title(b) + " tie at the top",
          "A close race between " + title(a) + " and " + title(b),
        ],
        [
          title(a) +
            " took " +
            money(a.weekly.at(-1).total) +
            " this week and " +
            title(b) +
            " brought in " +
            money(b.weekly.at(-1).total) +
            ".",
        ],
        {
          refs: [...refs(s, a), ...refs(s, b)],
          manual: !!a.manual || !!b.manual,
          source: "race/" + [a.id, b.id].sort().join("/"),
        },
      ),
    );
  }
  for (const e of candidates.sort((a, b) => b.score - a.score)) {
    if (
      e.score >= 65 ||
      (e.score >= 45 &&
        !candidates.some(
          (x) => x.score >= e.score + 25 && x.refs[0] === e.refs[0],
        ))
    )
      publish(s, e);
  }
  analysis(s, all);
}
export function dated(s, f, oldDate) {
  const t = title(f),
    w = f.announced ?? f.release;
  if (!w || w === oldDate) return;
  const owner = studio(s, f),
    shift = oldDate ? Math.abs(w - oldDate) : 0;
  const delay = oldDate && w > oldDate;
  const heads = oldDate
    ? [
        t + (delay ? " moves back to " : " moves up to ") + date(s, w),
        owner + " shifts " + t + " to " + date(s, w),
        "A new release week for " + t,
      ]
    : [
        owner + " sets " + date(s, w) + " for " + t,
        t + " joins the " + date(s, w) + " release calendar",
        f.kind &&
          f.kind !== "Original" &&
          f.kind + " on the way as " + owner + " dates " + t,
      ];
  publish(
    s,
    story(
      s,
      f,
      "Productions",
      oldDate ? "move" : "date",
      oldDate
        ? shift >= 4
          ? 76
          : 55
        : f.company != null
          ? f.budget >= 20000
            ? 58
            : 35
          : 62,
      heads,
      [
        owner +
          " has scheduled its " +
          f.genre.toLowerCase() +
          " film for " +
          date(s, w) +
          ".",
        oldDate &&
          "The previous date was " +
            date(s, oldDate) +
            ", a change of " +
            shift +
            " weeks.",
      ],
      { source: "date/" + f.id + "/" + w, pause: 1 },
    ),
  );
}
const contracts = new Set([
  "submitDeal",
  "acceptDeal",
  "exerciseDeal",
  "amendDeal",
  "endDeal",
]);
const slates = new Set(["announce", "revisePlan", "shelve", "present"]);
export function publicAction(s, prior, action, d) {
  if (contracts.has(action)) return contractCoverage(s, prior, action, d);
  if (slates.has(action)) return slateCoverage(s, prior, action, d);
  if (
    [
      "planDate",
      "market",
      "press",
      "sbFilm",
      "accept",
      "license",
      "resolve",
      "cancel",
      "shoot",
    ].includes(action)
  )
    productionCoverage(s, prior, action, d);
}
function contractCoverage(s, prior, action, d) {
  const a = s.agreements?.find((x) => x.id === +d.id);
  if (
    a &&
    ["acceptDeal", "submitDeal", "exerciseDeal", "amendDeal"].includes(
      action,
    ) &&
    a.status === "Active"
  ) {
    const changed = ["amendDeal", "exerciseDeal"].includes(action);
    const before = prior.agreements.find((x) => x.id === a.id);
    if (!changed || a.count > before.count)
      talentDeal(
        s,
        s.people[a.person],
        a.count,
        -1,
        a.id + "/" + a.count,
        s.brands[a.brand],
        changed ? "extends" : "signs",
      );
    else if (a.end > before.end) {
      const p = s.people[a.person];
      publish(s, {
        source: "term/" + a.id + "/" + a.end,
        refs: ["p" + p.id, "s-1"],
        section: "Talent",
        angle: "renewal",
        score: 69,
        heads: [
          p.name + " extends studio partnership",
          s.studio + " renews pact with " + p.name,
        ],
        body: [
          s.studio +
            " and " +
            p.name +
            " have extended their existing film agreement.",
        ],
      });
    }
  }
  if (a && action === "endDeal") {
    const p = s.people[a.person];
    publish(s, {
      source: "exit/" + a.id,
      refs: ["p" + p.id, "s-1"],
      section: "Talent",
      angle: "exit",
      score: 66,
      heads: [
        p.name + " and " + s.studio + " part ways",
        s.studio + " ends agreement with " + p.name,
      ],
      body: [
        "The " +
          p.role.toLowerCase() +
          "’s multi-film agreement has ended ahead of its original expiration date.",
      ],
    });
  }
}
function slateCoverage(s, prior, action, d) {
  if (["announce", "revisePlan", "shelve"].includes(action)) {
    const r = s.plans.find((x) => x.id === +d.id);
    if (!r?.public) return;
    const prev = prior.plans.find((x) => x.id === r.id);
    if (action === "revisePlan" && prev.due === r.due) return;
    const cancelled = action === "shelve",
      change = action === "revisePlan";
    publish(s, {
      section: "Franchises",
      angle: action,
      score:
        r.kind === "Crossover" || s.brands[r.brand]?.recognition >= 80
          ? 95
          : 72,
      source:
        action === "revisePlan" && r.film
          ? "date/" + r.film + "/" + r.due
          : action + "/" + r.id + "/" + r.due,
      refs: [
        "l" + r.id,
        "s-1",
        ...(r.brand != null ? ["b" + r.brand] : []),
        ...(r.film ? ["f" + r.film] : []),
      ],
      heads: cancelled
        ? [
            s.studio + " shelves " + title(r),
            title(r) + " dropped from the slate",
          ]
        : change
          ? [
              s.studio + " shifts " + title(r) + " to " + date(s, r.due),
              title(r) + " changes release plans",
            ]
          : [
              s.studio + " announces " + title(r),
              title(r) + " joins the " + r.arc + " slate",
              r.kind + " in the works at " + s.studio + " with " + title(r),
            ],
      body: [
        s.studio +
          (cancelled ? " has dropped " : " has scheduled ") +
          title(r) +
          (cancelled
            ? " from its announced slate."
            : " for " + date(s, r.due) + "."),
        "The project is part of " + r.arc + ".",
      ],
      pause: 0,
    });
  }
  if (action === "present") {
    const c = s.presentations.at(-1),
      rows = s.plans.filter(
        (r) =>
          !r.closed &&
          (d["p" + r.id] ||
            (c?.perFilmReactions && c.perFilmReactions.some((pf) => pf.planId === r.id))),
      );
    if (!rows.length) return;
    publish(s, {
      section: "Industry Events",
      angle: "presentation",
      source: "showcase/" + s.week,
      refs: [
        "s-1",
        ...rows.flatMap((r) => [
          "l" + r.id,
          ...(r.film ? ["f" + r.film] : []),
          ...(r.brand != null ? ["b" + r.brand] : []),
        ]),
      ],
      score: rows.length >= 3 ? 96 : 82,
      heads: [
        s.studio + " puts " + title(rows[0]) + " center stage at " + c.label,
        c.label +
          " audiences give " +
          s.studio +
          " a " +
          (c.reaction >= 75 ? "warm" : c.reaction < 40 ? "cool" : "mixed") +
          " reception",
        rows.length > 1 &&
          s.studio + " unveils " + rows.length + "-film slate at " + c.label,
      ],
      body: [
        s.studio +
          " presented " +
          rows.map(title).join(", ") +
          " at " +
          c.label +
          ".",
        "The showcase featured " +
          c.acts.join(", ") +
          ". Audience response measured " +
          c.reaction +
          "/100.",
      ],
    });
  }
}
function productionCoverage(s, prior, action, d) {
  const f = s.films.find((x) => x.id === +d.id);
  if (!f) return;
  const previous = prior.films.find((x) => x.id === f.id);
  if (["planDate", "market", "press", "sbFilm"].includes(action))
    dated(s, f, previous?.announced ?? previous?.release);
  if (action === "license") {
    const row = [...(s.ledger || [])]
      .reverse()
      .find((r) => r[1] === "Licensing" && r[3] === f.id);
    const feeAmt = row?.[2] || 0;
    const priced = feeAmt > 0;
    const fee = priced ? money(feeAmt) : "";
    publish(
      s,
      story(
        s,
        f,
        "Business",
        "license",
        59,
        [
          s.studio +
            " licenses " +
            title(f) +
            " for a year" +
            (priced ? " for " + fee : ""),
          title(f) +
            " lands a one-year licensing deal" +
            (priced ? " worth " + fee : ""),
        ],
        [
          (priced
            ? "The one-year agreement is worth " + fee + " and runs through "
            : "The agreement runs through ") +
            date(s, f.license) +
            ".",
        ],
        { source: "annual-license/" + f.id + "/" + f.license },
      ),
    );
  }
  if (action === "accept") {
    const o = f.deals.at(-1);
    const priced = o?.upfront > 0;
    const fee = priced ? money(o.upfront) : "";
    publish(
      s,
      story(
        s,
        f,
        "Business",
        "license",
        62,
        [
          o.buyer +
            " licenses " +
            title(f) +
            (priced ? " for " + fee : ""),
          title(f) +
            " finds a new home with " +
            o.buyer +
            (priced ? " in a " + fee + " deal" : ""),
        ],
        [
          s.studio +
            " has licensed " +
            title(f) +
            " to " +
            o.buyer +
            " for " +
            o.channel.toLowerCase() +
            (priced ? " at " + fee : "") +
            ".",
        ],
        { source: "license/" + f.id + "/" + f.deals.length },
      ),
    );
  }
  if (
    !(
      action === "press" && ["Confirm cast", "Address dispute"].includes(d.type)
    ) &&
    !f.announced &&
    !f.premiere &&
    !s.plans.some((r) => r.film === f.id && r.public)
  )
    return;
  const t = title(f);
  if (action === "press" && d.type === "Address dispute")
    publish(
      s,
      story(
        s,
        f,
        "Productions",
        "dispute",
        73,
        [
          s.studio + " addresses dispute on " + t,
          t + " production dispute draws public response",
        ],
        [
          s.studio + " issued a statement on the production.",
          "“" + d.text + "”",
        ],
      ),
    );
  if (
    (action === "resolve" && d.choice === "replace") ||
    action === "replaceActor"
  ) {
    const changed = f.cast.findIndex(
      (id, i) => i >= 1 && previous?.cast?.[i] !== id,
    );
    const slot = changed >= 1 ? changed : 1;
    const oldName =
      previous.cast[slot] === "PLAYER"
        ? s.producer || "President"
        : s.people[previous.cast[slot]]?.name || "Cast member";
    const leadName =
      f.cast[slot] === "PLAYER"
        ? s.producer || "President"
        : s.people[f.cast[slot]]?.name || "Cast member";
    publish(
      s,
      story(
        s,
        f,
        "Talent",
        "recast",
        77,
        [
          leadName + " replaces " + oldName + " in " + t,
          t + " changes leads as " + leadName + " steps in",
        ],
        [
          oldName + " has left the production.",
          leadName +
            " joins director " +
            (f.cast[0] === "PLAYER" ? (s.producer || "President") : s.people[f.cast[0]]?.name || "Director") +
            " on the film.",
        ],
        { refs: [...refs(s, f), "p" + lead.id, "p" + old.id] },
      ),
    );
  }
  if (action === "cancel")
    publish(
      s,
      story(
        s,
        f,
        "Productions",
        "cancel",
        f.budget >= 30000 || f.brands.length ? 96 : 78,
        [s.studio + " pulls the plug on " + t, t + " scrapped by " + s.studio],
        [
          s.studio +
            " has cancelled its " +
            f.genre.toLowerCase() +
            " project.",
          previous.announced &&
            "The film had been announced for " +
              date(s, previous.announced) +
              ".",
        ],
      ),
    );
  if (action === "shoot" || (action === "press" && d.type === "Confirm cast")) {
    const plan = s.plans.find((r) => r.public && r.film === f.id);
    const character =
      plan &&
      s.characters.find(
        (c) =>
          c.parts.some((x) => x.plan === plan.id) &&
          c.parts.some((x) => x.released),
      );
    let returnLine = "";
    if (character) {
      const prior = character.parts
        .filter((x) => x.released)
        .sort((a, b) => b.released - a.released)[0];
      const current = character.parts.find((x) => x.plan === plan.id);
      const actor = s.people[f.cast[current.slot]];
      if (actor) {
        returnLine =
          actor.name +
          (prior.actor === actor.id
            ? " returns as "
            : " takes over the role of ") +
          character.name;
      }
    }
    const leadDirector = f.cast[0] === "PLAYER" ? { name: s.producer || "President", rep: s.rep || 55, pop: 60 } : s.people[f.cast[0]];
    const coDirectorName =
      f.coDirector == null
        ? ""
        : f.coDirector === "PLAYER"
          ? s.producer || "President"
          : s.people[f.coDirector]?.name || "";
    const director = leadDirector
      ? {
          ...leadDirector,
          name: coDirectorName ? leadDirector.name + " & " + coDirectorName : leadDirector.name,
        }
      : leadDirector;
    const actors = f.cast.slice(1).map((i) => s.people[i]).filter(Boolean);
    const lead = actors[0];
    const castNames =
      actors.length === 1
        ? actors[0].name
        : actors.length === 2
          ? actors[0].name + " and " + actors[1].name
          : actors[0].name +
            ", " +
            actors[1].name +
            " and " +
            (actors.length - 2) +
            " other" +
            (actors.length - 2 === 1 ? "" : "s");
    const maxPop = Math.max(...actors.map((a) => a.pop || 0), 0);
    publish(
      s,
      story(
        s,
        f,
        "Productions",
        "cast",
        maxPop >= 75 ? 82 : 64,
        [
          lead.name + " leads " + t + " for " + director.name,
          actors.length >= 3
            ? director.name +
              " assembles " +
              actors.length +
              "-actor ensemble led by " +
              lead.name +
              " for " +
              t
            : director.name + " brings " + castNames + " together in " + t,
          s.studio + " confirms the cast of " + t,
          returnLine && returnLine + " in " + t,
        ],
        [
          director.name +
            " directs " +
            castNames +
            " in the " +
            f.genre.toLowerCase() +
            " film.",
          returnLine
            ? returnLine + "."
            : s.studio + " is backing the production.",
        ],
        {
          weights: [0, 0, 0, 22],
          refs: [...refs(s, f), ...f.cast.map((i) => "p" + i)],
        },
      ),
    );
  }
}
