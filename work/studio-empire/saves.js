import { restoreArticle, sections } from "./editor.js";
import { migrate } from "./calendar.js";
// Preserve the original slot addresses so v1 users can upgrade in place.
const key = (i) => "studio-empire:v1:" + i;
// LZW over UTF-8 bytes. Stop before the surrogate range to keep storage
// and browser string round trips lossless, even for non-Latin titles.
function pack(json) {
  if (json.length < 100000) return json;
  const dict = new Map(),
    out = ["~"];
  let code = -1,
    next = 256;
  for (const byte of new TextEncoder().encode(json)) {
    if (code < 0) {
      code = byte;
      continue;
    }
    const pair = code * 256 + byte;
    if (dict.has(pair)) {
      code = dict.get(pair);
      continue;
    }
    out.push(String.fromCharCode(code));
    if (next < 0xd800) dict.set(pair, next++);
    code = byte;
  }
  out.push(String.fromCharCode(code));
  return out.join("");
}
function unpack(raw) {
  if (!raw?.startsWith("~")) return raw;
  const dict = Array.from({ length: 256 }, (_, i) => String.fromCharCode(i));
  let last = "",
    bytes = "";
  for (let i = 1; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code > dict.length || code >= 0xd800 || (!last && code >= 256))
      throw Error("Invalid compressed save");
    const word = dict[code] ?? last + last[0];
    if (last && dict.length < 0xd800) dict.push(last + word[0]);
    bytes += word;
    last = word;
  }
  const data = new Uint8Array(bytes.length);
  for (let i = 0; i < data.length; i++) data[i] = bytes.charCodeAt(i);
  return new TextDecoder("utf-8", { fatal: true }).decode(data);
}

// Reject incomplete snapshots before the UI can make them the active world.
const collections = [
  "people",
  "films",
  "ledger",
  "competition",
  "companies",
  "brands",
  "news",
  "archive",
  "demand",
  "market",
  "plans",
  "characters",
  "canon",
  "ceremonies",
  "markets",
  "presentations",
  "milestones",
];
function valid(s, i) {
  if (
    !["ips", "networks", "staff", "reports"].every((k) =>
      Array.isArray(s?.empire?.[k]),
    ) ||
    (s.empire.service &&
      (!Array.isArray(s.empire.service.leases) ||
        !Array.isArray(s.empire.service.history) ||
        !Number.isSafeInteger(s.empire.service.subs))) ||
    !Array.isArray(s?.press?.items) ||
    !s.press.sources ||
    !s.press.links ||
    !s.press.titles ||
    !s.press.items.every(
      (a, index) =>
        a?.id === index + 1 &&
        s.press.sources[a.source] === a.id &&
        Number.isSafeInteger(a.week) &&
        a.week <= s.week &&
        a.week >= (s.press.items[index - 1]?.week ?? 0) &&
        sections.includes(a.section) &&
        typeof a.headline === "string" &&
        Array.isArray(a.body) &&
        Array.isArray(a.refs) &&
        Array.isArray(a.related),
    )
  )
    return false;
  if (!s || s.mode !== (i >= 4 ? "Sandbox" : "Career") || !!s.rules !== i >= 4)
    return false;
  if (!collections.every((k) => Array.isArray(s[k])) || !s.records || !s.ties)
    return false;
  if (
    ![s.week, s.year, s.cash, s.seed, s.seq].every(Number.isSafeInteger) ||
    !s.people.length
  )
    return false;
  if (
    !s.people.every(
      (p, index) =>
        p.id === index && Array.isArray(p.credits) && Array.isArray(p.awards),
    )
  )
    return false;
  return s.films.every(
    (f) =>
      Array.isArray(f.brands) &&
      f.brands.every((id) => s.brands[id]) &&
      Array.isArray(f.history) &&
      Array.isArray(f.weekly) &&
      Array.isArray(f.contracts) &&
      (f.writer == null || s.people[f.writer]) &&
      (!f.cast || f.cast.every((id) => s.people[id])),
  );
}
export function load(i) {
  const raw = localStorage.getItem(key(i));
  if (raw === null) return null;
  const state = migrate(JSON.parse(unpack(raw)));
  if (!valid(state, i)) throw Error("Invalid save slot");
  for (const row of state.press.items) restoreArticle(state.press, row);
  return state;
}
export class SaveConflict extends Error {}
export function save(i, s, expected) {
  if ((s.mode === "Sandbox") !== i >= 4)
    throw Error("Choose a matching save mode");
  const raw = pack(JSON.stringify(s));
  // Use the actual serialized snapshot, including edits made within one week.
  if (expected !== undefined && localStorage.getItem(key(i)) !== expected)
    throw new SaveConflict(
      "Autosave changed in another tab. Use a manual slot to keep this version.",
    );
  localStorage.setItem(key(i), raw);
  return raw;
}
export function remove(i) {
  localStorage.removeItem(key(i));
}
