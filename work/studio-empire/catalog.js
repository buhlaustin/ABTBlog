const normalizeName = (value) =>
  value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
import { date, sum } from "./world.js";
import { money } from "./currency.js";
import { filmAudience } from "./audience.js";

const released = (f) => f.actualRelease ?? f.release ?? -1;
const gross = (f) => (f.dom || 0) + (f.int || 0);
const net = (f) => f.revenue - f.cost;
const year = (s, f) => String(s.year + Math.floor(released(f) / 52));
const format = (f) =>
  f.stage === "Cancelled"
    ? "Cancelled"
    : f.series
      ? "Series"
      : f.original
        ? "Streaming original"
        : f.strategy === "Streaming"
          ? "Streaming sale"
          : "Theatrical";
const sorts = {
  "Newest first": (a, b) => released(b) - released(a),
  "Oldest first": (a, b) => released(a) - released(b),
  "Title A–Z": (a, b) => a.title.localeCompare(b.title),
  "Worldwide gross": (a, b) => gross(b) - gross(a),
  "Direct net": (a, b) => net(b) - net(a),
  Audience: (a, b) => (b.audienceScore ?? -1) - (a.audienceScore ?? -1),
  Critics: (a, b) => (b.critics ?? -1) - (a.critics ?? -1),
  Awards: (a, b) => (b.honors || 0) - (a.honors || 0),
  Signups: (a, b) => (b.signups || 0) - (a.signups || 0),
};
const views = [
  "Released",
  "Theatrical",
  "Streaming original",
  "Streaming sale",
  "Series",
  "Award winners",
  "Open offers",
  "Cancelled",
];
const brands = (s, f) =>
  f.brands.map((id) => s.brands[id]?.title).filter(Boolean);
export function catalogPage(
  s,
  {
    libQuery = "",
    libView = "Released",
    libYear = "All years",
    libGenre = "All genres",
    libSort = "Newest first",
    offset = 0,
  } = {},
) {
  const q = normalizeName(libQuery);
  const rows = s.films
    .filter((f) => {
      if (f.stage !== (libView === "Cancelled" ? "Cancelled" : "Library"))
        return false;
      if (
        libView === "Award winners"
          ? !f.honors
          : libView === "Open offers"
            ? !f.offers?.length
            : libView !== "Released" && format(f) !== libView
      )
        return false;
      if (
        libYear !== "All years" &&
        (released(f) < 0 || year(s, f) !== libYear)
      )
        return false;
      if (
        libGenre !== "All genres" &&
        ![f.genre, f.secondary].includes(libGenre)
      )
        return false;
      return (
        !q ||
        normalizeName(
          [
            f.title,
            ...brands(s, f),
            ...[f.writer, f.coWriter, ...(f.cast || []), f.coDirector].map((id) =>
              id === "PLAYER" ? s.producer || "President" : s.people[id]?.name,
            ),
        ...(f.castMeta || []).map((m) => m?.character),
          ].join(" "),
        ).includes(q)
      );
    })
    .sort(sorts[libSort] || sorts["Newest first"]);
  const start = Math.max(
    0,
    Math.min(offset, 8 * Math.floor((rows.length - 1) / 8)),
  );
  return { rows, start, items: rows.slice(start, start + 8) };
}

