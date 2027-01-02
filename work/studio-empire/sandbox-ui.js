import { brandOptions, isListedBrand } from "./franchises.js";
import { sandboxDistributionBuilder } from "./distribution-ui.js";
import { timelines } from "./legacy.js";
import { genres, check, name } from "./world.js";
import { BIRTH_MONTHS, defaultBirthYear } from "./founder-age.js";
import { presets, defaults, groups, sliders } from "./sandbox.js";
import { shows } from "./calendar.js";
import { categories } from "./season.js";
import { groups as arcs } from "./studio.js";
import { isSoldStudioFilm } from "./sold-film.js";

const key = "studio-empire:scenarios";
// Bodies of lazily rendered Sandbox Controls <details>, keyed per render.
let lazyDetails = new Map();
function custom() {
  const rows = JSON.parse(localStorage.getItem(key) || "[]");
  check(Array.isArray(rows), "Cannot read presets");
  return rows;
}
const choices = () => [
  ...Object.entries(presets).map(([title, data]) => ({ title, data })),
  ...custom(),
];
export function applyPreset(form, index) {
  const p = choices()[index];
  if (!p) return;
  for (const input of form.elements) {
    const k = input.name;
    if (!k || ["mode", "studio", "producer", "scenario", "birthMonth", "birthYear"].includes(k)) continue;
    if (input.type === "checkbox") input.checked = !!p.data[k];
    else
      input.value =
        p.data[k] ?? defaults[k] ?? (k === "timeline" ? "historical" : 100);
  }
}
export function managePreset(action, form) {
  const list = custom(),
    select = form.elements.scenario,
    index = +select.value - Object.keys(presets).length;
  const old = list[index],
    data = Object.fromEntries(new FormData(form));
  if (action === "delete") {
    check(old, "Choose a custom preset");
    if (!confirm("Delete this scenario?")) return;
    list.splice(index, 1);
  } else {
    if (action === "rename") check(old, "Choose a custom preset");
    const title = prompt(
      "Scenario name",
      action === "rename" ? old.title : "My Hollywood",
    );
    if (!title) return;
    check(
      !choices().some((p) => p.title === title.trim()),
      "Use a unique name",
    );
    if (action === "rename") old.title = name(title);
    else
      list.push({
        title: name(title),
        data: action === "duplicate" ? choices()[+select.value].data : data,
      });
  }
  localStorage.setItem(key, JSON.stringify(list));
  select.replaceChildren(...choices().map((p, i) => new Option(p.title, i)));
  select.value =
    action === "delete"
      ? 0
      : action === "rename"
        ? index + Object.keys(presets).length
        : choices().length - 1;
  if (action !== "create") applyPreset(form, select.value);
}
export const SANDBOX_CONTROLS_TABS = [
  ["controls", "Controls"],
  ["talent", "Talent & Studios"],
  ["projects", "Projects & Franchises"],
  ["distribution", "Distribution"],
  ["outcomes", "Advanced Outcomes"],
];

