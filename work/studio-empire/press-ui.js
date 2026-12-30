import { edition, sections } from "./editor.js";
import { date } from "./world.js";
import { resolveBuyer } from "./acquisition-buyers.js";

function profile(s, key) {
  const id = +key.slice(1);
  switch (key[0]) {
    case "f": {
      const film =
        id < 0 ? s.competition[-id - 1] : s.films.find((x) => x.id === id);
      return (
        film && [
          film.title,
          film.genre + " · " + (resolveBuyer(s, film.company)?.label ?? s.studio),
          id > 0 ? "film" : null,
          id,
        ]
      );
    }
    case "p":
      if (id === "PLAYER") return [s.producer || "President", "Studio President", "page", 25];
      return s.people[id] ? [s.people[id].name, s.people[id].role, "journalTalent", id] : ["Talent", "Talent"];
    case "s":
      return [s.companies[id]?.label ?? s.studio, "Studio"];
    case "b":
      return s.brands[id] ? [s.brands[id].title, "Franchise", "page", 4] : ["Franchise", "Franchise"];
    case "l":
      return [
        s.plans.find((x) => x.id === id)?.title,
        "Announced project",
        "page",
        16,
      ];
    case "r": {
      const [company, brand] = key.slice(1).split("-");
      const comp = s.companies[company];
      return [
        comp?.brands?.[brand]?.title || "Franchise",
        "Franchise · " + (comp?.label || "Studio"),
      ];
    }
  }
}
export function journal(s, state, h) {
  const { btn, esc, select } = h;
  const { items } = s.press,
    week = state.week ?? s.week,
    category = state.category ?? "All News",
    q = state.query ?? "";
  const link = (text, action, id = "", cls = "") =>
    btn(esc(text), "journal" + action, id, cls);
  const meta = (a) =>
    "<small>" +
    (a.breaking ? '<b class="flash">Breaking</b> · ' : "") +
    a.section +
    " &nbsp; / &nbsp; " +
    date(s, a.week) +
    (a.manual ? " · † Directed result" : "") +
    "</small>";
  const headline = (a, lead = false) =>
    '<div class="dispatch' +
    (lead ? " front" : "") +
    '">' +
    meta(a) +
    link(a.headline, "Read", a.id, "link") +
    (lead ? "<p>" + esc(a.body[0]) + "</p>" : "") +
    "</div>";
  const back = link("← Back to edition", "Back");
  const a = items[state.id - 1];
  if (a) {
    const tags = a.refs
      .map((k) => {
        const p = profile(s, k);
        return p?.[0] ? link(p[0], "Profile", k) : "";
      })
      .join("");
    return (
      '<section class="paper">' +
      back +
      "<article>" +
      meta(a) +
      "<h2>" +
      esc(a.headline) +
      "</h2>" +
      a.body.map((p) => "<p>" + esc(p) + "</p>").join("") +
      tags +
      "</article>" +
      (a.related.length
        ? "<h3>Earlier coverage</h3>" +
          a.related.map((id) => headline(items[id - 1])).join("")
        : "") +
      "</section>"
    );
  }
  if (state.key) {
    const [name, kind, action, id] = profile(s, state.key);
    return (
      '<section class="paper">' +
      back +
      "<h2>" +
      esc(name) +
      "</h2><p>" +
      esc(kind) +
      "</p>" +
      (action
        ? btn("Open " + kind.toLowerCase() + " profile", action, id)
        : "") +
      "<h3>Coverage</h3>" +
      items
        .filter((x) => x.refs.includes(state.key))
        .reverse()
        .map((x) => headline(x))
        .join("") +
      "</section>"
    );
  }
  const filter = (a) => category === "All News" || category === a.section;
  const all = state.archive || q;
  const list = all
    ? items
        .filter(
          (a) =>
            filter(a) &&
            [a.headline, ...a.body]
              .join(" ")
              .toLowerCase()
              .includes(q.trim().toLowerCase()),
        )
        .reverse()
    : edition(s, week).filter(filter);
  const offset = state.offset || 0;
  const rows = list.slice(offset, all ? offset + 30 : undefined);
  const recent =
    !all && !list.length
      ? items
          .slice()
          .reverse()
          .filter((a) => a.week < week && filter(a))
          .slice(0, 4)
      : [];
  const content =
    (list.length
      ? (all ? "<h3>" + list.length + " archived stories</h3>" : "") +
        rows.map((x, i) => headline(x, !all && !i)).join("") +
        (offset ? link("Newer stories", "Offset", offset - 30) : "") +
        (all && offset + 30 < list.length
          ? link("Older stories", "Offset", offset + 30)
          : "")
      : "<p>" +
        (all
          ? "No matching stories."
          : category === "All News"
            ? "No significant new developments this week."
            : "No stories in this section this week.") +
        "</p>") +
    (recent.length
      ? "<h3>Recent coverage</h3>" + recent.map((x) => headline(x)).join("")
      : "");
  const year = Math.floor(week / 52);
  return (
    '<section class="paper"><div class="mast"><small>THE FILM TRADE WEEKLY</small><strong>The Backlot</strong><span>' +
    date(s, week) +
    "</span></div><div class='row'>" +
    (week ? link("← Previous week", "Week", week - 1) : "") +
    select(
      "Year",
      "paperYear",
      Array.from({ length: Math.floor(s.week / 52) + 1 }, (_, i) => [
        i,
        s.year + i,
      ]),
      year,
    ) +
    select(
      "Week",
      "paperWeek",
      Array.from({ length: Math.min(52, s.week - year * 52 + 1) }, (_, i) => [
        i + year * 52,
        i + 1,
      ]),
      week,
    ) +
    (week < s.week ? link("Next week →", "Week", week + 1) : "") +
    link("Latest edition", "Week", s.week) +
    link("All editions", "Archive") +
    "</div><div class='row'>" +
    select("Section", "paperSection", ["All News", ...sections], category) +
    '<label>Search all editions<input type="search" name="archive" value="' +
    esc(q) +
    '" placeholder="Title, name or topic"></label></div><div id="archive">' +
    content +
    "</div></section>"
  );
}