export function catalog(
  s,
  filters,
  { esc, select, btn, stats, panel, go, table },
) {
  const films = s.films.filter((f) =>
    ["Library", "Cancelled"].includes(f.stage),
  );
  const compare = filters.compare || [];
  const pick = (label, key, values) =>
    select(label, key, values, filters[key] ?? values[0]);
  const title = (f) => esc(f.title) + (f.manual ? " †" : "");
  const metrics = [
    ["Worldwide", (f) => (format(f) === "Theatrical" ? money(gross(f)) : "—")],
    ["Spent", (f) => money(f.cost)],
    ["Receipts", (f) => money(f.revenue)],
    ["Direct net", (f) => money(net(f))],
    ["Critics", (f) => f.critics ?? "—"],
    ["Audience", (f) => f.audienceScore ?? "—"],
    ["Awards", (f) => f.honors || 0],
    ["Signups", (f) => (f.original ? (f.signups || 0).toLocaleString() : "—")],
  ];
  function card(f) {
    const cancelled = f.stage === "Cancelled";
    const selected = compare.includes(f.id);
    const details = [
      f.genre,
      filmAudience(f),
      ...brands(s, f),
      f.cast &&
        [
          f.cast[0] === "PLAYER" ? (s.producer || "President") : s.people[f.cast[0]]?.name,
          f.coDirector == null
            ? null
            : f.coDirector === "PLAYER"
              ? (s.producer || "President")
              : s.people[f.coDirector]?.name,
        ]
          .filter(Boolean)
          .join(" & "),
    ].filter(Boolean);
    return `<section class="lib-card">
 <small>${format(f)} ${cancelled ? "" : "· " + date(s, released(f))}</small>
 <h3>${btn(title(f), "film", f.id, "link")}</h3>
 <div>${esc(details.join(" · "))}</div>
 <dl>${metrics
   .filter(([, read]) => read(f) !== "—")
   .map(([label, read]) => `<div><dt>${label}</dt><dd>${read(f)}</dd></div>`)
   .join("")}</dl>
 <div>${btn("Details", "film", f.id)}
 ${selected ? btn("Remove", "compareFilm", f.id, "selected") : compare.length < 2 ? btn("Compare", "compareFilm", f.id) : ""}
 ${f.offers?.length ? btn(f.offers.length + " offers", "libraryOffers", f.id, "gold") : ""}</div></section>`;
  }
  function results() {
    const { rows, start, items } = catalogPage(s, filters);
    const chosen = compare
      .map((id) => films.find((f) => f.id === id))
      .filter(Boolean);
    const comparison = chosen.length
      ? panel(
          "Compare films",
          chosen
            .map((f) => btn("× " + title(f), "compareFilm", f.id))
            .join("") +
            (chosen.length === 1
              ? "<p>Choose a second title from any page or filter.</p>"
              : table("Measure|First|Second", [
                  ["Title", ...chosen.map(title)],
                  ...metrics.map(([key, read]) => [key, ...chosen.map(read)]),
                ])),
        )
      : "";
    if (!rows.length)
      return (
        comparison +
        panel("No matching titles", btn("Clear filters", "libraryReset"))
      );
    return (
      comparison +
      stats([
        ["Titles", rows.length],
        ["Worldwide", money(sum(rows, gross))],
        ["Direct net", money(sum(rows, net))],
        ["Awards", sum(rows, (f) => f.honors || 0)],
      ]) +
      "<p>Direct net is studio receipts less costs. Subscription revenue is tracked at the service level.</p>" +
      `<div class="lib-pages">${start ? btn("Previous", "libraryPage", start - 8) : ""}<strong>${start + 1}–${start + items.length} of ${rows.length}</strong>${start + items.length < rows.length ? btn("Next", "libraryPage", start + 8) : ""}</div>
 <div class="lib-grid">${items.map(card).join("")}</div>`
    );
  }
  function view() {
    if (!films.length)
      return panel(
        "Your filmography",
        "<p>Completed films and series will appear here after their release runs.</p>" +
          go(1),
      );
    const years = [
      ...new Set(films.filter((f) => released(f) >= 0).map((f) => year(s, f))),
    ].sort((a, b) => b - a);
    const genres = [
      ...new Set(films.flatMap((f) => [f.genre, f.secondary]).filter(Boolean)),
    ].sort();
    return `<section class="lib-tools"><label>Search the library<input type="search" name="libQuery" placeholder="Title, franchise, cast, director or writer" value="${esc(filters.libQuery || "")}"></label>
 ${pick("Collection", "libView", views)}
 ${pick("Genre", "libGenre", ["All genres", ...genres])}
 ${pick("Release year", "libYear", ["All years", ...years])}
 ${pick("Sort by", "libSort", Object.keys(sorts))}
 <div>${btn("Clear filters", "libraryReset")}${go(17)}</div></section><div id="library-results">${results()}</div>`;
  }
  return { results, view };
}
