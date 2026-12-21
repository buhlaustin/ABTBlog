// Publication state is independent of the simulator's random stream and private wire.
export const sections = [
  "Box Office",
  "Talent",
  "Productions",
  "Franchises",
  "Awards",
  "Industry Events",
  "Business",
  "Analysis",
];
export const cooldown = {
  structure: 4,
  angle: 6,
  entity: 13,
  similarity: 52,
  window: 64,
};
export const normalize = (text) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
export function similar(a, b) {
  const left = new Set(a.split(" ")),
    right = new Set(b.split(" "));
  let common = 0;
  for (const word of left) if (right.has(word)) common++;
  return common / (left.size + right.size - common) >= 0.78;
}
const hash = (text) =>
  Array.from(text).reduce(
    (n, c) => (Math.imul(n, 31) + c.codePointAt(0)) >>> 0,
    7,
  );
export function restoreArticle(press, row) {
  if (row.angle === "record" && row.score === 96) {
    row.headline =
      "In this simulation · " +
      row.headline.replace("a worldwide opening record", "a first-week high");
    press.titles[hash(normalize(row.headline))] = row.id;
    row.breaking = false;
    row.score = 82;
  }
  sealArticle(row);
}
export function initPress(s) {
  if (s.press) return;
  s.press = {
    items: [],
    sources: {},
    links: {},
    titles: {},
    opening: s.records?.Opening?.value || 0,
  };
  // Only unambiguous public wire entries are safe to promote. Preserve all other
  // legacy messages privately, without inferring missing facts from today's state.
  for (const x of s.archive || []) {
    const m = /^(.+) opens to \$(\d+)k worldwide$/.exec(x.text);
    const retirement = /^(.+) retires$/.exec(x.text);
    if (!m && !retirement) continue;
    const film =
      m &&
      [...s.films, ...s.competition].find(
        (f) =>
          f.title === m[1] &&
          f.release === x.week &&
          f.weekly[0]?.total === +m[2],
      );
    const person =
      retirement && s.people.find((p) => p.retired && p.name === retirement[1]);
    if (!film && !person) continue;
    publish(s, {
      source: film ? "opening/" + film.id : "retire/" + person.id,
      week: x.week,
      section: film ? "Box Office" : "Talent",
      score: 50,
      angle: "archive",
      refs: [film ? "f" + film.id : "p" + person.id],
      manual: !!film?.manual,
      heads: [x.text],
      body: ["From the original industry wire."],
    });
  }
}
// Published rows are immutable. Commands copy indexes and the append-only
// array while retaining previous article snapshots, including on rollback.
export function cloneWorld(state) {
  if (!state.press) return structuredClone(state);
  const { press } = state;
  const copy = structuredClone({ ...state, press: null });
  copy.press = {
    ...press,
    items: press.items.slice(),
    sources: { ...press.sources },
    links: { ...press.links },
    titles: { ...press.titles },
  };
  return copy;
}
export function sealArticle(row) {
  for (const key of ["refs", "related", "body"]) Object.freeze(row[key]);
  return Object.freeze(row);
}
function choose(press, e, week) {
  const recent = press.items.slice(-cooldown.window).reverse();
  const same = recent.find(
    (a) => a.angle === e.angle && a.refs.includes(e.subject ?? e.refs[0]),
  );
  if (same && week - same.week < (e.pause ?? cooldown.entity) && e.score < 85)
    return;
  const comparisons = recent
    .filter((a) => week - a.week <= cooldown.similarity)
    .map((a) => [a, normalize(a.headline)]);
  const options = e.heads.flatMap((headline, i) => {
    if (!headline) return [];
    const fingerprint = normalize(headline);
    if (press.titles[hash(fingerprint)]) return [];
    const template = e.angle + "." + i;
    let weight = 100 + (e.weights?.[i] || 0) + (hash(e.source + headline) % 19);
    for (const [a, prior] of comparisons) {
      const age = week - a.week;

      if (age <= cooldown.structure && a.template === template) weight -= 80;
      if (age <= cooldown.angle && a.angle === e.angle) weight -= 9;
      if (similar(fingerprint, prior)) weight -= 120;
    }
    return [{ headline, template, weight, fingerprint }];
  });
  const best = options.sort((a, b) => b.weight - a.weight)[0];
  if (best && (best.weight > 0 || e.score >= 85)) return best;
}
export function publish(s, e) {
  initPress(s);
  const press = s.press,
    week = e.week ?? s.week;
  if (e.score < 45 || press.sources[e.source]) return;
  const selected = choose(press, e, week);
  if (!selected) return;
  const { headline, template, fingerprint } = selected;
  const refs = [...new Set(e.refs)],
    related = [
      ...new Set(
        refs
          .filter((k) => !k.startsWith("s"))
          .map((k) => press.links[k])
          .filter(Boolean),
      ),
    ].slice(0, 3);
  const id = press.items.length + 1;
  const article = {
    id,
    week,
    year: s.year + Math.floor(week / 52),
    section: e.section,
    score: e.score,
    breaking: e.score >= 95,
    angle: e.angle,
    source: e.source,
    template,
    headline,
    body: e.body.filter(Boolean).slice(0, e.score >= 75 ? 4 : 2),
    refs,
    related,
    manual: !!e.manual,
  };
  press.items.push(sealArticle(article));
  press.sources[e.source] = id;
  press.titles[hash(fingerprint)] = id;
  for (const key of refs) press.links[key] = id;
  return article;
}
export function edition(s, week) {
  const rows = s.press.items;
  let lo = 0,
    hi = rows.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (rows[mid].week < week) lo = mid + 1;
    else hi = mid;
  }
  const result = [];
  for (let i = lo; i < rows.length && rows[i].week === week; i++)
    result.push(rows[i]);
  return result.sort((a, b) => b.score - a.score || b.id - a.id);
}
