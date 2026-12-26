import { initProducers } from "./production.js";
import { recordFounderAward } from "./career.js";
import { acquisition, festivalStory, awardStory } from "./coverage.js";
import { FYC_FOCUSES } from "./universes.js";
import { news, num, check, roll, clamp, genres, generatedGenres, title, isDocumentary, documentaryProfile } from "./world.js";
import { festivals, shows, showWeek } from "./calendar.js";
import { castEntries } from "./casting.js";
import { recordActorGenreAffinities } from "./talent.js";
import { studioDisplayNameAt } from "./history.js";
import { recordFestivalAcquisitionRights } from "./distribution.js";
export const all = (s) => [...s.films, ...s.competition];
export const studio = (s, f) =>
  s.companies[f.company]?.label
    ? studioDisplayNameAt(s, s.companies[f.company].label, f.release ?? s.week)
    : s.studio;
export const participants = (f) => (f.crew || [f.writer, ...(f.cast || [])]).filter((id) => typeof id === "number");
export function seasonCommand(s, f, a, d, pay) {
  switch (a) {
    case "submit": {
      const fest = festivals[d.fest];
      check(
        fest &&
          f?.stage === "Marketing" &&
          !f.series &&
          !f.premiere &&
          f.budget <= fest[4],
        "Submit an eligible unreleased cut",
      );
      const week = s.week + ((fest[1] - (s.week % 52) + 51) % 52) + 1;
      check(!f.entry, "Already awaiting selection");
      pay(s, f, "Festival submission", -Math.round(fest[2] / 4));
      f.entry = { week, label: fest[0] };
      break;
    }
    case "acquire": {
      const x = s.markets.find((m) => m.id === +d.id);
      check(x && !x.sold && s.week < x.end, "Market closed");
      const distributionOnly = d.rights === "Distribution";
      const film = {
        ...x,
        id: ++s.seq,
        distributionOnly,
        stage: "Marketing",
        history: [x.label + " acquisition"],
        contracts: [],
        brands: [],
        weekly: [],
        dom: 0,
        int: 0,
        cost: 0,
        revenue: 0,
        script: x.quality,
        chemistry: 0,
        rating: "PG",
        audience: "Adults",
        kind: "Original",
        premise: "Festival premiere",
        premiere: x.label,
      };
      pay(
        s,
        film,
        distributionOnly ? "Distribution rights" : "Ownership",
        -Math.round(x.price * (distributionOnly ? 1 : 2)),
      );
      s.films.push(film);
      x.sold = s.studio;
      acquisition(s, film, x.label);
      recordFestivalAcquisitionRights(s, film);
      news(s, s.studio + " acquires " + x.title);
      break;
    }
    case "partner":
      check(
        f?.offer &&
          !f.original &&
          !f.series &&
          f.stage === "Marketing" &&
          !f.partner,
      );
      pay(s, f, "Festival advance", f.offer);
      f.partner = true;
      break;
    case "consider": {
      check(
        f?.release <= s.week &&
          Math.floor(f.release / 52) === Math.floor(s.week / 52) &&
          !f.entered,
        "Enter a current-year release",
      );
      const cost = num(d.cost);
      const focus = FYC_FOCUSES.includes(d.fycFocus) ? d.fycFocus : "General";
      pay(s, f, "For your consideration (" + focus + ")", -cost);
      f.entered = true;
      f.campaign = (f.campaign || 0) + cost;
      f.fycSpend = (f.fycSpend || 0) + cost;
      f.fycFocus = focus;
      break;
    }
    case "attend":
    case "reveal":
    case "results": {
      const c = s.ceremonies[d.id];
      check(c && s.week >= c.week);
      c.attended = true;
      if (a !== "attend")
        c.visible =
          a === "results"
            ? c.categories.length
            : Math.min(c.visible + 1, c.categories.length);
      break;
    }
    default:
      return false;
  }
  return true;
}
function fycMatches(focus, cat) {
  if (!focus || focus === "General") return false;
  if (focus === "Best Picture") return cat === "Best Picture";
  if (focus === "Acting") return /Actor|Actress/i.test(cat);
  if (focus === "Directing & Writing") return /Director|Screenplay/i.test(cat);
  if (focus === "Craft & Technical") return /Cinematography|Score|Effects|Editing|Design/i.test(cat);
  if (focus === "Audience Choice") return cat === "Audience Choice";
  return false;
}
function playerGuaranteed(s, f) {
  return f.company == null && s.rules?.festivals;
}
function festival(s, [label, , prestige, genre, max], pay) {
  let stop = false;
  const entries = all(s).filter(
    (f) =>
      !(s.rules?.noStudios && f.company != null) &&
      f.entry?.week === s.week &&
      f.entry.label === label,
  );
  for (const f of entries) {
    delete f.entry;
    const accepted = f.override?.selection
      ? f.override.selection === "Accept"
      : playerGuaranteed(s, f) ||
        f.quality + roll(s, 60) + (f.genre === genre ? 18 : 0) +
          (isDocumentary(f) ? documentaryProfile.festivalBonus : 0) >
          64 + prestige * 0.35;
    const player = f.company == null;
    stop ||= player;
    if (!accepted) {
      news(s, label + " declines " + f.title);
      (f.reviews ??= []).push(label + " · declined");
      continue;
    }
    const review = clamp(f.quality + roll(s, 35) - 17),
      award = review + roll(s, 25) > 99;
    f.festival = Math.round(prestige * (award ? 0.16 : 0.06));
    f.premiere = label;
    if (award) f.honors = (f.honors || 0) + 1;
    const line =
      label + " premiere · " + review + "/100" + (award ? " · Jury prize" : "");
    (f.reviews ??= []).push(line);
    festivalStory(s, f, label, award, review);
    news(s, f.title + " · " + line);
    if (player) {
      pay(s, f, "Festival attendance", -prestige, true);
      if (!f.original && !f.series)
        f.offer = Math.round((prestige * review) / 14);
      f.buzz = clamp((f.buzz || 0) + review / 5);
    } else {
      f.cost += prestige;
      f.power += review * 10;
    }
  }
  for (let i = 0; i < 3; i++) {
    const talent = (role) =>
      s.people.filter(
        (p) =>
          p.role === role &&
          !p.options &&
          !p.retired &&
          !(p.exclusive > s.week) &&
          !p.job &&
          p.until <= s.week,
      );
    const actors = talent("Actor"),
      directors = talent("Director"),
      writers = talent("Writer");
    if (actors.length < 2 || !writers.length || !directors.length) continue;
    const lead = actors.splice(roll(s, actors.length), 1)[0];
    const quality = 42 + roll(s, 56),
      review = clamp(quality + roll(s, 35) - 17);
    const x = {
      id: ++s.seq,
      label,
      end: s.week + 4,
      title: title(s),
      genre: i === 0 ? genre : generatedGenres[roll(s, generatedGenres.length)],
      seller:
        i === 1 && !s.rules?.noStudios
          ? (s.companies[1]?.label ?? "Independent")
          : "Independent",
      budget: 250 + roll(s, Math.min(max, 4800) - 249),
      quality,
      review,
      festival: Math.round(prestige / 12),
      honors: review > 90 ? 1 : 0,
      cast: [
        directors[roll(s, directors.length)].id,
        lead.id,
        actors[roll(s, actors.length)].id,
      ],
      writer: writers[roll(s, writers.length)].id,
      price: Math.round((review + roll(s, 35)) * 16),
      potential: clamp(quality + roll(s, 41) - 20),
    };
    s.markets.push(x);
  }
  const x = s.markets.at(-3);
  if (!x || x.end !== s.week + 4) return stop;
  const buyer = s.companies[0];
  if (!buyer || s.rules?.noStudios || s.rules?.noReleases) return stop;
  x.sold = buyer.label;
  s.competition.push({
    id: -1 - s.competition.length,
    title: x.title,
    company: 0,
    crew: [x.writer, ...x.cast],
    release: s.week + 5,
    weekly: [],
    dom: 0,
    int: 0,
    cost: x.price,
    budget: x.budget,
    revenue: 0,
    power: x.potential * 65,
    genre: x.genre,
    quality: x.quality,
    critics: x.review,
    audienceScore: x.potential,
    festival: x.festival,
    honors: x.honors,
  });
  acquisition(s, s.competition.at(-1), label);
  news(s, label + " · " + buyer.label + " buys " + x.title);
  return stop;
}
export const categories = [
  [
    "Best Picture",
    "Producer of the Year",
    "Best Director",
    "Best Actor",
    "Best Actress",
    "Best Original Score",
  ],
  [
    "Best Picture",
    "Producer of the Year",
    "Best Director",
    "Best Cinematography",
    "Best Film Editing",
    "Best Visual Effects",
  ],
  ["Audience Choice", "Best Actor", "Best Actress"],
  [
    "Best Actor",
    "Best Actress",
    "Best Supporting Actor",
    "Best Supporting Actress",
  ],
  ["Worst Picture", "Worst Director", "Worst Actor", "Worst Actress"],
  [
    "Best Picture",
    "Producer of the Year",
    "Best Director",
    "Best Actor",
    "Best Actress",
    "Best Supporting Actor",
    "Best Supporting Actress",
    "Best Original Screenplay",
    "Best Adapted Screenplay",
    "Best Cinematography",
    "Best Film Editing",
    "Best Visual Effects",
    "Best Original Score",
  ],
];
export function actingCandidates(s, f, cat) {
  if (!/Actor|Actress/.test(cat)) return [];
  const wantRole = cat.includes("Supporting") ? "Supporting" : "Lead";
  const wantActress = cat.includes("Actress");
  return castEntries(f).filter((e) => {
    if (e.role !== wantRole) return false;
    const p = s.people?.[e.id];
    return p?.role === "Actor" && wantActress === (p.category === "Actress");
  });
}
export function eligibleFilmProducers(s, f) {
  const producers = [];
  const seen = new Set();
  const add = (entry) => {
    if (!entry?.name) return;
    const k = entry.name.toLowerCase();
    if (seen.has(k)) return;
    seen.add(k);
    producers.push(entry);
  };
  if (f.company == null) {
    if (f.producer != null) {
      const pr = initProducers(s).find((x) => x.id === f.producer);
      if (pr) add({ id: pr.id, name: pr.name, studio: s.studio, role: "Producer" });
    }
    add({ id: "founder", name: s.producer, studio: s.studio, role: "Producer" });
  } else {
    const compLabel = s.companies?.[f.company]?.label || "Studio";
    const aff = initProducers(s).find((x) => x.studioAffiliation === compLabel);
    if (aff) add({ id: aff.id, name: aff.name, studio: compLabel, role: "Producer" });
    else add({ id: null, name: compLabel + " Producing Team", studio: compLabel, role: "Producer" });
  }
  if (f.coProduction?.eligibleProducers?.length) {
    for (const ep of f.coProduction.eligibleProducers) add({ ...ep, role: ep.role || "Co-Producer" });
  }
  return producers;
}
export function credit(f, cat) {
  const ids = participants(f);
  if (cat.includes("Director")) return ids[1];
  if (cat.includes("Screenplay")) return ids[0];
  if (/Actor|Actress/.test(cat)) {
    const wantRole = cat.includes("Supporting") ? "Supporting" : "Lead";
    const match = castEntries(f).find((e) => e.role === wantRole);
    return match ? match.id : null;
  }
  return null;
}
export function eligible(s, f, cat, i) {
  if (!categories[i]?.includes(cat)) return false;
  if (/Actor|Actress/.test(cat)) return actingCandidates(s, f, cat).length > 0;
  const p = s.people[credit(f, cat)];
  if (cat.includes("Director")) return p?.role === "Director";
  if (cat.includes("Screenplay"))
    return (
      p?.role === "Writer" &&
      cat.includes("Original") === (!f.kind || f.kind === "Original")
    );
  return true;
}
export function eligibleShow(f, i) {
  return [
    true,
    f.critics >= 45,
    f.audienceScore >= 40,
    participants(f).length >= 3,
    f.critics < 55,
    f.strategy !== "Streaming",
  ][i];
}
function voteOne(s, f, cat, i, person) {
  const p = s.people[person];
  const prestige = s.companies[f.company]?.prestige ?? s.prestige ?? s.rep;
  const art = (f.quality + f.critics) / 2,
    performance = p ? p.skill * 0.55 + art * 0.45 : art;
  const craft = cat.includes("Effects")
    ? f.effects
    : cat.includes("Score")
      ? f.sound
      : cat.includes("Editing")
        ? f.editing
        : 0;
  const base = [
    art * 0.6 + f.audienceScore * 0.4,
    f.critics,
    f.audienceScore,
    performance,
    100 - art,
    art,
  ][i];
  const fit =
    (f.genre === "Drama" && i !== 2 ? 4 : 0) +
    (isDocumentary(f) && i !== 2 ? documentaryProfile.prestigeBonus : 0);
  const totalGross = Math.max(0, (f.dom || 0) + (f.int || 0));
  const audienceBoxBonus =
    cat === "Audience Choice"
      ? Math.min(36, Math.log10(Math.max(1, totalGross / 1000)) * 9.5)
      : 0;
  const score =
    base * 0.72 +
    performance * (i === 4 ? -0.15 : 0.15) +
    audienceBoxBonus +
    (i === 4
      ? 0
      : Math.min(
          14,
          (Math.sqrt(f.campaign || 0) / 3) *
            (fycMatches(f.fycFocus, cat) ? 1.35 : 1),
        ) +
        (f.festival || 0) +
        prestige * 0.06 +
        fit +
        Math.min(7, (craft || 0) / 40) +
        (p?.loyalty || 0) * 0.035) +
    roll(s, cat === "Audience Choice" ? 9 : 27);
  const override = f.ballot?.[i + "-" + cat];
  if (override === "Exclude") return;
  return {
    film: f.id,
    person,
    score:
      score + (override === "Win" ? 2000 : override === "Nominate" ? 1000 : 0),
    baseScore: score,
    override,
  };
}
function vote(s, f, cat, i) {
  if (!eligible(s, f, cat, i)) return [];
  if (/Actor|Actress/.test(cat)) {
    return actingCandidates(s, f, cat)
      .map((e) => voteOne(s, f, cat, i, e.id))
      .filter(Boolean);
  }
  const res = voteOne(s, f, cat, i, credit(f, cat));
  return res ? [res] : [];
}
function honor(s, c, cat, n, win) {
  const f =
    n.film < 0
      ? s.competition[-1 - n.film]
      : s.films.find((x) => x.id === n.film);
  const p = s.people[n.person],
    bad = c.index === 4,
    delta = (bad ? -1 : 1) * (win ? 3 : 1);
  const studio = s.companies[f.company] || s;
  const isProducerCat = cat === "Best Picture" || cat === "Producer of the Year";
  const creditedProducers = isProducerCat ? eligibleFilmProducers(s, f) : null;
  const item = {
    week: c.week,
    show: c.label,
    category: cat,
    film: f.id,
    title: f.title,
    win,
    manual: !!f.ballot?.[c.index + "-" + cat],
    ...(creditedProducers?.length ? { producers: creditedProducers } : {}),
    ...(isProducerCat && f.coProduction ? { coProduction: true } : {}),
  };
  if (isProducerCat && creditedProducers?.length) {
    const pool = initProducers(s);
    for (const ep of creditedProducers) {
      const pr = pool.find((x) => x.id === ep.id || x.name === ep.name);
      if (pr) {
        (pr.awards ??= []).push({ ...item });
        if (!bad) pr.rep = clamp((pr.rep || 75) + delta);
      }
    }
  }
  if (!bad) {
    const key = win ? "honors" : "nods";
    f[key] = (f[key] || 0) + 1;
  }
  for (const target of [f, studio, p].filter(Boolean)) (target.awards ??= []).push(item);
  if (win && !bad && f) recordActorGenreAffinities(s, f, { award: true });
  if (p) {
    p.rep = clamp(p.rep + delta);
    if (win && !bad) p.pop = clamp(p.pop + 2);
    p.fee = Math.max(20, Math.round(p.fee * (1 + delta * 0.02)));
  }
  if (studio === s) {
    if (!bad) {
      recordFounderAward(s, {
        film: f,
        show: c.label,
        category: cat,
        won: win,
        week: c.week,
      });
    }
    s.rep = clamp(s.rep + delta);
    if (s.prestige != null) s.prestige = clamp(s.prestige + delta);
    if (cat.includes("Picture") && f.coProduction?.partnerCompany != null) {
      const partner = s.companies?.[f.coProduction.partnerCompany];
      if (partner) {
        (partner.awards ??= []).push({ ...item, coProduction: true });
        partner.prestige = clamp((partner.prestige || 30) + delta);
      }
    }
  } else studio.prestige = clamp(studio.prestige + delta);
}
function nominate(s, i, label) {
  const year = Math.floor(s.week / 52) - 1;
  const pool = all(s).filter(
    (f) =>
      f.release != null &&
      f.stage !== "Cancelled" &&
      f.stage !== "Shelved" &&
      Math.floor(f.release / 52) === year &&
      (i === 2 || f.entered || f.company != null) &&
      eligibleShow(f, i),
  );
  const c = { index: i, label, week: s.week + 1, visible: 0, categories: [] };
  for (const cat of categories[i]) {
    const nominees = pool
      .flatMap((f) => vote(s, f, cat, i))
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
    if (!nominees.length) continue;
    for (const n of nominees) honor(s, c, cat, n, false);
    const winEntry = nominees
      .map((n) => ({
        ...n,
        v: n.baseScore + roll(s, 30) + (n.override === "Win" ? 2000 : 0),
      }))
      .sort((a, b) => b.v - a.v)[0];
    c.categories.push({
      cat,
      nominees: nominees.map((n) => n.film),
      nomineePeople: nominees.map((n) => n.person),
      winner: winEntry.film,
      winnerPerson: winEntry.person,
    });
  }
  c.involved = c.categories.some((x) =>
    x.nominees.some((id, idx) => {
      if (id > 0) return true;
      const pid =
        x.nomineePeople?.[idx] ?? credit(s.competition[-id - 1], x.cat);
      return s.people[pid]?.loyalty > 0;
    }),
  );
  s.ceremonies.push(c);
  awardStory(s, c, false, credit);
  const ballot = c.categories.flatMap((x) =>
    x.nominees
      .filter((id) => id > 0)
      .map((id) => s.films.find((f) => f.id === id).title + " · " + x.cat),
  );
  if (ballot.length) news(s, label + " shortlist · " + ballot.join(", "));
  news(
    s,
    label +
      " nominations · " +
      c.categories.length +
      " categories" +
      (c.involved ? " · your studio or collaborators nominated" : ""),
  );
}
export function seasonWeek(s, pay) {
  s.markets = s.markets.filter((m) => m.end > s.week);
  let stop = false;
  for (const fest of festivals)
    if (s.week % 52 === fest[1]) stop = festival(s, fest, pay) || stop;
  if (s.week >= 52)
    for (const [i, [label]] of shows.entries()) {
      const w = showWeek(Math.floor(s.week / 52), i);
      if (s.week % 52 === w - 1) nominate(s, i, label);
      if (s.week % 52 === w) {
        const c = s.ceremonies.find((x) => x.week === s.week && x.index === i);
        if (!c) continue;
        for (const x of c.categories) {
          const f = all(s).find((f) => f.id === x.winner);
          honor(
            s,
            c,
            x.cat,
            { film: f.id, person: x.winnerPerson ?? credit(f, x.cat) },
            true,
          );
        }
        awardStory(s, c, true, credit);
        if (c.involved) stop = true;
        const top = c.categories[0];
        if (top)
          news(
            s,
            label +
              " · " +
              top.cat +
              " goes to " +
              all(s).find((f) => f.id === top.winner).title,
          );
        for (const result of c.categories.filter((x) => x.winner > 0))
          news(
            s,
            label +
              " · " +
              s.films.find((f) => f.id === result.winner).title +
              " wins " +
              result.cat,
          );
      }
    }
  return stop;
}
