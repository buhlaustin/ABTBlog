import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { migrate, showWeek } from "../work/studio-empire/calendar.js";
import {
  initCareer,
  recordFounderAward,
  founderFilmography,
  computeCareerStats,
  presidentTalents,
} from "../work/studio-empire/career.js";
import {
  categories,
  credit,
  eligible,
  eligibleShow,
  eligibleFilmProducers,
  actingCandidates,
  participants,
  voteOne,
  seasonWeek,
  awardPersonName,
} from "../work/studio-empire/season.js";

function freshStudio(seed = 77) {
  const s = create(
    {
      studio: "Oz Pictures",
      producer: "Austin Buhl",
      level: 1,
      year: 2026,
      cash: 80000,
    },
    seed,
  );
  s.cash = 500000;
  initCareer(s);
  return s;
}

function talent(s, role, n = 1, pred = () => true) {
  const list = s.people.filter((p) => p.role === role && !p.retired && pred(p));
  assert.ok(list.length >= n, "Need " + n + " " + role);
  return list.slice(0, n);
}

function releasedFounderFilm(s, opts = {}) {
  const actors = talent(s, "Actor", 3, (p) => p.category !== "Actress");
  const npcWriter = talent(s, "Writer", 1)[0];
  const npcDir = talent(s, "Director", 1)[0];
  const roles = opts.roles || ["Producer", "Writer", "Director"];
  const id = ++s.seq;
  const film = {
    id,
    title: opts.title || "The Wizard of Oz",
    genre: "Fantasy",
    kind: opts.kind || "Original",
    stage: "Library",
    strategy: "Wide",
    release: 10,
    actualRelease: 10,
    entered: true,
    campaign: 800,
    quality: opts.quality ?? 100,
    critics: opts.critics ?? 100,
    audienceScore: opts.audienceScore ?? 96,
    budget: 20000,
    cost: 20000,
    revenue: 90000,
    dom: 1800000,
    int: 1686000,
    writer: roles.includes("Writer") ? "PLAYER" : npcWriter.id,
    cast: [
      roles.includes("Director") ? "PLAYER" : npcDir.id,
      actors[0].id,
      actors[1].id,
    ],
    castMeta: [
      { role: "Lead", character: "Dorothy" },
      { role: "Supporting", character: "Scarecrow" },
    ],
    founderRoles: roles,
    directorIsPlayer: roles.includes("Director"),
    brands: [],
    contracts: [],
    ballot: opts.ballot,
  };
  if (roles.includes("Actor") || roles.includes("Cameo")) {
    film.founderCastEntry = {
      id: "PLAYER",
      isPlayer: true,
      name: s.producer,
      role: roles.includes("Actor") ? opts.actingRole || "Lead" : "Cameo",
      character: s.producer,
    };
    if (opts.castPlayer) {
      film.cast.push("PLAYER");
      film.castMeta.push({
        role: roles.includes("Cameo") ? "Cameo" : opts.actingRole || "Lead",
        character: s.producer,
      });
    }
  }
  s.films.push(film);
  return film;
}

function academyWeeks(year = 1) {
  const w = showWeek(year, 5);
  return { nomination: year * 52 + (w - 1), ceremony: year * 52 + w };
}

