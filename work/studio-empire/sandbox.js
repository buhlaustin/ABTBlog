import { assertBrandTargetable } from "./franchises.js";
import { initRivalCapital } from "./live-historical.js";
import { historicalValuationScale, simDate } from "./history.js";
import { moveDate, future } from "./windows.js";
import { ALL_TALENT_ROLES, setPersonMultiRoles } from "./talent.js";
import { eligible, eligibleShow } from "./season.js";
import { rivals, check, name, num, genres, refresh, news } from "./world.js";
import { isSoldStudioFilm } from "./sold-film.js";
export const groups = {
  Empire: {
    openStreaming: "Bypass platform requirements",
    soloStreaming: "Disable streaming competitors",
    stableTeam: "No applicant retirement",
    noCorporateLife: "Disable Corporate Life (events, culture & benefits upkeep)",
  },
  Finance: {
    unlimited: "Unlimited funds",
    solvent: "Prevent bankruptcy",
    noOverrun: "No budget overruns",
    freeAds: "Free marketing",
    freeCast: "No salaries",
    noPenalties: "Waive contractual bonuses and participation",
    noInvestorPressure: "Disable investor pressure & dilution caps",
    noPublicMarkets: "Disable public market & IPO mechanics",
    noOpex: "Disable structural OpEx & overhead",
    bypassFinancingEligibility: "Bypass corporate lifecycle & financing eligibility locks",
  },
  Production: {
    instantScript: "Instant writing",
    instantPrep: "Auto-cast on approval",
    instantShoot: "Instant photography",
    instantPost: "Instant finishing",
    noDelay: "No production delays",
    noIncident: "No incidents",
    parallel: "Allow overlapping bookings",
  },
  Talent: {
    available: "All talent available",
    accept: "Guaranteed contract acceptance",
    relaxDeals: "Ignore role, scope and priority restrictions",
    noRetire: "No retirement",
    noExit: "No departures",
    freeze: "Freeze salary increases",
    friendly: "Protect relationships",
  },
  Industry: {
    noSeasons: "Disable seasonal demand",
    noCompetition: "Disable competition penalties",
    noStudios: "Suspend competing studios",
    noReleases: "Pause rival releases",
    fresh: "No franchise fatigue",
    confidence: "Protect audience confidence",
    reputation: "Protect studio reputation",
    festivals: "Guaranteed festival selection",
    theaters: "Guaranteed theatrical distribution",
    promises: "No announcement penalties",
  },
};
export const sliders = {
  intensity: "Competition intensity",
  costs: "Production costs",
  duration: "Stage length",
  market: "Market size",
  demand: "Audience demand",
  economy: "Economic strength",
  frequency: "Incident frequency",
};
export const presets = {
  "Unlimited Hollywood": { unlimited: true, available: true, solvent: true },
  "Independent Filmmaker": {
    cash: 2200,
    costs: 60,
    rivals: 2,
    prestige: 25,
  },
  "Franchise Architect": { unlimited: true, fresh: true, promises: true },
  "Instant Producer": {
    instantScript: true,
    instantPrep: true,
    instantShoot: true,
    instantPost: true,
  },
  "Hollywood Tycoon": { cash: 150000, rivals: 8, intensity: 170 },
  "Blank Slate": { rivals: 0 },
};
export const defaults = {
  year: 2026,
  cash: 10000,
  rep: 0,
  prestige: 0,
  trust: 50,
  level: 1,
  rivals: 5,
};
const flags = Object.values(groups).flatMap((x) => Object.keys(x));
export function settings(d) {
  const r = {};
  for (const k of flags) r[k] = !!d[k];
  for (const k of Object.keys(sliders))
    r[k] = num(d[k] ?? 100, k === "frequency" ? 0 : 10, 300);
  return r;
}
export const scale = (s, k) => (s.rules?.[k] ?? 100) / 100;
export function convert(state) {
  check(state.mode !== "Sandbox", "Already a Sandbox game");
  const s = structuredClone(state);
  s.mode = "Sandbox";
  s.rules = settings({});
  s.preset = "Career copy";
  s.prestige ??= s.rep;
  s.bankrupt = false;
  return s;
}
export function configure(s, d) {
  s.mode = "Sandbox";
  s.preset = d.preset || "Custom";
  s.rules = settings(d);
  s.trust = num(d.trust ?? 50, 0, 100);
  s.rep = num(d.rep ?? 0, 0, 100);
  s.prestige = num(d.prestige ?? 0, 0, 100);
  const m = num(d.rivals ?? 5, 0, rivals.length);
  while (s.companies.length < m)
    s.companies.push({
      label: rivals[s.companies.length],
      gross: 0,
      prestige: 30,
      brands: [],
      focus: "Variety",
    });
  s.companies.length = m;
  refresh(s);
  initRivalCapital(s, historicalValuationScale(simDate(s).year));
  return s;
}
export function guard(s) {
  if (!s.rules) return () => {};
  const undo = [];
  function floor(x, k, enabled, dir = 1) {
    if (!enabled || x[k] == null) return;
    const value = x[k];
    undo.push(() => {
      if (dir * x[k] < dir * value) x[k] = value;
    });
  }
  const r = s.rules;
  floor(s, "rep", r.reputation);
  floor(s, "trust", r.confidence);
  for (const b of s.brands) {
    b.confidence ??= 50;
    floor(b, "confidence", r.confidence);
  }
  for (const f of s.films) {
    f.confidence ??= 50;
    floor(f, "confidence", r.confidence);
  }
  for (const p of s.people) {
    floor(p, "fee", r.freeze, -1);
    floor(p, "loyalty", r.friendly);
    for (const k in p.rivals) floor(p.rivals, k, r.friendly);
  }
  for (const k in s.ties) floor(s.ties, k, r.friendly);
  return () => {
    for (const fn of undo) fn();
    if (r.fresh) s.brands.forEach((b) => (b.fatigue = 0));
  };
}
export function edit(s, f, a, d, pay) {
  check(s.mode === "Sandbox", "Sandbox only");
  switch (a) {
    case "sbBenchmark": {
      const gross = num(d.gross, 1, 100000000);
      const list = (s.customRecords ??= []);
      list.push({
        id: "custom" + list.length,
        title: name(d.title) + " †",
        year: num(d.year, 1888, s.year + Math.floor(s.week / 52)),
        gross,
        dom: num(d.dom, 0, gross),
        origin: "Custom",
      });
      break;
    }
    case "sbSettings":
      s.rules = settings(d);
      s.level = num(d.level, 0, 2);
      s.rep = num(d.rep, 0, 100);
      s.trust = num(d.trust, 0, 100);
      s.prestige = num(d.prestige, 0, 100);
      if (s.rules.fresh) s.brands.forEach((b) => (b.fatigue = 0));
      break;
    case "sbMoney":
      pay(
        s,
        null,
        "Sandbox adjustment",
        num(d.amount, -100000000, 100000000),
        true,
      );
      break;
    case "sbTalent": {
      const p = d.person === "" ? null : s.people[d.person];
      check(
        ["Actor", "Writer", "Director"].includes(d.role) &&
          genres.includes(d.genre),
      );
      check(
        !d.secondary ||
          (genres.includes(d.secondary) && d.secondary !== d.genre),
        "Choose two different specialties",
      );
      if (p && p.role !== d.role)
        check(
          !p.job &&
            !s.markets.some(
              (x) => x.writer === p.id || x.cast.includes(p.id),
            ) &&
            !s.characters.some((c) => c.preferred === p.id) &&
            !p.options &&
            !p.rivalDeal?.left &&
            !s.agreements?.some(
              (a) =>
                a.person === p.id &&
                ["Proposed", "Under negotiation", "Active"].includes(a.status),
            ) &&
            !p.credits.length &&
            !s.films.some((x) => x.writer === p.id || x.cast?.includes(p.id)) &&
            !s.market.some((x) => x.writer === p.id) &&
            !s.competition.some((x) => x.crew.includes(p.id)),
          "Cannot change a credited or booked profession",
        );
      const t = {
        name: name(d.title),
        role: d.role,
        bio: d.bio || "",
        category: d.role === "Actor" ? d.category || "Actor" : null,
        age: num(d.age, 18, 110),
        skill: num(d.skill, 0, 100),
        pop: num(d.pop, 0, 100),
        rep: num(d.rep, 0, 100),
        genre: d.genre,
        secondary:
          d.secondary ||
          (p?.secondary && p.secondary !== d.genre
            ? p.secondary
            : d.genre === "Drama"
              ? "Thriller"
              : "Drama"),
        fee: num(d.fee, 1, 1000000),
        reliable: num(d.reliable, 0, 100),
        experience: num(d.experience || 0),
        until: s.week + num(d.wait || 0),
        retireAt: num(d.retireAt || 72, 18, 120),
        retired: !!d.retired,
      };
      if (p) {
        const writing = s.films.filter(
          (f) => f.stage === "Writing" && f.writer === p.id,
        );
        check(
          !t.retired ||
            (!p.job &&
              !writing.length &&
              !p.options &&
              !p.rivalDeal?.left &&
              !s.agreements?.some(
                (a) =>
                  a.person === p.id &&
                  ["Proposed", "Under negotiation", "Active"].includes(
                    a.status,
                  ),
              ) &&
              !(p.exclusive > s.week)),
          "Finish current work before retirement",
        );
        check(
          !writing.some((f) => s.week + f.left > t.until),
          "Cannot shorten an active writing contract",
        );
        if (p.role === "Actor" && p.category !== t.category)
          check(
            !s.films.some((x) => x.entered && x.cast?.includes(p.id)),
            "Awards category locked by submitted credits",
          );
        Object.assign(p, t);
      } else
        s.people.push({
          ...t,
          id: s.people.length,
          credits: [],
          awards: [],
          options: 0,
          gross: 0,
        });
      break;
    }
    case "sbTalentRoles": {
      const p = s.people[+d.person];
      check(p, "Choose a talent profile");
      const chosen = ALL_TALENT_ROLES.filter((r) => d["role_" + r] || d[r]);
      const skills = {};
      for (const r of ALL_TALENT_ROLES) {
        const raw = d["skill_" + r];
        if (raw !== undefined && raw !== "") skills[r] = Number(raw);
      }
      setPersonMultiRoles(s, p, { roles: chosen, roleSkills: skills });
      news(s, "Updated multi-role eligibility for " + p.name + " in Sandbox Mode");
      break;
    }
    case "sbStudio": {
      check(!d.genre || genres.includes(d.genre));
      const x = {
        label: name(d.title),
        capital: num(d.capital, 0, 100000000),
        rep: num(d.rep, 0, 100),
        prestige: num(d.prestige, 0, 100),
        genre: d.genre,
        focus: name(d.focus),
        interval: num(d.interval, 2, 104),
        franchise: num(d.franchise, 0, 100),
        intensity: num(d.intensity, 10, 300),
      };
      check(
        x.label !== s.studio &&
          !s.companies.some(
            (c, i) => c.label === x.label && String(i) !== d.company,
          ),
        "Choose a unique studio name",
      );
      if (d.company === "") s.companies.push({ ...x, gross: 0, brands: [] });
      else Object.assign(s.companies[d.company], x);
      break;
    }
    case "sbBrand": {
      const b = s.brands[d.id];
      check(b);
      check(!b.deleted, "That franchise was deleted.");
      b.recognition = num(d.recognition, 0, 100);
      b.fatigue = s.rules.fresh ? 0 : num(d.fatigue, 0, 100);
      b.loyalty = num(d.loyalty, 0, 100);
      break;
    }
    case "sbPlan": {
      const r = s.plans.find((x) => x.id === +d.id);
      check(r && !r.closed);
      r.title = name(d.title);
      r.group = name(d.group);
      r.arc = name(d.arc);
      r.due = future(s, d.wait);
      const linked = s.films.find((f) => f.id === r.film);
      if (linked?.stage === "Scheduled") moveDate(s, linked, r.due);
      else if (linked && r.public) linked.announced = r.due;
      break;
    }
    case "sbCharacter": {
      const c = s.characters.find((x) => x.id === +d.id);
      check(c);
      c.name = name(d.title);
      c.description = name(d.description);
      c.status = name(d.status);
      if (d.actor !== "") check(s.people[d.actor]?.role === "Actor");
      c.preferred = d.actor === "" ? null : +d.actor;
      break;
    }
    case "sbCanon": {
      const x = s.canon[d.id];
      check(x);
      x.status = name(d.status);
      x.text = name(d.text);
      if (s.canon.findLast((y) => y.id === x.id) === x)
        s.characters.find((c) => c.id === x.id).status = x.status;
      break;
    }
    case "sbFilm": {
      check(
        f &&
          !isSoldStudioFilm(f) &&
          !["Library", "Cancelled", "In theaters"].includes(f.stage) &&
          genres.includes(d.genre),
      );
      f.title = name(d.title);
      f.premise = name(d.premise, 1000);
      f.genre = d.genre;
      f.anticipation = num(d.anticipation, 0, 100);
      if (d.brand !== "keep") {
        check(!f.distributionOnly && (d.brand === "" || s.brands[d.brand]));
        if (d.brand !== "" && d.brand !== "keep") assertBrandTargetable(s, d.brand, { current: f.primaryBrand ?? f.brands?.[0] });
        const linked = s.plans.find((r) => r.film === f.id);
        if (linked) {
          check(
            !s.characters.some(
              (c) =>
                c.parts.some((x) => x.plan === linked.id) &&
                c.brand !== +d.brand &&
                linked.kind !== "Crossover",
            ),
            "Resolve character affiliations first",
          );
          linked.brand = d.brand === "" ? null : +d.brand;
        }
        f.brands = d.brand === "" ? [] : [+d.brand];
      }
      if (f.stage === "Scheduled") {
        moveDate(s, f, future(s, d.wait), true);
        news(s, f.title + " · release calendar updated");
      }
      break;
    }
    case "sbOutcome": {
      check(
        f && d.enable && !isSoldStudioFilm(f) && !["Cancelled", "Library"].includes(f.stage),
        "Enable overrides before settlement",
      );
      check(
        [
          "weekly",
          "opening",
          "total",
          "quality",
          "critics",
          "audienceScore",
          "selection",
        ].some((k) => d[k] != null && d[k] !== ""),
        "Choose a result to direct",
      );
      const o = (f.override ??= {});
      for (const k of [
        "quality",
        "critics",
        "audienceScore",
        "opening",
        "total",
        "weekly",
      ]) {
        if (d[k] == null || d[k] === "") continue;
        if (k === "weekly") {
          o.weekly = String(d[k])
            .split(",")
            .map((n) => num(n, 0, 100000000));
          check(
            o.weekly.length + f.weekly.length <= 32,
            "A run lasts at most 32 weeks",
          );
          o.start = f.weekly.length;
          continue;
        }
        check(
          k === "total" || f.release == null || f.release > s.week,
          "Opening has already occurred",
        );
        o[k] = num(
          d[k],
          0,
          ["quality", "critics", "audienceScore"].includes(k) ? 100 : 100000000,
        );
      }
      if (d.selection) {
        check(["Accept", "Reject"].includes(d.selection));
        check(!f.premiere && !f.release, "Festival selection has closed");
        o.selection = d.selection;
      }
      check(
        o.total == null ||
          o.total >= f.dom + f.int + (f.weekly.length ? 0 : o.opening || 0),
        "Final gross below existing receipts or opening",
      );
      check(
        f.strategy !== "Streaming" ||
          [o.opening, o.weekly, o.total].every((x) => x == null),
        "Streaming has no theatrical gross",
      );
      const pending =
        o.weekly?.slice(Math.max(0, f.weekly.length - o.start)) || [];
      if (!f.weekly.length && o.opening != null && pending.length)
        check(
          o.opening === pending[0],
          "The first weekly amount must match opening weekend",
        );
      const committed = f.dom + f.int + pending.reduce((a, b) => a + b, 0);
      check(
        o.total == null ||
          (o.total >= committed &&
            ((o.start || 0) + (o.weekly?.length || 0) < 32 ||
              o.total === committed)),
        "Final gross must cover weekly amounts",
      );
      if (o.quality != null) f.quality = o.quality;
      f.manual = true;
      news(s, f.title + " · Sandbox direction recorded");
      break;
    }
    case "sbBallot": {
      check(
        f &&
          d.enable &&
          f.entered &&
          Math.floor(f.release / 52) === Math.floor(s.week / 52),
        "Enter the film before directing a vote",
      );
      check(
        eligibleShow(f, +d.show) && eligible(s, f, d.category, +d.show),
        "This title or performer is ineligible for that category",
      );
      check(["Nominate", "Win", "Exclude"].includes(d.result));
      const key = d.show + "-" + d.category;
      if (d.result === "Win")
        for (const other of s.films)
          if (
            other.ballot?.[key] === "Win" &&
            Math.floor(other.release / 52) === Math.floor(f.release / 52)
          )
            delete other.ballot[key];
      (f.ballot ??= {})[key] = d.result;
      f.manual = true;
      break;
    }
    default:
      throw Error("Unknown control");
  }
}
