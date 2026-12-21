import { create, date, genres, sum } from "./world.js";
import {
  scheduleRivals,
  command,
  quote,
  forecast,
  active,
  free,
  fee,
  profit,
  gross,
  reserve,
  available,
  credit,
} from "./engine.js";
import { save, load, remove } from "./saves.js";
const app = document.querySelector("#app"),
  toast = document.querySelector("#toast");
const pages = [
  "Dashboard",
  "Productions",
  "Script Marketplace",
  "Talent",
  "Franchises",
  "Release Calendar",
  "Box Office",
  "Film Library",
  "Finances",
  "Industry News",
  "Saved games",
];
let s,
  page = 0,
  focus,
  detail,
  original = false,
  timer;
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const money = (n) =>
  (n < 0 ? "−" : "") + "$" + Math.abs(n).toLocaleString("en-US") + "k";
const btn = (label, action, id = "", cls = "") =>
  `<button type="button" class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`;
const go = (i, label = pages[i]) => btn(label, "page", i);
const field = (label, key, value = "", min, max = 100000) =>
  `<label>${label}<input required name="${key}" value="${esc(value)}" ${min == null ? 'maxlength="150"' : 'type="number" min="' + min + '" max="' + max + '"'}></label>`;
const select = (label, key, opts, v) =>
  `<label>${label}<select name="${key}">${opts
    .map((x) => {
      const [id, t] = Array.isArray(x) ? x : [x, x];
      return (
        '<option value="' +
        esc(id) +
        '" ' +
        (id === v ? "selected" : "") +
        ">" +
        esc(t) +
        "</option>"
      );
    })
    .join("")}</select></label>`;
const form = (action, html, label, id = "") =>
  `<form data-action="${action}" data-id="${id}">${html}<button class="gold">${label}</button></form>`;
const panel = (title, body) =>
  "<section><h3>" + title + "</h3>" + body + "</section>";
const table = (cols, rows) =>
  rows.length
    ? '<div class="scroll"><table><thead><tr>' +
      cols
        .split("|")
        .map((c) => "<th>" + c + "</th>")
        .join("") +
      "</tr></thead><tbody>" +
      rows
        .map(
          (row) =>
            "<tr>" + row.map((c) => "<td>" + c + "</td>").join("") + "</tr>",
        )
        .join("") +
      "</tbody></table></div>"
    : "<p>No entries yet.</p>";
function notify(text) {
  toast.textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => (toast.textContent = ""), 4200);
}
function read(i) {
  try {
    return load(i);
  } catch {
    return null;
  }
}
function slots() {
  return [0, 1, 2, 3]
    .map((i) => {
      const x = read(i);
      return (
        '<div class="row"><strong>' +
        (i ? "Slot " + i : "Autosave") +
        "</strong> " +
        (x ? esc(x.studio) + " · " + date(x) : "Empty") +
        "<span>" +
        (x ? btn("Load", "load", i) + btn("Delete", "delete", i) : "") +
        (i && s ? btn("Save", "save", i) : "") +
        "</span></div>"
      );
    })
    .join("");
}
const logo = '<div class="logo"><i>✦</i> Studio Empire</div>';
function setup() {
  return `<main class="start"><div class="poster"><small>INDEPENDENT PICTURES</small><h1>Studio<br><em>Empire</em></h1><p>From first draft to opening night.</p><div class="city">${[36, 52, 28, 72, 44, 62, 95, 60, 38, 75, 42, 58, 30].map((h) => '<i style="height:' + h + '%"></i>').join("")}</div></div><article><small>PRODUCER’S OFFICE</small><h2>Found your studio</h2>${form(
    "new",
    field("Studio name", "studio", "Meridian Pictures") +
      field("Producer", "producer", "Alex West") +
      field("Starting year", "year", 2026, 1900, 2200) +
      field("Capital ($k)", "cash", 10000, 1000, 200000) +
      select(
        "Difficulty",
        "level",
        [
          [0, "Easy · +25% cash"],
          [1, "Standard"],
          [2, "Hard · −25% cash"],
        ],
        1,
      ),
    "Open studio →",
  )}<p>All budgets in thousands of dollars. Progress saves automatically on this device.</p>${s ? btn("Back to studio", "page", 0) : ""}${[0, 1, 2, 3].some((i) => read(i)) ? slots() : ""}</article></main>`;
}
const person = (id) => esc(s.people[id].name);
const filmLink = (f) => btn(esc(f.title), "film", f.id, "link");
const franchises = () => s.brands.map((b) => [b.id, b.title]);
const attach = (f) =>
  !f.brands.length && s.brands.length && f.stage !== "Cancelled"
    ? form(
        "attach",
        select("Franchise", "brand", franchises()),
        "Add film",
        f.id,
      )
    : "";
