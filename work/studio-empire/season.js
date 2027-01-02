import { producerPresidentBlocker } from "./producer-presidents.js";
import { initProducers, findProducer } from "./production.js";
import { recordFounderAward, filmFounderRoles, presidentTalents, presidentActingCategory } from "./career.js";
import { acquisition, festivalStory, awardStory } from "./coverage.js";
import { FYC_FOCUSES } from "./universes.js";
import { news, num, check, roll, clamp, isDocumentary, documentaryProfile } from "./world.js";
import { festivals, shows, showWeek, festivalOpenInYear } from "./calendar.js";
import { castEntries } from "./casting.js";
import { recordActorGenreAffinities } from "./talent.js";
import { studioDisplayNameAt, simDate } from "./history.js";
import {
  acquireFestivalFilm,
  openFestivalMarket,
  rivalBuyFestivalFilm,
} from "./festival.js";
import {
  markIndieFestivalEntry,
  creditFestivalSubmissionToPlayer,
  isPlayerAttributedFestivalFilm,
  filmmakerName,
  recordIndieFestivalCareer,
  openIndieAuction,
  closeExpiredIndieAuctions,
  indieAuctionCommand,
} from "./indie-auction.js";
import { cultureAwardsScoreBonus } from "./corporate-life.js";
import { resolveBuyer } from "./acquisition-buyers.js";
export const all = (s) => [...s.films, ...s.competition];
export const studio = (s, f) =>
  resolveBuyer(s, f.company)?.label
    ? studioDisplayNameAt(s, resolveBuyer(s, f.company).label, f.release ?? s.week)
    : s.studio;
export const participants = (f) =>
  (f.crew || [f.writer, f.coWriter, ...(f.cast || []), f.coDirector]).filter((id) => typeof id === "number" || id === "PLAYER");