export function sandboxUI(s, h) {
  const { esc, field, select, btn, panel, form, go } = h;
  const box = (k, t, v) =>
    '<label><input type="checkbox" name="' +
    k +
    '" ' +
    (v ? "checked" : "") +
    "> " +
    esc(t) +
    "</label>";
  // Closed <details> render only their summary. The body thunk runs the moment
  // the section is opened and inserts identical markup, so long lists of
  // collapsed editors cost almost nothing to render.
  const details = (t, b) => {
    const key = "sbd" + lazyDetails.size;
    lazyDetails.set(key, typeof b === "function" ? b : () => b);
    return (
      '<details data-sb-lazy="' + key + '"><summary>' + esc(t) + "</summary></details>"
    );
  };
  // Same markup as select(), except only the initially selected option is
  // emitted. The full list is filled in, in the same order, when the control
  // is opened or its "Find" box is used.
  const lazySelect = (label, key, kind, opts, v) => {
    const chosen = opts.find((x) => (Array.isArray(x) ? x[0] : x) === v) ?? opts[0];
    const pair = chosen == null ? ["", ""] : Array.isArray(chosen) ? chosen : [chosen, chosen];
    const find =
      opts.length > 100
        ? "<label>Find " +
          esc(label) +
          '<input type="search" data-find="' +
          key +
          '" placeholder="Type a name"></label>'
        : "";
    return (
      find +
      "<label>" + label + '<select name="' + key + '" data-sb-lazy-select="' + kind + '"><option value="' +
      esc(pair[0]) +
      '" selected>' +
      esc(pair[1]) +
      "</option></select></label>"
    );
  };
  const pct = (t, k, n) => field(t, k, n ?? 0, 0, 100);
  const settings = (x) =>
    select(
      "Difficulty",
      "level",
      [
        [0, "Easy"],
        [1, "Standard"],
        [2, "Hard"],
      ],
      x.level,
    ) +
    pct("Reputation", "rep", x.rep) +
    pct("Prestige", "prestige", x.prestige) +
    pct("Audience confidence", "trust", x.trust ?? 50) +
    details(
      "Economy & pacing · %", () => (
      Object.entries(sliders)
        .map(([k, v]) =>
          field(v, k, x.rules?.[k] ?? 100, k === "frequency" ? 0 : 10, 300),
        )
        .join("")
)) +
    Object.entries(groups)
      .map(([g, flags]) =>
        details(
          g + " modifiers", () => (
          Object.entries(flags)
            .map(([k, v]) => box(k, v, x.rules?.[k]))
            .join("")
)),
      )
      .join("");
  function setup() {
    lazyDetails = new Map();
    return form(
      "new",
      '<input type="hidden" name="mode" value="Sandbox">' +
        select(
          "Scenario",
          "scenario",
          choices().map((p, i) => [i, p.title]),
        ) +
        "<div>" +
        ["create", "rename", "duplicate", "delete"]
          .map((a) => btn(a === "create" ? "Save preset" : a, "preset", a))
          .join("") +
        "</div>" +
        field("Studio name", "studio", "Meridian Pictures") +
        field("Producer", "producer", "Alex West") +
        field("Starting year", "year", 2026, 1900, 2200) +
        select("Birth month", "birthMonth", BIRTH_MONTHS, 1) +
        field("Birth year", "birthYear", defaultBirthYear(2026), 1800, 2199) +
        select("Film history", "timeline", timelines, "historical") +
        field("Capital ($K, thousands)", "cash", 10000, 0, 100000000) +
        "<p>Full roster · 1,310 actors, 529 directors and 416 writers</p>" +
        field("Studios", "rivals", 5, 0, 20) +
        settings(defaults),
      "Start Sandbox",
    );
  }
  function talent(p) {
    return form(
      "sbTalent",
      '<input type="hidden" name="person" value="' +
        (p?.id ?? "") +
        '">' +
        field("Name", "title", p?.name) +
        select("Profession", "role", ["Actor", "Director", "Writer"], p?.role) +
        select(
          "Acting category",
          "category",
          ["Actor", "Actress"],
          p?.category,
        ) +
        field("Age", "age", p?.age ?? 28, 18, 110) +
        field("Biography", "bio", p?.bio || "New discovery") +
        field("Prior credits", "experience", p?.experience ?? 0, 0) +
        select("Primary specialty", "genre", genres, p?.genre) +
        select(
          "Secondary specialty",
          "secondary",
          ["", ...genres],
          p?.secondary,
        ) +
        pct("Skill", "skill", p?.skill ?? 70) +
        pct("Popularity", "pop", p?.pop ?? 25) +
        pct("Reputation", "rep", p?.rep ?? 25) +
        pct("Reliability", "reliable", p?.reliable ?? 90) +
        field("Salary ($K, thousands)", "fee", p?.fee ?? 120, 1, 1000000) +
        field(
          "Weeks unavailable",
          "wait",
          p ? Math.max(0, p.until - s.week) : 0,
          0,
        ) +
        field("Retire at", "retireAt", p?.retireAt ?? 72, 18, 120) +
        box("retired", "Retired", p?.retired),
      p ? "Update talent" : "Create talent",
    );
  }
  function studio(c, i) {
    return form(
      "sbStudio",
      '<input type="hidden" name="company" value="' +
        (i ?? "") +
        '">' +
        field("Name", "title", c?.label) +
        field(
          "Capital ($K, thousands)",
          "capital",
          c?.capital ?? 20000,
          0,
          100000000,
        ) +
        pct("Reputation", "rep", c?.rep ?? 30) +
        pct("Prestige", "prestige", c?.prestige ?? 30) +
        select("Preferred genre", "genre", ["", ...genres], c?.genre) +
        select(
          "Strategy",
          "focus",
          [
            "Variety",
            "Blockbusters",
            "Prestige",
            "Horror",
            "Franchises",
            "Action",
          ],
          c?.focus,
        ) +
        field(
          "Release interval (weeks)",
          "interval",
          c?.interval ?? 10,
          2,
          104,
        ) +
        pct("Franchise preference", "franchise", c?.franchise ?? 40) +
        field("Competition (%)", "intensity", c?.intensity ?? 100, 10, 300),
      c ? "Update competitor" : "Create studio",
    );
  }
  function outcome(f) {
    const enable = box(
      "enable",
      "Enable manual outcomes for this entry",
      false,
    );
    const optional = (k, v) =>
      "<label>" +
      v +
      '<input type="number" name="' +
      k +
      '" min="0" placeholder="Simulated"></label>';
    return details(
      "Advanced outcome editor · " + f.title, () => (
      "<p>Set future results only. Leave fields blank for simulation. Amounts in $K (thousands). Directed records carry †.</p>" +
        (!isSoldStudioFilm(f) && !["Library", "Cancelled"].includes(f.stage)
          ? form(
              "sbOutcome",
              enable +
                (f.weekly.length
                  ? ""
                  : optional("quality", "Quality") +
                    optional("critics", "Critics") +
                    optional("audienceScore", "Audience") +
                    optional("opening", "Opening gross ($K, thousands)") +
                    select("Festival decision", "selection", [
                      "",
                      "Accept",
                      "Reject",
                    ])) +
                '<label>Next weekly grosses ($K, thousands)<input name="weekly" placeholder="800,500,300"></label>' +
                optional("total", "Final theatrical gross ($K, thousands)"),
              "Direct results",
              f.id,
            )
          : "") +
        (f.entered && Math.floor(f.release / 52) === Math.floor(s.week / 52)
          ? form(
              "sbBallot",
              enable +
                select(
                  "Ceremony",
                  "show",
                  shows.map(([t], i) => [i, t]),
                ) +
                select("Category", "category", categories[0]) +
                select("Vote", "result", ["Nominate", "Win", "Exclude"]),
              "Direct ballot",
              f.id,
            )
          : "<p>Enter this year’s release for awards before directing eligible votes.</p>") +
        "<p>" +
        esc(
          Object.entries({ ...f.override, ...f.ballot })
            .filter(([k]) => k !== "start")
            .map(
              ([k, v]) =>
                k.replace(/^(\d+)-/, (_, idx) => shows[idx][0] + " · ") +
                " · " +
                v,
            )
            .join(" / "),
        ) +
        "</p>"
));
  }
  function film(f) {
    return details(
      f.title + " · " + f.stage, () => (
      ([
        "Development",
        "Writing",
        "Review",
        "Casting",
        "Filming",
        "Post",
        "Finishing",
      ].includes(f.stage)
        ? form(
            "sbSkip",
            select("Advance to", "target", [
              ["", "Complete stage"],
              ...["Review", "Casting", "Filming", "Post", "Marketing"],
            ]),
            "Advance production",
            f.id,
          )
        : "") +
        form(
          "sbFilm",
          field("Title", "title", f.title) +
            select("Genre", "genre", genres, f.genre) +
            field("Premise", "premise", f.premise, undefined, undefined, undefined, 1000) +
            pct("Anticipation", "anticipation", f.anticipation) +
            lazySelect("Affiliation", "brand", "brands", [
              ["keep", "Keep current"],
              ["", "Standalone"],
              ...brandOptions(s, f.primaryBrand ?? f.brands?.[0]),
            ]) +
            (f.stage === "Scheduled"
              ? field(
                  "Weeks to release",
                  "wait",
                  f.left,
                  1,
                  Number.MAX_SAFE_INTEGER - s.week,
                )
              : ""),
          "Update film",
          f.id,
        )
));
  }
  function controls(uiState = {}, expansionHtml = "") {
    lazyDetails = new Map();
    const status = ["Active", "Dead", "Retired", "Missing"];
    const tab = SANDBOX_CONTROLS_TABS.some(([id]) => id === uiState.sandboxControlsTab)
      ? uiState.sandboxControlsTab
      : "controls";
    const tabBar =
      '<div class="sub-tabs sandbox-controls-tabs" role="tablist" aria-label="Sandbox Controls sections">' +
      SANDBOX_CONTROLS_TABS.map(
        ([id, label]) =>
          '<button type="button" role="tab" aria-selected="' +
          (tab === id) +
          '" class="' +
          (tab === id ? "selected" : "") +
          '" data-action="sandboxControlsTab" data-id="' +
          id +
          '">' +
          label +
          "</button>",
      ).join("") +
      "</div>";
    let section = "";
    if (tab === "talent") {
      section =
      panel(
        "Talent & studios",
        details("New professional", () => ( talent()
)) +
          select("Edit professional", "editTalent", [
            ["", "Choose talent"],
            ...s.people.map((p) => [p.id, p.name]),
          ]) +
          '<div id="professional"></div>' +
          details("New competing studio", () => ( studio()
)) +
          s.companies.map((c, i) => details(c.label, () => ( studio(c, i)
))).join(""),
      );
    } else if (tab === "projects") {
      section =
      panel(
        "Projects & franchises",
        go(4) +
          go(16) +
          "<p>Fast-forward uses normal contracts and expenses with automatic choices for missing steps. Resolve incidents first.</p>" +
          s.films
            .filter(
              (f) => !isSoldStudioFilm(f) && !["Library", "Cancelled", "In theaters"].includes(f.stage),
            )
            .map(film)
            .join("") +
          s.brands
            .filter(isListedBrand)
            .map((b) =>
              details(
                b.title, () => (
                form(
                  "sbBrand",
                  pct("Recognition", "recognition", b.recognition) +
                    pct("Loyalty", "loyalty", b.loyalty) +
                    pct("Fatigue", "fatigue", b.fatigue),
                  "Update brand",
                  b.id,
                )
)),
            )
            .join("") +
          s.plans
            .filter((r) => !r.closed)
            .map((r) =>
              details(
                "Plan · " + r.title, () => (
                form(
                  "sbPlan",
                  field("Title", "title", r.title) +
                    select("Group", "group", arcs, r.group) +
                    field("Saga or phase", "arc", r.arc) +
                    field(
                      "Weeks to target",
                      "wait",
                      Math.max(1, r.due - s.week),
                      1,
                      Number.MAX_SAFE_INTEGER - s.week,
                    ),
                  "Update plan",
                  r.id,
                )
)),
            )
            .join("") +
          s.characters
            .map((c) =>
              details(
                c.name, () => (
                form(
                  "sbCharacter",
                  field("Name", "title", c.name) +
                    field("Description", "description", c.description) +
                    select("Status", "status", status, c.status) +
                    lazySelect(
                      "Preferred actor for future shoots",
                      "actor",
                      "actors",
                      [
                        ["", "Open"],
                        ...s.people
                          .filter((p) => p.role === "Actor")
                          .map((p) => [p.id, p.name]),
                      ],
                      c.preferred,
                    ),
                  "Update character",
                  c.id,
                )
)),
            )
            .join("") +
          s.canon
            .map((c, i) =>
              details(
                "Canon · " + c.text, () => (
                form(
                  "sbCanon",
                  field("Event", "text", c.text) +
                    select("Status", "status", status, c.status),
                  "Update canon",
                  i,
                )
)),
            )
            .join(""),
      );
    } else if (tab === "distribution") {
      section = sandboxDistributionBuilder(s, h);
    } else if (tab === "outcomes") {
      section =
      panel(
        "Advanced outcomes · off by default",
        s.films
          .filter((f) => f.stage !== "Cancelled")
          .map(outcome)
          .join(""),
      );
    } else {
      section =
        expansionHtml +

      panel(
        "Sandbox · " + esc(s.preset),
        "<p>All amounts in $K (thousands). Unlimited funds cover shortfalls while retaining costs and profits. Auto-casting hires the lowest-fee available team. Changes apply to future decisions.</p>" +
          form(
            "sbMoney",
            field(
              "Add or remove funds ($K, thousands)",
              "amount",
              10000,
              -100000000,
              100000000,
            ),
            "Adjust cash",
          ) +
          details(
            "Custom box office benchmark", () => (
            form(
              "sbBenchmark",
              field("Film title", "title") +
                field(
                  "Release year",
                  "year",
                  s.year,
                  1888,
                  s.year + Math.floor(s.week / 52),
                ) +
                field(
                  "Worldwide ($K, thousands)",
                  "gross",
                  3000000,
                  1,
                  100000000,
                ) +
                field("Domestic ($K, thousands)", "dom", 900000, 0, 100000000),
              "Add benchmark",
            )
)) +
          details(
            "Simulation settings", () => (
            form("sbSettings", settings(s), "Apply settings")
)),
      );
    }
    return tabBar + section;
  }
  return { setup, controls, talent };
}
// Inserts a lazy Sandbox <details> body (built by the same code that used to
// render it inline). Returns true when content was inserted.
export function fillSandboxLazyDetails(details) {
  if (!details || !details.hasAttribute || !details.hasAttribute("data-sb-lazy")) return false;
  if (details.hasAttribute("data-sb-filled")) return false;
  const build = lazyDetails.get(details.getAttribute("data-sb-lazy"));
  if (typeof build !== "function") return false;
  details.setAttribute("data-sb-filled", "1");
  details.insertAdjacentHTML("beforeend", build() ?? "");
  return true;
}