const stats = (items) =>
  '<div class="stats">' +
  items
    .map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>")
    .join("") +
  "</div>";
const list = (films) =>
  table(
    "Production|Stage|Progress|Spent|Receipts",
    films.map((f) => [
      filmLink(f),
      f.event ? "⚠ Decision" : f.hold ? "On hold" : f.stage,
      f.left
        ? '<progress max="' +
          f.duration +
          '" value="' +
          (f.duration - f.left) +
          '"></progress> ' +
          f.left +
          " wk"
        : f.stage === "In theaters"
          ? f.weekly.length + " wk"
          : "—",
      money(f.cost),
      money(f.revenue),
    ]),
  );
const slate = () => s.films.filter(active);
const actions = () =>
  btn("+ Original project", "original", "", "gold") + go(2, "Buy a script");
const feed = (n) =>
  s.news
    .slice(0, n)
    .map(
      (x) =>
        '<div class="line"><small>' +
        date(s, x.week) +
        "</small> " +
        esc(x.text) +
        "</div>",
    )
    .join("");
function calendar(n) {
  const items = [...s.competition, ...s.films]
    .filter((x) => x.release > s.week)
    .sort((a, b) => a.release - b.release);
  return table(
    "Premiere|Title|Studio|Genre",
    items
      .slice(0, n)
      .map((x) => [
        date(s, x.release),
        x.company == null ? filmLink(x) : esc(x.title),
        s.companies[x.company]?.label || esc(s.studio),
        x.genre,
      ]),
  );
}
function rankings(n) {
  const items = [...s.competition, ...s.films]
    .filter((x) => x.weekly[s.week - x.release])
    .sort((a, b) => b.weekly.at(-1).total - a.weekly.at(-1).total);
  return table(
    "#|Film|Week|Worldwide|Change",
    items.slice(0, n).map((x, i) => {
      const w = x.weekly.at(-1);
      return [
        i + 1,
        x.company == null ? filmLink(x) : esc(x.title),
        x.weekly.length,
        money(w.total),
        w.change + "%",
      ];
    }),
  );
}
function dashboard() {
  return (
    stats([
      ["Cash", money(s.cash)],
      [
        "Valuation",
        money(
          s.cash -
            s.debt +
            s.rep * 200 +
            sum(s.films, (f) => (f.revenue * 0.25) | 0),
        ),
      ],
      ["Reputation", s.rep + " / 100"],
      ["Active films", slate().length],
    ]) +
    panel(
      "Production slate",
      actions() +
        (slate().length
          ? list(slate())
          : "<p>Start with a screenplay. Keep funds for talent, post-production and a release campaign.</p>"),
    ) +
    '<div class="grid">' +
    panel("Upcoming releases", calendar(5)) +
    panel("Studio wire", feed(5)) +
    "</div>" +
    panel("Weekly box office", rankings(5))
  );
}
function newFilm() {
  return panel(
    "Commission an original",
    form(
      "create",
      field("Working title", "title") +
        select("Genre", "genre", genres) +
        select("Secondary", "secondary", ["", ...genres]) +
        field("Premise", "premise") +
        select("Audience", "audience", ["Adults", "Teens", "Families"]) +
        select("Rating", "rating", ["G", "PG", "PG-13", "R"]) +
        field("Budget ($k)", "budget", 1800, 200) +
        select("Franchise", "brand", [["", "Standalone"], ...franchises()]) +
        select("Installment", "kind", [
          "Original",
          "Sequel",
          "Prequel",
          "Spin-off",
          "Reboot",
          "Crossover",
        ]) +
        select("Crossover partner", "other", [["", "None"], ...franchises()]),
      "Plan film",
    ),
  );
}
function market() {
  return panel(
    "Screenplays · refresh in " + (8 - (s.week % 8)) + " weeks",
    table(
      "Script / premise|Writer|Genre|Potential|Budget|Rights",
      s.market.map((x) => [
        "<b>" + esc(x.title) + "</b><p>" + esc(x.premise) + "</p>",
        person(x.writer),
        x.genre,
        x.potential + "/100",
        money(x.budget),
        btn("Buy " + money(x.price), "buy", x.id),
      ]),
    ),
  );
}
function talent() {
  const p = s.people[detail];
  return (
    (p
      ? panel(
          esc(p.name),
          "<p>Age " +
            p.age +
            " · " +
            p.credits.length +
            " credits · " +
            money(p.gross) +
            " worldwide · " +
            p.awards.length +
            " awards · " +
            p.options +
            " pictures under option</p>" +
            esc(p.credits.join(" · ")),
        )
      : "") +
    panel(
      "Agency roster",
      table(
        "Name|Role|Genre|Skill|Popularity|Reputation|Reliability|Fee|Available",
        s.people.map((p) => [
          btn(esc(p.name), "person", p.id, "link"),
          p.role,
          p.genre,
          p.skill,
          p.pop,
          p.rep,
          p.reliable,
          money(fee(p)),
          free(s, p) ? "Now" : p.job ? "On set" : date(s, p.until),
        ]),
      ),
    )
  );
}
function brands() {
  return (
    panel(
      "Register studio IP",
      form(
        "brand",
        field("Franchise", "title") +
          field("Description", "description") +
          field("Recurring characters", "characters") +
          field("Continuity notes", "canon"),
        "Register",
      ),
    ) +
    s.brands
      .map((b) => {
        const films = s.films.filter((x) => x.brands.includes(b.id));
        return panel(
          esc(b.title),
          "<p>Owned by " +
            esc(s.studio) +
            " · " +
            esc(b.description) +
            "</p><p>Characters · " +
            esc(b.characters) +
            " / Canon · " +
            esc(b.canon) +
            "</p><details><summary>Edit continuity</summary>" +
            form(
              "editBrand",
              field("Characters", "characters", b.characters) +
                field("Canon", "canon", b.canon),
              "Update",
              b.id,
            ) +
            "</details>" +
            stats([
              ["Recognition", b.recognition],
              ["Loyalty", b.loyalty],
              ["Fatigue", b.fatigue],
              ["Worldwide", money(sum(films, gross))],
              ["Spent", money(sum(films, (f) => f.cost))],
              ["Net", money(sum(films, profit))],
            ]) +
            list(films) +
            btn("Plan installment", "original", b.id),
        );
      })
      .join("") +
    panel(
      "Standalone titles",
      s.films
        .filter((x) => !x.brands.length && x.stage !== "Cancelled")
        .map((x) => filmLink(x) + attach(x))
        .join(""),
    )
  );
}
function box() {
  const data = [
      [esc(s.studio), sum(s.films, gross)],
      ...s.companies.map((c) => [c.label, c.gross]),
    ],
    total = sum(data, (x) => x[1]) || 1;
  return (
    panel("This week", rankings()) +
    panel(
      "Lifetime market share",
      table(
        "Studio|Gross|Share",
        data.map(([label, n]) => [
          label,
          money(n),
          '<progress value="' +
            n +
            '" max="' +
            total +
            '"></progress> ' +
            ((100 * n) / total).toFixed(1) +
            "%",
        ]),
      ),
    )
  );
}
function finance() {
  return (
    stats([
      ["Reserved", money(reserve(s))],
      ["Free cash", money(available(s))],
      ["Debt", money(s.debt)],
      ["Credit left", money(credit(s))],
    ]) +
    panel(
      "Financing · " +
        (10 + s.level * 5) +
        "k overhead and " +
        [0.2, 0.3, 0.4][s.level] +
        "% interest weekly",
      form("borrow", field("Loan ($k)", "amount", credit(s), 1), "Borrow") +
        (s.debt
          ? form("repay", field("Payment ($k)", "amount", s.debt, 1), "Repay")
          : ""),
    ) +
    panel(
      "Ledger",
      table(
        "Week|Account|Project|Amount",
        s.ledger
          .slice()
          .reverse()
          .map(([w, t, n, id]) => [
            date(s, w),
            esc(t),
            id ? filmLink(s.films.find((f) => f.id === id)) : "Studio",
            money(n),
          ]),
      ),
    )
  );
}
function controls(f) {
  const button = (t, a) => btn(t, a, f.id);
  const submit = (a, html, t) => form(a, html, t, f.id);
  const pool = (role) =>
    s.people
      .filter((p) => p.role === role && free(s, p))
      .sort((a, b) => fee(a) - fee(b))
      .map((p) => [
        p.id,
        p.name +
          " · " +
          money(fee(p)) +
          " · " +
          p.genre +
          " · " +
          p.skill +
          " skill / " +
          p.pop +
          " fame" +
          (p.options ? " ★" : ""),
      ]);
  if (f.event)
    return panel(
      esc(f.event.text),
      btn("Pay " + money(f.event.price), "pay", f.id) +
        btn("Delay two weeks", "delay", f.id) +
        btn("Cut quality", "cut", f.id) +
        (f.event.text === "Lead threatens to walk"
          ? submit(
              "resolve",
              select("New lead", "actor", pool("Actor")) +
                '<input type="hidden" name="choice" value="replace">',
              "Recast · +2 weeks",
            )
          : ""),
    );
  if (f.hold) return button("Resume", "hold");
  switch (f.stage) {
    case "Development":
    case "Review":
      return (
        (f.stage === "Review" ? button("Approve screenplay", "approve") : "") +
        button("Put on hold", "hold") +
        panel(
          f.writer == null
            ? "Commission screenplay"
            : "Request revision or change writer",
          submit(
            "write",
            select("Writer", "writer", pool("Writer"), f.writer) +
              field(
                "Offer ($k)",
                "price",
                f.writer == null
                  ? pool("Writer").length
                    ? fee(s.people[pool("Writer")[0][0]])
                    : 0
                  : fee(s.people[f.writer]),
                1,
              ) +
              field("Writing weeks", "weeks", 6, 2, 24),
            f.writer == null ? "Hire writer" : "Revise",
          ) +
            "<p>Short deadlines under five weeks command a premium. Genre specialists improve the draft.</p>",
        )
      );
    case "Casting": {
      const actors = pool("Actor");
      return panel(
        "Pre-production",
        submit(
          "shoot",
          select("Director", "director", pool("Director")) +
            select("Lead", "lead", actors) +
            select("Supporting", "support", actors, actors[1]?.[0]) +
            field("Shoot budget ($k)", "budget", f.budget, 200) +
            field("Filming weeks", "weeks", 7, 3, 52) +
            '<label><input type="checkbox" name="multi"> Three-picture deals · 30% premium locks two more fees</label><output></output>',
          "Authorize filming",
        ) + button("Hold", "hold"),
      );
    }
    case "Post":
      return panel(
        "Post-production",
        submit(
          "post",
          ["editing", "effects", "sound", "testing", "reshoots"]
            .map((k, i) =>
              field(
                [
                  "Editing",
                  "Visual effects",
                  "Sound & score",
                  "Test screenings",
                  "Reshoots",
                ][i] + " ($k)",
                k,
                [120, 100, 80, 40, 0][i],
                0,
              ),
            )
            .join(""),
          "Finish cut",
        ),
      );
    case "Marketing":
      return (
        (f.testing && !f.extra
          ? button(
              "Reshoot · 3 weeks / " + money(Math.ceil(f.budget * 0.15)),
              "reshoot",
            )
          : "") +
        panel(
          "Distribution" +
            (f.feedback != null
              ? " · test audience estimate " + f.feedback + "/100"
              : ""),
          submit(
            "market",
            select("Strategy", "strategy", ["Wide", "Limited", "Streaming"]) +
              field("Marketing ($k)", "ads", 500, 0) +
              field("Weeks to release", "wait", 2, 1, 104) +
              "<output></output>",
            "Book release",
          ) + calendar(),
        )
      );
    case "Library":
      return s.week >= f.license
        ? button("License for one year", "license")
        : "Licensing opens " + date(s, f.license);
    case "Cancelled":
      return "";
    default:
      return f.left
        ? '<progress max="' +
            f.duration +
            '" value="' +
            (f.duration - f.left) +
            '"></progress> ' +
            f.left +
            " weeks remaining"
        : "";
  }
}
function report(f) {
  return (
    panel(
      esc(f.title) + " · " + f.stage,
      "<p>" +
        esc(
          [
            f.genre,
            f.secondary,
            f.rating,
            f.audience,
            ...f.brands.map((id) => s.brands[id].title),
            f.kind,
          ]
            .filter(Boolean)
            .join(" · "),
        ) +
        "</p>" +
        esc(f.premise) +
        "<p>" +
        (f.writer != null
          ? "Written by " + person(f.writer) + " · Draft " + f.script + "/100"
          : "") +
        (f.cast
          ? " · Directed by " +
            person(f.cast[0]) +
            " · Starring " +
            f.cast.slice(1).map(person).join(" & ")
          : "") +
        "</p>" +
        stats([
          ["Cost", money(f.cost)],
          ["Studio receipts", money(f.revenue)],
          ["Profit", money(profit(f))],
          ["Budget", money(f.budget)],
        ]) +
        controls(f) +
        (active(f) && !f.release
          ? btn("Cancel project", "cancel", f.id, "danger")
          : "") +
        attach(f),
    ) +
    (f.release
      ? panel(
          f.strategy +
            " · " +
            date(s, f.release) +
            " · Awareness " +
            f.awareness +
            "%",
          stats([
            ["Projected", money(f.estimate)],
            ["Critics", f.critics ?? "—"],
            ["Audience", f.audienceScore ?? "—"],
            ["Opening", money(f.weekly[0]?.total || 0)],
            ["Domestic", money(f.dom)],
            ["International", money(f.int)],
            ["Worldwide", money(gross(f))],
          ]) +
            (f.weekly.length
              ? table(
                  "Week|Domestic|International|Gross|Change",
                  f.weekly.map((w, i) => [
                    date(s, f.release + i),
                    money(w.dom),
                    money(w.int),
                    money(w.total),
                    w.change + "%",
                  ]),
                )
              : ""),
        )
      : "") +
    panel(
      "Production history",
      f.history.map((t) => '<div class="line">' + esc(t) + "</div>").join(""),
    )
  );
}
function render() {
  if (!s || page === -1) {
    app.innerHTML = setup();
    return;
  }
  const f = s.films.find((x) => x.id === focus);
  const views = [
    dashboard,
    () =>
      original ? newFilm() : panel("In development", actions() + list(slate())),
    market,
    talent,
    brands,
    () =>
      panel("Release calendar", calendar()) +
      panel(
        "Rival productions",
        table(
          "Studio|Title|Talent",
          s.competition
            .filter((x) => x.release > s.week)
            .map((x) => [
              s.companies[x.company].label,
              esc(x.title),
              x.crew.map(person).join(" · "),
            ]),
        ),
      ) +
      panel(
        "Audience demand · index",
        stats(genres.map((g, i) => [g, s.demand[i]])),
      ),
    box,
    () => panel("Filmography", list(s.films.filter((x) => !active(x)))),
    finance,
    () => panel("Industry news", feed()),
    () => panel("Local saves", slots() + btn("New game", "newGame")),
  ];
  app.innerHTML = `<aside>${logo}<nav>${pages.map((t, i) => btn(t, "page", i, i === page ? "selected" : "")).join("")}</nav><p>${esc(s.producer)}<br>Producer</p></aside>
 <main class="desk"><header><strong>${esc(s.studio)}</strong><span>${money(s.cash)} &nbsp; / &nbsp; ${date(s)}</span><div>${btn("+1 week", "advance", 1)}${btn("+4 weeks", "advance", 4)}${btn("Next event ▸", "advance", 104, "gold")}</div></header>
 <h2>${pages[page]}</h2>${s.bankrupt ? panel("Bankrupt · studio closed", go(10)) : available(s) < 0 ? panel("Cash shortfall", go(8)) : ""}
 ${slate()
   .filter((x) => x.event)
   .map((x) =>
     btn("⚠ " + esc(x.title) + " · Decision needed", "film", x.id, "gold"),
   )
   .join("")}
 ${f ? go(1, "← Production slate") + report(f) : views[page]()}</main>`;
  app.querySelectorAll("form").forEach(preview);
}
const data = (form) => ({
  ...Object.fromEntries(new FormData(form)),
  id: form.dataset.id,
});
function preview(form) {
  const out = form.querySelector("output");
  if (!out) return;
  const d = data(form),
    f = s.films.find((x) => x.id === focus);
  try {
    if (form.dataset.action === "shoot") {
      const q = quote(s, d);
      out.textContent =
        "Shoot & fees " +
        money(q.total) +
        " · Total to date including shoot " +
        money(q.total + f.cost);
    } else {
      const x = forecast(s, f, d);
      out.textContent =
        date(s, x.release) +
        " · Distribution " +
        money(x.distribution) +
        " · Awareness " +
        x.awareness +
        "% · Est. " +
        (x.strategy === "Streaming" ? "sale " : "opening ") +
        money(x.estimate);
    }
  } catch (e) {
    out.textContent = e.message;
  }
}
function navigate(i) {
  page = i;
  focus = detail = undefined;
  original = false;
  window.scrollTo(0, 0);
}
function dispatch(a, d) {
  try {
    const id = +d.id;
    switch (a) {
      case "newGame":
        navigate(-1);
        break;
      case "page":
        navigate(id);
        break;
      case "person":
        detail = id;
        window.scrollTo(0, 0);
        break;
      case "film":
        navigate(1);
        focus = id;
        break;
      case "original":
        navigate(1);
        original = true;
        break;
      case "delete":
        if (confirm("Delete this save permanently?")) remove(id);
        break;
      case "save":
        if (!read(id) || confirm("Replace this save?")) {
          save(id, s);
          notify("Game saved");
        }
        break;
      default:
        if (a === "load") {
          if (s && !confirm("Load this game and replace autosave?")) return;
          s = load(id);
          navigate(0);
        } else if (a === "new") {
          if (
            read(0) &&
            !confirm("Replace the autosave? Manual saves will remain.")
          )
            return;
          s = create(d);
          scheduleRivals(s);
          navigate(0);
        } else {
          if (
            a === "cancel" &&
            !confirm("Cancel this project? Money spent will be lost.")
          )
            return;
          if (["pay", "cut", "delay"].includes(a)) {
            d.choice = a;
            a = "resolve";
          }
          s = command(s, a, d);
          if (["buy", "create"].includes(a)) {
            navigate(1);
            focus = s.films.at(-1).id;
          }
          if (a === "advance" && s.films.some((f) => f.event)) {
            navigate(1);
            focus = s.films.find((f) => f.event).id;
          }
        }
        try {
          save(0, s);
        } catch {
          notify("Autosave failed. Check browser storage.");
        }
    }
    render();
    if (a === "original" && d.id !== "") {
      app.querySelector("[name=brand]").value = d.id;
      app.querySelector("[name=kind]").value = "Sequel";
    }
  } catch (e) {
    notify(e.message);
  }
}
app.onclick = (e) => {
  const b = e.target.closest("button[data-action]");
  if (b) dispatch(b.dataset.action, { ...b.dataset, weeks: b.dataset.id });
};
app.onsubmit = (e) => {
  e.preventDefault();
  dispatch(e.target.dataset.action, data(e.target));
};
app.oninput = (e) => {
  if (e.target.name === "writer")
    e.target.form.elements.price.value = fee(s.people[e.target.value]);
  preview(e.target.form);
};
render();
