import { publish } from "./editor.js";
import { resolveBuyer } from "./acquisition-buyers.js";
import { assertBrandTargetable } from "./franchises.js";
import { retirement, story } from "./coverage.js";
import { moveDate } from "./windows.js";
import { check, name, clamp, num, news, roll, sum, genres, generatedGenres } from "./world.js";
import { conventions, festivals, festivalOpenInYear } from "./calendar.js";
import { saveSlateDraft, publishSlatePresentation } from "./slate-presentation.js";
import { participants } from "./season.js";
import { MAX_CAST, castPopularity, castEntries } from "./casting.js";
import {
  getUniverse,
  getPhase,
  planUniverse,
  characterUniverse,
  syncFilmBrands,
  primaryBrandOf,
  evaluateCastingReception,
} from "./universes.js";
export const activities = [
  "Roadmap",
  "Phases & sagas",
  "Casting reveal",
  "Director reveal",
  "Teaser",
  "Official trailer",
  "Cast panel",
  "Artwork",
  "Release dates",
  "Studio showcase",
  "Shared universe reveal",
  "Phase reveal",
  "Crossover reveal",
  "Surprise announcement",
  "Saga conclusion",
  "Universe reboot",
  "Roadmap revision",
];
export const groups = [
  "Phase",
  "Saga",
  "Trilogy",
  "Story arc",
  "Standalone",
  "Crossover",
];
export function warning(s, c) {
  return c.status !== "Active" &&
    c.parts.some((p) => !p.released && !p.cancelled)
    ? "Conflict with " + c.status + " status"
    : "";
}
export const planFilm = (s, r) => s.films.find((x) => x.id === r.film);
function trust(s, r, delta) {
  if (s.rules?.promises && delta < 0) return;
  s.trust = clamp(s.trust + delta);
  s.rep = clamp(s.rep + Math.sign(delta) * 2);
  const b = s.brands[r.brand];
  if (b) b.confidence = clamp((b.confidence ?? 50) + delta);
}
export function conventionSeason(s) {
  return conventions
    .map(([name, slot, entry]) => {
      const week = s.week + ((slot - (s.week % 52) + 52) % 52);
      return {
        name,
        week,
        entry,
        done: week === s.week && s.presentations.some((x) => x.week === week),
      };
    })
    .sort((a, b) => a.week - b.week);
}
export function conventionQuote(s, week, d) {
  const event = conventionSeason(s).find((x) => x.week === week);
  check(event && !event.done, "Choose an upcoming convention");
  const phaseId = d.phaseId !== "" && d.phaseId != null ? +d.phaseId : null;
  const universeId = d.universeId !== "" && d.universeId != null ? +d.universeId : null;
  const rows = s.plans.filter(
    (x) =>
      !x.closed &&
      (d["p" + x.id] ||
        (phaseId != null && x.phaseId === phaseId) ||
        (universeId != null && phaseId == null && planUniverse(s, x) === universeId)),
  );
  const acts = activities.filter((_, i) => d["a" + i]);
  const films = rows.map((x) => planFilm(s, x)).filter(Boolean);
  const issues = [];
  if (!rows.length) issues.push("Choose a roadmap project.");
  if (!acts.length) issues.push("Choose an activity.");
  if (
    acts.some((x) =>
      ["Casting reveal", "Director reveal", "Cast panel"].includes(x),
    ) &&
    !films.some((x) => x.cast)
  )
    issues.push("Sign a cast first.");
  if (acts.includes("Release dates") && !rows.some((x) => x.due > week))
    issues.push("Schedule a release after the convention.");
  if (
    acts.some((x) => ["Teaser", "Official trailer"].includes(x)) &&
    !films.some((x) => x.cut != null || x.quality != null)
  )
    issues.push("Finish photography first.");
  return {
    rows,
    films,
    acts,
    issues,
    cost: s.rules?.freeAds ? 0 : event.entry + acts.length * 25,
  };
}
export function studioAction(s, f, a, d, pay) {
  const r = s.plans.find((x) => x.id === +d.id),
    c = s.characters.find((x) => x.id === +d.id);
  switch (a) {
    case "plan": {
      const hasBrand = d.brand !== "" && d.brand != null;
      const b = hasBrand ? s.brands[+d.brand] : null;
      check(b || !hasBrand, "Select a valid brand");
      if (hasBrand) assertBrandTargetable(s, d.brand);
      const partBrands = [];
      if (Array.isArray(d.participatingBrands)) {
        for (const id of d.participatingBrands)
          if (id !== "" && id != null && s.brands[+id] && +id !== b?.id)
            partBrands.push(+id);
      }
      for (const [k, v] of Object.entries(d)) {
        if (k.startsWith("part_") && v) {
          const id = +k.slice(5);
          if (s.brands[id] && id !== b?.id) partBrands.push(id);
        }
      }
      for (const id of partBrands) assertBrandTargetable(s, id);
      const universe =
        d.universe !== "" && d.universe != null
          ? +d.universe
          : (b?.universe ?? null);
      let sagaId = d.sagaId !== "" && d.sagaId != null ? +d.sagaId : null;
      const phaseId = d.phaseId !== "" && d.phaseId != null ? +d.phaseId : null;
      if (universe != null && phaseId != null) {
        const u = getUniverse(s, universe);
        const found = getPhase(u, phaseId);
        if (found) sagaId = found.saga?.id ?? null;
      }
      s.plans.push({
        id: ++s.seq,
        brand: b?.id ?? null,
        participatingBrands: [...new Set(partBrands)],
        universe,
        sagaId,
        phaseId,
        title: name(d.title),
        format: d.format || "Feature",
        group: name(d.group || "Phase"),
        arc: String(d.arc ?? "").trim().slice(0, 120),
        kind: name(d.kind || "Original"),
        due: s.week + num(d.wait, 1, Number.MAX_SAFE_INTEGER - s.week),
        secret: d.secret === true || d.secret === "true" || d.secret === "on",
        status: "Concept",
      });
      break;
    }
    case "deletePlan":
      check(r);
      if (r.public && !r.closed) trust(s, r, -12);
      for (const character of s.characters)
        character.parts = character.parts.filter((p) => p.plan !== r.id);
      s.plans.splice(s.plans.indexOf(r), 1);
      break;
    case "editPlan": {
      check(r);
      if (d.title != null && d.title !== "") r.title = name(d.title);
      if (d.arc != null) r.arc = String(d.arc).trim().slice(0, 120);
      if (d.group != null) r.group = name(d.group);
      if (d.kind != null && d.kind !== "") r.kind = name(d.kind);
      if (d.brand !== undefined) {
        if (d.brand !== "" && d.brand != null) assertBrandTargetable(s, d.brand, { current: r.brand });
        r.brand = d.brand === "" || d.brand == null ? null : +d.brand;
      }
      if (d.universe !== undefined) {
        r.universe = d.universe === "" || d.universe == null ? null : +d.universe;
      }
      if (d.phaseId !== undefined) {
        r.phaseId = d.phaseId === "" || d.phaseId == null ? null : +d.phaseId;
        const u = getUniverse(s, planUniverse(s, r));
        const found = r.phaseId != null ? getPhase(u, r.phaseId) : null;
        r.sagaId = found ? (found.saga?.id ?? null) : (d.sagaId !== "" && d.sagaId != null ? +d.sagaId : null);
      } else if (d.sagaId !== undefined) {
        r.sagaId = d.sagaId === "" || d.sagaId == null ? null : +d.sagaId;
      }
      if (d.secret !== undefined) {
        r.secret = d.secret === true || d.secret === "true" || d.secret === "on";
      }
      const linked = planFilm(s, r);
      if (linked) {
        linked.universe = planUniverse(s, r);
        linked.sagaId = r.sagaId ?? null;
        linked.phaseId = r.phaseId ?? null;
      }
      break;
    }
    case "detachHistory":
      check(r?.historical);
      delete r.film;
      delete r.historical;
      r.closed = false;
      r.status = "Concept";
      for (const character of s.characters)
        for (const part of character.parts)
          if (part.plan === r.id) {
            delete part.actor;
            delete part.released;
          }
      break;
    case "attachHistory": {
      const film = s.films.find((x) => x.id === +d.film);
      check(
        r &&
          !r.closed &&
          !r.film &&
          film?.release &&
          film.release <= s.week &&
          !film.distributionOnly &&
          ["Library", "In theaters", "Streaming"].includes(film.stage) &&
          !s.plans.some((x) => x.film === film.id),
        "Choose an unlinked release",
      );
      check(
        !!film.series === (r.format === "Series"),
        "Match the project format",
      );
      Object.assign(r, {
        film: film.id,
        closed: true,
        status: "Released",
        historical: true,
      });
      for (const character of s.characters)
        for (const part of character.parts)
          if (part.plan === r.id && film.cast?.[part.slot] != null)
            Object.assign(part, {
              actor: film.cast[part.slot],
              released: film.release,
            });
      break;
    }
    case "downPlan":
    case "move": {
      const i = s.plans.indexOf(r);
      const next = i + (a === "move" ? -1 : 1);
      check(i >= 0 && next >= 0 && next < s.plans.length);
      s.plans.splice(i, 1);
      s.plans.splice(next, 0, r);
      break;
    }
    case "link": {
      const film = s.films.find((x) => x.id === +d.film);
      check(
        r &&
          !r.closed &&
          !r.film &&
          film &&
          !film.distributionOnly &&
          !film.release &&
          film.stage !== "Cancelled" &&
          !s.plans.some((x) => x.film === film.id),
        "Select an unlinked production",
      );
      const combined = new Set(film.brands);
      if (r.brand != null) combined.add(r.brand);
      for (const pb of r.participatingBrands || []) combined.add(pb);
      check(
        r.kind === "Crossover" ? combined.size >= 2 : combined.size <= 1,
        "Match the planned franchise or choose a multi-franchise crossover",
      );
      if (film.primaryBrand == null && r.brand != null) {
        film.primaryBrand = r.brand;
      }
      const extras = new Set(film.participatingBrands || []);
      for (const id of combined) {
        if (id !== film.primaryBrand) extras.add(id);
      }
      film.participatingBrands = [...extras];
      syncFilmBrands(film);
      const uId = planUniverse(s, r) ?? film.universe ?? null;
      if (uId != null) film.universe = uId;
      if (r.sagaId != null) film.sagaId = r.sagaId;
      if (r.phaseId != null) film.phaseId = r.phaseId;
      if (film.announced) {
        r.public = true;
        r.due = film.announced;
      } else if (!r.public && film.targetWeek) r.due = film.targetWeek;
      r.film = film.id;
      film.kind = r.kind;
      r.status = "Active";
      film.buzz = Math.max(film.buzz || 0, r.buzz || 0);
      syncRoles(s, film);
      break;
    }
    case "announce":
    case "shelve":
    case "revisePlan": {
      check(r && !r.closed);
      if (a === "announce") {
        check(!r.public);
        r.public = true;
        r.status = r.film ? "Active" : "Announced";
      }
      if (a === "shelve") {
        check(!r.film, "Cancel the linked production instead");
        r.closed = true;
        r.status = "Cancelled";
        for (const character of s.characters)
          for (const part of character.parts)
            if (part.plan === r.id) part.cancelled = true;
        if (r.public) trust(s, r, -12);
      }
      if (a === "revisePlan") {
        const due = s.week + num(d.wait, 1, Number.MAX_SAFE_INTEGER - s.week);
        if (r.public && due > r.due) {
          trust(s, r, -6);
          r.status = "Delayed";
        } else
          r.status = r.film ? "Active" : r.public ? "Announced" : "Planned";
        const linked = planFilm(s, r);
        if (linked?.stage === "Scheduled") {
          moveDate(s, linked, due);
          linked.announced = due;
        }
        r.due = due;
      }
      if (r.public && r.film) planFilm(s, r).announced = r.due;
      if (r.public) news(s, r.title + " · " + r.status + " · " + r.arc);
      break;
    }
    case "saveSlateDraft": {
      saveSlateDraft(s, +d.eventWeek, d.spec || d);
      break;
    }
    case "publishSlate": {
      publishSlatePresentation(s, d.spec || d, { eventWeek: d.eventWeek != null ? +d.eventWeek : s.week, pay });
      break;
    }
    case "saveConvention": {
      const week = +d.eventWeek;
      const { rows, acts } = conventionQuote(s, week, d);
      const drafts = (s.conventionDrafts ??= {});
      if (rows.length || acts.length)
        drafts[week] = { projects: rows.map((r) => r.id), acts };
      else delete drafts[week];
      break;
    }
    case "present": {
      const event = conventions.find((x) => x[1] === s.week % 52);
      check(
        event && (d.eventWeek == null || +d.eventWeek === s.week),
        "Present during the convention week",
      );
      const { rows, films, acts, issues, cost } = conventionQuote(s, s.week, d);
      check(!issues.length, issues.join(" "));
      if (s.conventionDrafts) delete s.conventionDrafts[s.week];
      pay(s, null, event[0], -cost);
      const crowd =
        s.rules?.noStudios || s.rules?.noReleases
          ? 0
          : s.competition.filter(
              (x) => x.release > s.week && x.release - s.week < 7,
            ).length;
      const strength =
        sum(rows, (x) => {
          const b = s.brands[x.brand];
          return b ? (b.recognition - b.fatigue) / 6 : 0;
        }) / rows.length;
      const attention =
        sum(
          films,
          (x) =>
            (x.cast ? castPopularity(s, x) / 12 : 0) + (x.awareness || 0) / 8,
        ) / rows.length;
      const reaction = clamp(
        roll(s, 77) +
          strength +
          attention +
          s.rep / 6 +
          Math.min(15, acts.length * 4) -
          crowd * 2 -
          (rows.length - films.length) * 4,
      );
      const media = clamp(reaction + roll(s, 31) - 15);
      const perFilmReactions = [];
      const isSurpriseAct = acts.includes("Surprise announcement");
      const phaseId = d.phaseId !== "" && d.phaseId != null ? +d.phaseId : null;
      const universeId = d.universeId !== "" && d.universeId != null ? +d.universeId : null;
      if (phaseId != null) {
        for (const u of s.universes || []) {
          const found = getPhase(u, phaseId);
          if (found) {
            found.phase.status = "Announced";
            found.phase.announcedWeek = s.week;
            break;
          }
        }
      }
      for (const x of rows) {
        const film = planFilm(s, x),
          b = s.brands[x.brand],
          u = getUniverse(s, planUniverse(s, x));
        const surprise = !!x.secret || (!x.public && isSurpriseAct);
        const filmBonus =
          (b ? (b.recognition - b.fatigue) / 8 : 0) +
          (u ? (u.recognition - u.fatigue) / 12 : 0) +
          (film?.cast ? castPopularity(s, film) / 18 : 0) +
          (x.kind === "Crossover" ? 8 : 0) +
          (surprise ? 12 : 0);
        const filmReaction = clamp(Math.round(reaction * 0.72 + 18 + filmBonus + (roll(s, 17) - 8)));
        const buzzGain = Math.round((filmReaction - 30) / 2);
        const sentiment =
          filmReaction >= 78 ? "Rave" : filmReaction >= 60 ? "Strong" : filmReaction >= 45 ? "Mixed" : "Cool";
        perFilmReactions.push({
          planId: x.id,
          filmId: film?.id ?? null,
          title: x.title,
          reaction: filmReaction,
          buzzGain,
          sentiment,
          surprise,
        });
        x.public = true;
        x.secret = false;
        x.status = x.film ? "Active" : "Announced";
        x.buzz = clamp((x.buzz || 0) + buzzGain);
        if (film) {
          film.announced = x.due;
          if (acts.some((a) => a === "Teaser" || a === "Official trailer"))
            film.trailer = filmReaction;
          if (acts.includes("Casting reveal") && film.cast)
            evaluateCastingReception(s, film);
          if (event[1] === 14) film.exhibitorInterest = media;
          film.buzz = x.buzz;
          film.anticipation = clamp((film.anticipation || 0) + buzzGain);
          film.awareness = clamp((film.awareness || 0) + media / 4);
        }
        if (b) b.recognition = clamp(b.recognition + media / 12);
        if (u) u.recognition = clamp(u.recognition + media / 24);
        trust(s, x, Math.round((filmReaction - 48) / 10));
      }
      s.presentations.push({
        week: s.week,
        label: event[0],
        titles: rows.map((x) => x.title),
        acts,
        reaction,
        media,
        cost: s.rules?.freeAds ? 0 : cost,
        universeId,
        phaseId,
        perFilmReactions,
      });
      if (event[1] === 14)
        s.exhibitors = clamp(s.exhibitors + (media - 25) / 2);
      news(
        s,
        event[0] +
          " · " +
          rows.map((x) => x.arc + " / " + x.kind + " · " + x.title).join(", ") +
          " · audience " +
          reaction +
          "/100",
      );
      break;
    }
    case "character": {
      check(s.brands[d.brand]);
      assertBrandTargetable(s, d.brand, { allowArchived: true });
      const prior = s.characters.find((x) => x.id === +d.prior);
      const variantOf = d.variantOf ? s.characters.find((x) => x.id === +d.variantOf) : null;
      const primaryActor = d.actor !== "" && d.actor != null && s.people[+d.actor] ? +d.actor : null;
      s.characters.push({
        id: ++s.seq,
        brand: +d.brand,
        name: name(d.title),
        description: name(d.description),
        prior: prior?.name || "",
        status: variantOf ? "Alternate" : "Active",
        variantOf: variantOf?.id ?? null,
        variantLabel: variantOf ? (String(d.variantLabel ?? "").trim() || "Variant") : "",
        primaryActor,
        recastHistory: [],
        parts: [],
        pop: variantOf ? Math.round((variantOf.pop || 0) * 0.4) : 0,
      });
      break;
    }
    case "part": {
      const row = s.plans.find((x) => x.id === +d.plan);
      const sameUniverse =
        planUniverse(s, row) != null &&
        planUniverse(s, row) === characterUniverse(s, c);
      check(
        c &&
          row &&
          !row.closed &&
          (row.brand === c.brand || row.kind === "Crossover" || sameUniverse) &&
          !c.parts.some((x) => x.plan === row.id),
        "Select a matching franchise, shared universe, or crossover",
      );
      c.parts.push({
        plan: row.id,
        role: name(d.role),
        slot: num(d.slot, 1, MAX_CAST),
      });
      const film = planFilm(s, row);
      if (film) syncRoles(s, film);
      break;
    }
    case "canon":
      check(c);
      c.status = name(d.status);
      s.canon.push({
        week: s.week,
        id: c.id,
        status: c.status,
        text: name(d.text),
      });
      break;
    case "press": {
      check(f && f.pressWeek !== s.week, "One statement per week");
      if (d.type === "Confirm cast") check(f.cast, "Sign the cast first");
      if (d.type === "Delay release") {
        check(f.stage === "Scheduled");
        moveDate(s, f, f.release + 4);
        f.announced = f.release;
        const plan = s.plans.find((x) => x.film === f.id);
        if (plan) plan.due = f.release;
        news(s, f.title + " release pushed back four weeks");

        if (!s.rules?.promises) s.trust = clamp(s.trust - 6);
      }
      if (d.type === "Address dispute")
        check(f.incident || f.event, "No incident to address");
      pay(s, f, "Public relations", -30);
      f.pressWeek = s.week;
      const change = roll(s, 13) - 5;
      s.trust = clamp(s.trust + change);
      s.exhibitors = clamp(s.exhibitors + Math.sign(change));
      s.rep = clamp(s.rep + Math.sign(change));
      f.confidence = clamp((f.confidence ?? 50) + change);
      news(s, f.title + " · " + name(d.type) + " — " + name(d.text));
      break;
    }
    default:
      return false;
  }
  return true;
}
export function syncRoles(s, f) {
  if (!f.cast) return;
  const r = s.plans.find((x) => x.film === f.id);
  // Ensure direct castMeta characterId links are reflected on linked roadmap plans without altering character brand.
  if (r && Array.isArray(f.castMeta)) {
    for (const e of castEntries(f)) {
      if (!e.characterId) continue;
      const c = s.characters.find((x) => x.id === e.characterId);
      if (!c) continue;
      let part = c.parts.find((x) => x.plan === r.id);
      if (!part) {
        part = {
          plan: r.id,
          role: f.kind === "Crossover" ? "Crossover" : e.role,
          slot: e.slot,
        };
        c.parts.push(part);
      }
      if (c.brand != null && c.brand !== primaryBrandOf(f)) {
        if (!Array.isArray(f.participatingBrands)) f.participatingBrands = [];
        if (!f.participatingBrands.includes(c.brand)) {
          f.participatingBrands.push(c.brand);
          syncFilmBrands(f);
        }
      }
      if (false) {
      } else {
        part.slot = e.slot;
      }
    }
  }
  if (!r) return;
  for (const c of s.characters) {
    const part = c.parts.find((x) => x.plan === r.id);
    if (!part) continue;
    const actor = f.cast[part.slot];
    if (actor == null) continue;
    const previous = c.parts.reduce(
      (latest, p) => (p.released > (latest?.released || 0) ? p : latest),
      null,
    );
    if (part.actor !== actor && previous && previous.actor !== actor) {
      f.confidence = clamp((f.confidence ?? 50) - c.pop / 4);
      trust(s, r, -Math.ceil(c.pop / 12));
      news(s, c.name + " recast with " + (actor === "PLAYER" ? (s.producer || "President") : s.people[actor]?.name || "a new actor"));
    }
    part.actor = actor;
  }
}
export function roadmapWeek(s, events = true) {
  for (const week of Object.keys(s.conventionDrafts || {}))
    if (+week < s.week) delete s.conventionDrafts[week];
  for (const r of s.plans) {
    if (r.closed) continue;
    const f = planFilm(s, r);
    if (f?.stage === "Cancelled" || f?.release === s.week) {
      r.closed = true;
      r.status = f.stage === "Cancelled" ? "Cancelled" : "Released";
      if (r.public)
        trust(s, r, r.status === "Cancelled" ? -12 : s.week <= r.due ? 5 : -2);
      for (const c of s.characters) {
        const p = c.parts.find((x) => x.plan === r.id);
        if (!p) continue;
        if (r.status === "Cancelled") p.cancelled = true;
        else {
          const b = s.brands[c.brand];
          b.consistency = clamp(
            (b.consistency ?? 100) - (warning(s, c) ? 15 : 0),
          );
          p.released = s.week;
          c.pop = clamp(c.pop * 0.55 + f.audienceScore * 0.55);
        }
      }
    } else if (
      events &&
      r.public &&
      s.week > r.due &&
      (s.week - r.due) % 13 === 1
    ) {
      trust(s, r, -5);
      r.status = "Delayed";
      news(s, r.title + " misses its announced window");
    }
  }
  if (events && conventions.some((x) => x[1] === s.week % 52)) {
    const rival =
      !s.rules?.noStudios && s.competition.find((x) => x.release > s.week);
    if (rival) {
      rival.power = Math.round(rival.power * 1.06);
      const convention = conventions.find((x) => x[1] === s.week % 52)[0],
        owner = resolveBuyer(s, rival.company)?.label || "A rival studio";
      publish(
        s,
        story(
          s,
          rival,
          "Industry Events",
          "convention",
          59,
          [
            owner + " spotlights “" + rival.title + "” at " + convention,
            convention + " brings “" + rival.title + "” to the stage",
            "A preview of “" + rival.title + "” from " + owner,
          ],
          [
            owner +
              " presented the upcoming " +
              rival.genre.toLowerCase() +
              " title at " +
              convention +
              ".",
          ],
          {
            source: "convention/" + rival.id + "/" + convention,
            subject: "s" + rival.company,
            pause: 14,
          },
        ),
      );
      news(
        s,
        (resolveBuyer(s, rival.company)?.label || "A rival studio") +
          " presents " +
          rival.title +
          " at the convention",
      );
    }
    return s.plans.some((r) => !r.closed);
  }
  return false;
}
export function terms(d) {
  return {
    backend: num(d.backend || 0, 0, 5),
    bonus: num(d.bonus || 0, 0, 1000),
    box: num(d.box || 0, 0, 1000),
    control: !!d.control,
    exclusive: !!d.exclusive,
    sequel: !!d.sequel,
  };
}
export function signTerms(s, f, p, d) {
  const t = terms(d);
  check(
    sum(f.contracts, (x) => x.backend || 0) + t.backend <= 30,
    "Total participation exceeds 30%",
  );
  const rec = f.contracts.at(-1);
  Object.assign(rec, t);
  if (t.exclusive) {
    const deal = rec.deal ? s.agreements?.find((a) => a.id === rec.deal) : null;
    p.exclusive = Math.max(p.exclusive || 0, deal ? deal.end : s.week + 52);
  }
  if (t.sequel && !rec.deal)
    p.option = { until: s.week + 104, price: p.fee, brands: f.brands.slice() };
  p.loyalty = clamp((p.loyalty || 0) + (p.credits.length ? 1 : 6));
}
export function settle(s, f, pay) {
  if (f.royalty) {
    const due = Math.round((f.revenue * f.royalty) / 100);
    pay(s, f, "Adaptation royalties", (f.ipPaid || 0) - due, true);
    f.ipPaid = due;
  }
  const base = Math.max(0, f.revenue - f.cost + (f.paid || 0));
  for (const t of f.contracts) {
    const p = s.people[t.id];
    if (!t.settled) {
      if (t.bonus && f.critics >= 75 && !s.rules?.noPenalties)
        t.performance = t.bonus;
      if (t.bonus && f.critics >= 75)
        pay(s, f, "Performance · " + p.name, -t.bonus, true);
      if (t.box && f.dom + f.int >= 5000)
        pay(s, f, "Box bonus · " + p.name, -t.box, true);
      t.settled = true;
    }
  }
  const pool = Math.max(0, Math.min(base, f.revenue - f.cost + (f.paid || 0)));
  for (const t of f.contracts)
    if (t.backend) {
      const due =
        Math.floor((pool * t.backend) / 100) - (t.paid || 0) - (t.waived || 0);
      if (s.rules?.noPenalties && due > 0) {
        t.waived = (t.waived || 0) + due;
        continue;
      }
      if (due > 0) {
        pay(s, f, "Backend · " + (s.people[t.id]?.name || (t.id === "PLAYER" ? s.producer || "President" : "Talent")), -due, true);
        t.paid = (t.paid || 0) + due;
        f.paid = (f.paid || 0) + due;
      }
    }
}
export function collaborate(s, f) {
  const ids = participants(f),
    delta = (f.original ? f.audienceScore >= 70 : f.revenue > f.cost)
      ? 7
      : s.rules?.friendly
        ? 0
        : -4;
  for (const i of ids) {
    const p = s.people[i];
    if (!p) continue;
    if (f.company == null)
      p.loyalty = clamp((p.loyalty || 0) + delta - (f.incident ? 2 : 0));
    else {
      p.rivals ??= {};
      p.rivals[f.company] = clamp((p.rivals[f.company] || 0) + delta);
    }
    for (const j of ids)
      if (i < j) {
        const k = i + "-" + j;
        s.ties[k] = clamp((s.ties[k] ?? 50) + delta);
      }
    if (delta > 0 && p.pop >= 60 && p.pop < 70 && p.credits.length <= 4)
      news(s, p.name + " breaks through in " + f.title);
    if (delta > 0 && (p.credits.length + 1) % 4 === 0 && f.genre !== p.genre)
      p.secondary = f.genre;
  }
}
export function rivalPlan(s, f, c) {
  if (!c.genre && ["Horror", "Action"].includes(c.focus)) f.genre = c.focus;
  if (!c.genre && c.focus === "Prestige") f.genre = "Drama";
  if (c.focus === "Blockbusters") f.power = Math.round(f.power * 1.2);
  f.campaign = c.focus === "Prestige" ? 650 : 100;
  f.spots = [
    {
      week: f.release - 1,
      kind: c.focus === "Blockbusters" ? "TV advertising" : "Teaser trailer",
    },
  ];
  const year = (s.year || 2026) + Math.floor(s.week / 52);
  const fest = festivals.find(
    (x) =>
      s.week % 52 < x[1] &&
      x[1] < (s.week % 52) + f.release - s.week &&
      f.budget <= x[4] &&
      festivalOpenInYear(x[0], year),
  );
  if (fest)
    f.entry = { label: fest[0], week: s.week - (s.week % 52) + fest[1] };
  f.fees = f.crew.map((id) =>
    Math.round(
      s.people[id].fee * (1 - (s.people[id].rivals?.[f.company] || 0) / 500),
    ),
  );
  f.cost += f.campaign + sum(f.fees, (n) => n);
  if (f.entry) f.cost += Math.round(fest[2] / 4);
}
export function retire(s) {
  for (const p of s.people.slice())
    if (
      !p.retired &&
      p.age >= (p.retireAt ?? 72) &&
      !p.options &&
      !p.rivalDeal?.left &&
      !s.agreements?.some((a) => a.person === p.id && a.status === "Active") &&
      !p.job &&
      p.until <= s.week &&
      !(p.exclusive > s.week) &&
      !(p.option?.until > s.week)
    ) {
      p.retired = true;
      retirement(s, p);
      const id = s.people.length;
      const skill = 35 + roll(s, 45),
        genre = generatedGenres[roll(s, generatedGenres.length)];
      s.people.push({
        ...p,
        id,
        name: "J. " + p.name.split(" ").at(-1) + " " + id,
        bio: "",
        experience: 0,
        retireAt: 72,
        age: 22,
        skill,
        pop: 5,
        rep: 0,
        fee: 50,
        credits: [],
        awards: [],
        gross: 0,
        retired: false,
        loyalty: 0,
        rivals: {},
        genre,
        secondary: genre === p.genre ? p.secondary : p.genre,
      });
      news(s, p.name + " retires");
    }
}