test("president Writer/Director/Producer is eligible across ceremonies on equal footing", () => {
  const s = freshStudio(101);
  s.mode = "Sandbox";
  s.career.talents = {
    writing: 81,
    directing: 84,
    acting: 70,
    producing: 77,
    showrunning: 70,
    popularity: 60,
    reputation: 60,
  };
  const film = releasedFounderFilm(s);
  assert.equal(credit(film, "Best Director"), "PLAYER");
  assert.equal(credit(film, "Best Original Screenplay"), "PLAYER");
  assert.ok(participants(film).includes("PLAYER"));
  assert.ok(participants(film).length >= 3);
  assert.equal(eligibleShow(film, 3), true, "Critics Choice must count PLAYER credits");

  const producers = eligibleFilmProducers(s, film);
  assert.ok(
    producers.some((p) => p.id === "founder" && p.name === s.producer),
    "President with Producer credit must be in the producer pool",
  );

  for (let i = 0; i < categories.length; i++) {
    for (const cat of categories[i]) {
      if (cat === "Best Director" || cat === "Worst Director") {
        assert.equal(eligible(s, film, cat, i), true, cat + " ceremony " + i);
      }
      if (cat === "Best Original Screenplay") {
        assert.equal(eligible(s, film, cat, i), true, cat + " ceremony " + i);
      }
      if (cat === "Best Adapted Screenplay") {
        assert.equal(eligible(s, film, cat, i), false, "Original film is not Adapted");
      }
      if (cat === "Best Picture" || cat === "Producer of the Year") {
        assert.equal(eligible(s, film, cat, i), true, cat + " ceremony " + i);
      }
    }
  }

  const adapted = releasedFounderFilm(s, {
    title: "Adapted Oz",
    kind: "Adaptation",
    roles: ["Producer", "Writer", "Director"],
  });
  assert.equal(eligible(s, adapted, "Best Adapted Screenplay", 5), true);
  assert.equal(eligible(s, adapted, "Best Original Screenplay", 5), false);

  const t = presidentTalents(s);
  const dir = talent(s, "Director", 1)[0];
  dir.skill = t.directing;
  dir.loyalty = 0;
  s.seed = 4242;
  const npcVote = voteOne(s, film, "Best Director", 5, dir.id);
  s.seed = 4242;
  const playerVote = voteOne(s, film, "Best Director", 5, "PLAYER");
  assert.ok(playerVote, "President director must receive a ballot score");
  assert.equal(
    playerVote.score,
    npcVote.score,
    "President directing skill must use the same vote formula as roster talent",
  );
  assert.equal(playerVote.person, "PLAYER");
  assert.ok(playerVote.score < 1000, "Eligibility must not inject a guaranteed nomination");

  s.career.talents.directing = 40;
  s.seed = 4242;
  const weak = voteOne(s, film, "Best Director", 5, "PLAYER");
  s.career.talents.directing = 90;
  s.seed = 4242;
  const strong = voteOne(s, film, "Best Director", 5, "PLAYER");
  assert.ok(strong.score > weak.score, "Higher directing talent must raise the same formula");
});

test("president Lead/Supporting acting is eligible; Cameo is not; another actor's win is not credited", () => {
  const s = freshStudio(202);
  const leadFilm = releasedFounderFilm(s, {
    title: "Lead Debut",
    roles: ["Producer", "Actor"],
    actingRole: "Lead",
    castPlayer: true,
  });
  assert.ok(actingCandidates(s, leadFilm, "Best Actor").some((e) => e.id === "PLAYER"));
  assert.equal(eligible(s, leadFilm, "Best Actor", 5), true);
  assert.equal(
    actingCandidates(s, leadFilm, "Best Actress").some((e) => e.id === "PLAYER"),
    false,
  );

  const supportFilm = releasedFounderFilm(s, {
    title: "Support Debut",
    roles: ["Producer", "Actor"],
    actingRole: "Supporting",
    castPlayer: true,
  });
  supportFilm.founderCastEntry.role = "Supporting";
  supportFilm.castMeta.at(-1).role = "Supporting";
  assert.ok(
    actingCandidates(s, supportFilm, "Best Supporting Actor").some((e) => e.id === "PLAYER"),
  );
  assert.equal(
    actingCandidates(s, supportFilm, "Best Actor").some((e) => e.id === "PLAYER"),
    false,
  );

  const cameoFilm = releasedFounderFilm(s, {
    title: "Cameo Only",
    roles: ["Producer", "Cameo"],
    castPlayer: true,
  });
  assert.equal(
    actingCandidates(s, cameoFilm, "Best Actor").some((e) => e.id === "PLAYER"),
    false,
    "Cameo must not qualify for Lead acting awards",
  );
  assert.equal(
    actingCandidates(s, cameoFilm, "Best Supporting Actor").some((e) => e.id === "PLAYER"),
    false,
  );

  const otherLead = cameoFilm.cast[1];
  const recorded = recordFounderAward(s, {
    film: cameoFilm,
    show: "Academy Awards",
    category: "Best Actor",
    won: true,
    week: 63,
    person: otherLead,
  });
  assert.equal(recorded, false, "Another actor winning Best Actor must not credit a Cameo");
  assert.equal(
    s.career.awards.filter((a) => a.filmId === cameoFilm.id && a.category === "Best Actor").length,
    0,
  );
});