export function awardPersonName(s, id) {
  if (id === "PLAYER") return s?.producer || "President";
  return id != null ? s?.people?.[id]?.name || null : null;
}
function founderDirected(f) {
  return (
    f?.cast?.[0] === "PLAYER" ||
    f?.coDirector === "PLAYER" ||
    f?.directorIsPlayer ||
    filmFounderRoles(f).includes("Director")
  );
}
function founderWrote(f) {
  return (
    f?.writer === "PLAYER" ||
    f?.coWriter === "PLAYER" ||
    (f?.writer == null && filmFounderRoles(f).includes("Writer"))
  );
}
function screenplayPeople(f) {
  const ids = [];
  const add = (id) => {
    if (id == null || ids.includes(id)) return;
    ids.push(id);
  };
  if (f.writer === "PLAYER" || (f.writer == null && filmFounderRoles(f).includes("Writer"))) add("PLAYER");
  else if (f.writer != null) add(f.writer);
  else if (f.crew?.[0] != null) add(f.crew[0]);
  if (f.coWriter === "PLAYER") add("PLAYER");
  if (!ids.length && filmFounderRoles(f).includes("Writer")) add("PLAYER");
  return ids;
}
function awardPerson(s, person, cat) {
  if (person === "PLAYER") {
    const t = presidentTalents(s);
    let skill = t.producing;
    if (cat?.includes("Director")) skill = t.directing;
    else if (cat?.includes("Screenplay")) skill = t.writing;
    else if (/Actor|Actress/.test(cat || "")) skill = t.acting;
    return { skill, loyalty: 0, name: s.producer || "President", isPlayer: true };
  }
  return person != null ? s.people?.[person] : undefined;
}
export function seasonCommand(s, f, a, d, pay) {
  switch (a) {
    case "submit": {
      const fest = festivals[d.fest];
      check(
        fest &&
          festivalOpenInYear(fest[0], simDate(s).year) &&
          f?.stage === "Marketing" &&
          !f.series &&
          !f.premiere &&
          f.budget <= fest[4] &&
          !f.indieSale &&
          f.stage !== "Sold",
        "Submit an eligible unreleased cut",
      );
      const week = s.week + ((fest[1] - (s.week % 52) + 51) % 52) + 1;
      check(!f.entry, "Already awaiting selection");
      pay(s, f, "Festival submission", -Math.round(fest[2] / 4));
      creditFestivalSubmissionToPlayer(s, f);
      const indie = markIndieFestivalEntry(s, f);
      f.entry = { week, label: fest[0], indie };
      news(
        s,
        (s.producer || "The filmmaker") +
          " enters " +
          f.title +
          " in " +
          fest[0] +
          (indie ? " as an independent filmmaker" : ""),
      );
      break;
    }
    case "acquire": {
      const x = s.markets.find((m) => m.id === +d.id);
      check(x && !x.sold && s.week < x.end, "Market closed");
      const film = acquireFestivalFilm(s, x, d.rights || "Worldwide theatrical", pay);
      acquisition(s, film, x.label);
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
      if (f.indieAuction?.open) {
        f.indieAuction.open = false;
        f.indieAuction.status = "declined";
        f.indieAuction.closedWeek = s.week;
      }
      break;
    case "indieAuctionAccept":
    case "indieAuctionDecline":
      return indieAuctionCommand(s, f, a, d, pay);
    case "consider": {
      check(
        f?.release <= s.week &&
          Math.floor(f.release / 52) === Math.floor(s.week / 52) &&
          !f.entered &&
          !f.indieSale,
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
      news(
        s,
        label +
          " declines " +
          (f.company == null ? filmmakerName(s, f) + "’s " : "") +
          f.title,
      );
      (f.reviews ??= []).push(label + " · declined");
      continue;
    }
    const review = clamp(f.quality + roll(s, 35) - 17),
      award = f.override?.prize ? true : review + roll(s, 25) > 99;
    f.festival = Math.round(prestige * (award ? 0.16 : 0.06));
    f.premiere = label;
    f.festivalReview = review;
    if (award) f.honors = (f.honors || 0) + 1;
    const indie = Boolean(f.indieEntry || f.indieFilmmaker);
    const credited = player || isPlayerAttributedFestivalFilm(f);
    const line =
      label +
      " premiere · " +
      review +
      "/100" +
      (award ? " · Jury prize" : "") +
      (credited ? " · " + filmmakerName(s, f) : "");
    (f.reviews ??= []).push(line);
    festivalStory(s, f, label, award, review);
    news(s, f.title + " · " + line);
    if (player) {
      pay(s, f, "Festival attendance", -prestige, true);
      if (!f.original && !f.series)
        f.offer = Math.round((prestige * review) / 14);
      f.buzz = clamp((f.buzz || 0) + review / 5);
      recordIndieFestivalCareer(s, f, label, award, review);
      if (indie) {
        openIndieAuction(s, f, { review, award, prestige });
      }
    } else {
      f.cost += prestige;
      f.power += review * 10;
    }
  }
  const created = openFestivalMarket(s, [label, , prestige, genre, max]);
  const x = rivalBuyFestivalFilm(s, created, label);
  if (!x) return stop;
  const buyerIndex = Number.isInteger(x.soldCompany) ? x.soldCompany : s.companies.findIndex((c) => c.label === x.sold);
  const buyer = resolveBuyer(s, buyerIndex);
  if (!buyer) return stop;
  s.competition.push({
    id: -1 - s.competition.length,
    title: x.title,
    company: buyerIndex,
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
    if (e.id === "PLAYER" || e.founder) {
      return wantActress === (presidentActingCategory(s, f) === "Actress");
    }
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
      const pr = findProducer(s, f.producer);
      if (pr) add({ id: pr.id, name: pr.name, studio: s.studio, role: "Producer" });
    }
    const founderRoles = filmFounderRoles(f);
    if (founderRoles.includes("Producer") || founderRoles.includes("Executive Producer")) {
      add({
        id: "founder",
        name: s.producer,
        studio: s.studio,
        role: founderRoles.includes("Producer") ? "Producer" : "Executive Producer",
      });
    }
  } else {
    const compLabel = s.companies?.[f.company]?.label || "Studio";
    const blocked = producerPresidentBlocker(s, f);
    const aff = initProducers(s).find(
      (x) => x.studioAffiliation === compLabel && !blocked?.producer(x),
    );
    if (aff) add({ id: aff.id, name: aff.name, studio: compLabel, role: "Producer" });
    else add({ id: null, name: compLabel + " Producing Team", studio: compLabel, role: "Producer" });
  }
  if (f.coProduction?.eligibleProducers?.length) {
    const blocked = f.company != null ? producerPresidentBlocker(s, f) : null;
    for (const ep of f.coProduction.eligibleProducers) {
      if (blocked?.producer(ep)) continue;
      add({ ...ep, role: ep.role || "Co-Producer" });
    }
  }
  return producers;
}
export function credit(f, cat) {
  if (cat.includes("Director")) {
    const dir = f.cast?.[0] ?? f.crew?.[1];
    if (dir === "PLAYER" || (dir == null && founderDirected(f))) return "PLAYER";
    return dir ?? null;
  }
  if (cat.includes("Screenplay")) {
    return screenplayPeople(f)[0] ?? null;
  }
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
  if (cat.includes("Director")) {
    const id = credit(f, cat);
    if (id === "PLAYER") return founderDirected(f);
    return s.people[id]?.role === "Director";
  }
  if (cat.includes("Screenplay")) {
    const originalOk = cat.includes("Original") === (!f.kind || f.kind === "Original");
    if (!originalOk) return false;
    return screenplayPeople(f).some((id) => id === "PLAYER" ? founderWrote(f) : s.people[id]?.role === "Writer");
  }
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
export function voteOne(s, f, cat, i, person) {
  const p = awardPerson(s, person, cat);
  const prestige = resolveBuyer(s, f.company)?.prestige ?? s.prestige ?? s.rep;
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
    (f.genre === "Romance" && i !== 2 ? 2 : 0) +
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
    cultureAwardsScoreBonus(s, f) +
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
  if (cat.includes("Screenplay")) {
    return screenplayPeople(f)
      .map((id) => voteOne(s, f, cat, i, id))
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
  const p = n.person === "PLAYER" ? null : s.people[n.person],
    bad = c.index === 4,
    delta = (bad ? -1 : 1) * (win ? 3 : 1);
  const studio = resolveBuyer(s, f.company) || s;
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
  const coDirectorId =
    cat.includes("Director") && f?.coDirector != null && f.coDirector !== n.person
      ? f.coDirector
      : null;
  const coDirectorPerson =
    coDirectorId != null && coDirectorId !== "PLAYER" ? s.people[coDirectorId] : null;
  if (coDirectorPerson) {
    (coDirectorPerson.awards ??= []).push(item);
    coDirectorPerson.rep = clamp(coDirectorPerson.rep + delta);
    if (win && !bad) coDirectorPerson.pop = clamp(coDirectorPerson.pop + 2);
    coDirectorPerson.fee = Math.max(20, Math.round(coDirectorPerson.fee * (1 + delta * 0.02)));
  }
  if (studio === s) {
    if (!bad) {
      recordFounderAward(s, {
        film: f,
        show: c.label,
        category: cat,
        won: win,
        week: c.week,
        person: n.person,
      });
      if (coDirectorId === "PLAYER") {
        recordFounderAward(s, {
          film: f,
          show: c.label,
          category: cat,
          won: win,
          week: c.week,
          person: "PLAYER",
        });
      }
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
      return pid === "PLAYER" || s.people[pid]?.loyalty > 0;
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
  closeExpiredIndieAuctions(s);
  let stop = false;
  const year = simDate(s).year;
  for (const fest of festivals)
    if (s.week % 52 === fest[1] && festivalOpenInYear(fest[0], year))
      stop = festival(s, fest, pay) || stop;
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