// Full <option> lists for lazily rendered Sandbox selects, in the same order
// the original select() call produced.
export function sandboxLazySelectOptions(s, kind, formId) {
  if (kind === "actors") {
    return [
      ["", "Open"],
      ...s.people.filter((p) => p.role === "Actor").map((p) => [p.id, p.name]),
    ];
  }
  if (kind === "brands") {
    const f = (s.films || []).find((x) => String(x.id) === String(formId));
    return [
      ["keep", "Keep current"],
      ["", "Standalone"],
      ...brandOptions(s, f ? (f.primaryBrand ?? f.brands?.[0]) : null),
    ];
  }
  return null;
}

export function fillSandboxLazySelect(select, s, esc) {
  if (!select || !select.hasAttribute || !select.hasAttribute("data-sb-lazy-select")) return false;
  if (select.hasAttribute("data-sb-filled")) return false;
  const form = select.form || select.closest("form");
  const opts = sandboxLazySelectOptions(s, select.getAttribute("data-sb-lazy-select"), form?.dataset?.id);
  if (!opts) return false;
  const prev = select.value;
  select.innerHTML = opts
    .map((x) => {
      const [id, t] = Array.isArray(x) ? x : [x, x];
      return '<option value="' + esc(id) + '">' + esc(t) + "</option>";
    })
    .join("");
  select.value = prev;
  select.setAttribute("data-sb-filled", "1");
  return true;
}

export function ballotOptions(input) {
  input.form.elements.category.replaceChildren(
    ...categories[input.value].map((t) => new Option(t, t)),
  );
}