test("nomination then win upgrades career awards without duplicating the nomination", () => {
  const s = freshStudio(303);
  const film = releasedFounderFilm(s, {
    ballot: {
      "5-Best Picture": "Win",
      "5-Best Director": "Win",
      "5-Best Original Screenplay": "Win",
      "5-Producer of the Year": "Win",
    },
  });
  s.competition = [];
  const weeks = academyWeeks(1);
  s.week = weeks.nomination;
  seasonWeek(s, () => {});
  const noms = s.career.awards.filter((a) => a.filmId === film.id);
  assert.ok(noms.length >= 3, "President creative credits must record nominations");
  assert.ok(noms.every((a) => a.won === false));
  const nomCount = noms.length;

  s.week = weeks.ceremony;
  seasonWeek(s, () => {});
  const after = s.career.awards.filter((a) => a.filmId === film.id);
  assert.equal(after.length, nomCount, "Win must upgrade the nomination instead of adding a second row");
  assert.ok(after.some((a) => a.category === "Best Picture" && a.won));
  assert.ok(after.some((a) => a.category === "Best Director" && a.won));
  assert.ok(after.some((a) => a.category === "Best Original Screenplay" && a.won));

  const folio = founderFilmography(s, "All").find((x) => x.id === film.id);
  assert.ok(folio, "Released founder film must appear in Personal Filmography");
  assert.ok(folio.wins >= 3, "Filmography wins must include upgraded ceremony wins");
  assert.equal(folio.nominations, after.length);

  const stats = computeCareerStats(s);
  assert.ok(stats.totalWins >= 3);
  assert.ok(s.career.milestones.some((m) => m.id === "first_award"));

  const academy = s.ceremonies.find((c) => c.index === 5);
  const director = academy.categories.find((c) => c.cat === "Best Director");
  assert.ok(director.nomineePeople.includes("PLAYER"));
  assert.equal(director.winnerPerson, "PLAYER");
  assert.equal(awardPersonName(s, "PLAYER"), "Austin Buhl");
});

test("existing-save reconciliation restores dropped ceremony wins", () => {
  const s = freshStudio(404);
  const film = releasedFounderFilm(s, { title: "The Wizard of Oz" });
  s.week = 80;
  s.ceremonies = [
    {
      index: 5,
      label: "Academy Awards",
      week: 63,
      visible: 8,
      categories: [
        {
          cat: "Best Picture",
          nominees: [film.id],
          nomineePeople: [null],
          winner: film.id,
          winnerPerson: null,
        },
        {
          cat: "Best Director",
          nominees: [film.id],
          nomineePeople: ["PLAYER"],
          winner: film.id,
          winnerPerson: "PLAYER",
        },
      ],
    },
  ];
  s.career.awards = [
    {
      week: 63,
      year: 2027,
      filmId: film.id,
      filmTitle: film.title,
      show: "Academy Awards",
      category: "Best Picture",
      role: "Producer",
      won: false,
    },
    {
      week: 63,
      year: 2027,
      filmId: film.id,
      filmTitle: film.title,
      show: "Academy Awards",
      category: "Best Director",
      role: "Director",
      won: false,
    },
    {
      week: 63,
      year: 2027,
      filmId: film.id,
      filmTitle: film.title,
      show: "Academy Awards",
      category: "Best Actor",
      role: "Cameo",
      won: false,
    },
    {
      week: 63,
      year: 2027,
      filmId: film.id,
      filmTitle: film.title,
      show: "Screen Actors Guild Awards",
      category: "Best Supporting Actor",
      role: "Cameo",
      won: false,
    },
    {
      week: 63,
      year: 2027,
      filmId: film.id,
      filmTitle: "Cyberpunk: War of Worlds",
      show: "Academy Awards",
      category: "Best Actress",
      role: "Cameo",
      won: false,
    },
    {
      week: 63,
      year: 2027,
      filmId: film.id,
      filmTitle: "Cyberpunk: War of Worlds",
      show: "Critics Choice Awards",
      category: "Best Supporting Actress",
      role: "Cameo",
      won: false,
    },
  ];

  migrate(s);
  const picture = s.career.awards.find((a) => a.category === "Best Picture");
  const director = s.career.awards.find((a) => a.category === "Best Director");
  assert.equal(picture.won, true, "Best Picture win must be restored on load");
  assert.equal(director.won, true, "Best Director win must be restored on load");
  assert.equal(
    s.career.awards.filter((a) => a.role === "Cameo").length,
    0,
    "Bogus Cameo acting nominations must be removed on load",
  );
  assert.equal(s.career.awards.length, 2, "Reconciliation must not duplicate awards");

  const folio = founderFilmography(s, "All").find((x) => x.id === film.id);
  assert.equal(folio.wins, 2);
  assert.equal(folio.nominations, 2);
});
