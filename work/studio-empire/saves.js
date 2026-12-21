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
    const word = dict[raw.charCodeAt(i)] ?? last + last[0];
    if (last && dict.length < 0xd800) dict.push(last + word[0]);
    bytes += word;
    last = word;
  }
  const data = new Uint8Array(bytes.length);
  for (let i = 0; i < data.length; i++) data[i] = bytes.charCodeAt(i);
  return new TextDecoder().decode(data);
}
export function load(i) {
  const state = migrate(JSON.parse(unpack(localStorage.getItem(key(i)))));
  if (
    state &&
    ((state.mode === "Sandbox") !== Number(i) >= 4 ||
      !Array.isArray(state.films) ||
      !Array.isArray(state.ledger) ||
      !Array.isArray(state.people))
  )
    throw Error("Invalid save slot");
  return state;
}
export function save(i, s) {
  if ((s.mode === "Sandbox") !== Number(i) >= 4)
    throw Error("Choose a matching save mode");
  localStorage.setItem(key(i), pack(JSON.stringify(s)));
}
export function remove(i) {
  localStorage.removeItem(key(i));
}
