import test from "node:test";
import assert from "node:assert/strict";
import { packForTest as newPack, unpackForTest as newUnpack, encode } from "../work/studio-empire/saves.js";
import { create } from "../work/studio-empire/world.js";

// Verbatim copy of pack() and unpack() from origin/main work/studio-empire/saves.js.
const { pack: oldPack, unpack: oldUnpack } = (() => {
function pack(json) {
  if (json.length < 100000) return json;
  const dict = new Map(),
    out = ["~2"];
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
    if (next < 0xd800) {
      dict.set(pair, next++);
    } else {
      dict.clear();
      next = 256;
    }
    code = byte;
  }
  out.push(String.fromCharCode(code));
  return out.join("");
}
function unpack(raw) {
  if (!raw?.startsWith("~")) return raw;
  const resettable = raw.startsWith("~2");
  const start = resettable ? 2 : 1;
  let dict = Array.from({ length: 256 }, (_, i) => String.fromCharCode(i));
  let last = "",
    bytes = "";
  for (let i = start; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code > dict.length || code >= 0xd800 || (!last && code >= 256))
      throw Error("Invalid compressed save");
    const word = dict[code] ?? last + last[0];
    if (last) {
      if (dict.length < 0xd800) {
        dict.push(last + word[0]);
      } else if (resettable) {
        dict = Array.from({ length: 256 }, (_, j) => String.fromCharCode(j));
      }
    }
    bytes += word;
    last = word;
  }
  const data = new Uint8Array(bytes.length);
  for (let i = 0; i < data.length; i++) data[i] = bytes.charCodeAt(i);
  return new TextDecoder("utf-8", { fatal: true }).decode(data);
}
  return { pack, unpack };
})();

function diverseText(length, seed = 0x12345678) {
  let x = seed >>> 0;
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    out[i] = 33 + ((x >>> 8) % 94);
  }
  return Buffer.from(out).toString("latin1");
}

function largeSaveJson() {
  const s = create({ studio: "Compression Test Studio", producer: "Austin", level: "1", cash: "200000", seed: 4242, year: 2026 });
  for (let i = 0; i < 6000; i++) s.ledger.push([i % 2800, "Box office " + (i % 17), 1000 + ((i * 7919) % 50000), i % 40]);
  return JSON.stringify(s);
}

// Legacy v1 LZW ("~" prefix): once the dictionary fills, stop adding entries
// and keep using the existing ones instead of resetting.
function legacyEncode(text) {
  const dict = new Map();
  const out = ["~"];
  let code = -1;
  let next = 256;
  let fullEvents = 0;
  for (const byte of new TextEncoder().encode(text)) {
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
    else fullEvents++;
    code = byte;
  }
  if (code >= 0) out.push(String.fromCharCode(code));
  return { encoded: out.join(""), next, fullEvents };
}

// Count dictionary resets independently of either implementation.
function countResets(text) {
  const dict = new Map();
  let code = -1;
  let next = 256;
  let resets = 0;
  for (const byte of new TextEncoder().encode(text)) {
    if (code < 0) {
      code = byte;
      continue;
    }
    const pair = code * 256 + byte;
    if (dict.has(pair)) {
      code = dict.get(pair);
      continue;
    }
    if (next < 0xd800) dict.set(pair, next++);
    else {
      dict.clear();
      next = 256;
      resets++;
    }
    code = byte;
  }
  return resets;
}

function same(actual, expected, message) {
  if (typeof actual === "string" && typeof expected === "string") {
    if (actual !== expected) {
      let i = 0;
      while (i < actual.length && i < expected.length && actual.charCodeAt(i) === expected.charCodeAt(i)) i++;
      assert.fail(message + ": strings differ at index " + i + " (lengths " + actual.length + " and " + expected.length + ")");
    }
    assert.ok(Buffer.from(actual, "utf16le").equals(Buffer.from(expected, "utf16le")), message);
    return;
  }
  assert.deepEqual(actual, expected, message);
}

const saveJson = largeSaveJson();
const unicode =
  JSON.stringify({
    studio: "Étoile Café — Ångström ñ ü ç",
    cjk: "日本語の映画スタジオ・中文电影公司・한국 영화사",
    emoji: "🎬🎥🍿🌟👩‍🚀🇯🇵",
  }) + "\n" + "Latin: naïve façade Zürich | 漢字ひらがなカタカナ | 🎭🎸 ".repeat(4000);
const resetInput = diverseText(400000);

const inputs = [
  ["large save JSON", saveJson],
  ["non-Latin text", unicode],
  ["dictionary reset", resetInput],
];

test("LZW: new pack output is identical to the original pack", (t) => {
  assert.ok(saveJson.length >= 100000);
  assert.ok(unicode.length >= 100000);
  const resets = countResets(resetInput);
  assert.ok(resets >= 1, "reset input must force at least one dictionary reset");
  t.diagnostic("dictionary resets: " + resets);

  for (const [name, x] of inputs) {
    const before = oldPack(x);
    const after = newPack(x);
    assert.ok(before.startsWith("~2"), name + " should be compressed");
    same(after, before, name + ": packed output differs from original");
  }

  // Every emitted code except the final one adds an entry or triggers a reset.
  // 0xd800 - 256 = 55040 entries are added before the first reset.
  const emittedTransitions = newPack(resetInput).length - 2 - 1;
  assert.ok(emittedTransitions > 0xd800 - 256, "compressed output must cross the dictionary limit");

  for (const short of ["", "abc", "日本語🎬é", "a".repeat(99999)]) {
    same(newPack(short), oldPack(short), "short input");
  }
  const save = JSON.parse(saveJson);
  const encoded = encode(save, true);
  same(encoded, oldPack(encode(save, false)), "encode() compression");
  assert.ok(encoded.startsWith("~2"));
});

test("LZW: old and new pack and unpack are cross-compatible", () => {
  for (const [name, x] of inputs) {
    same(newUnpack(oldPack(x)), x, name + ": new unpack(old pack(x))");
    same(oldUnpack(newPack(x)), x, name + ": old unpack(new pack(x))");
  }
});

test("LZW: legacy non-resettable v1 saves decode identically", () => {
  const small = "Legacy save · 日本語 · 🎬 · café " + "aaaaaaaabbbbbbb".repeat(50);
  for (const [name, x] of [["small legacy", small], ...inputs]) {
    const legacy = legacyEncode(x);
    assert.ok(legacy.encoded.startsWith("~") && !legacy.encoded.startsWith("~2"), name);
    const before = oldUnpack(legacy.encoded);
    const after = newUnpack(legacy.encoded);
    same(after, before, name + ": legacy decoding");
    same(after, x, name + ": legacy round trip");
    if (name === "dictionary reset") {
      assert.equal(legacy.next, 0xd800, "legacy dictionary must reach its maximum size");
      assert.ok(legacy.fullEvents > 0, "legacy encoder must continue after the dictionary is full");
    }
  }
});

function outcome(fn, raw) {
  try {
    return { value: fn(raw) };
  } catch (error) {
    return { error: error.message };
  }
}

test("LZW: malformed compressed input throws the same errors as before", () => {
  const chars = (...codes) => String.fromCharCode(...codes);
  const malformed = [];
  for (const prefix of ["~", "~2"]) {
    malformed.push(
      ["first code >= 256", prefix + chars(256)],
      ["code > dict size", prefix + chars(65, 257)],
      ["code > dict size after growth", prefix + chars(65, 66, 258)],
      ["code == 0xd800", prefix + chars(65, 0xd800)],
      ["first code == 0xd800", prefix + chars(0xd800)],
      ["code in surrogate range", prefix + chars(65, 66, 0xdc00)],
      ["code == 0xffff", prefix + chars(65, 0xffff)],
    );
  }
  for (const [name, raw] of malformed) {
    assert.throws(() => oldUnpack(raw), /Invalid compressed save/, name + " (original)");
    assert.throws(() => newUnpack(raw), /Invalid compressed save/, name + " (new)");
  }

  // Nearby valid cases: the special code equal to the dictionary size,
  // empty payloads, pass-through of uncompressed input, and invalid UTF-8.
  const others = [
    "~2" + chars(65, 256),
    "~" + chars(65, 256),
    "~2",
    "~",
    "",
    "{}",
    null,
    undefined,
    "~2" + chars(0xc3),
  ];
  for (const raw of others) {
    assert.deepEqual(outcome(newUnpack, raw), outcome(oldUnpack, raw), "outcome differs for " + JSON.stringify(raw));
  }

  // Fill the dictionary, trigger a reset, and then reference a code that was
  // valid before the reset but no longer exists.
  const full = new Uint16Array(0xd800 - 256 + 3);
  for (let i = 0; i < full.length - 1; i++) full[i] = 65 + (i % 26);
  full[full.length - 1] = 1000;
  const parts = ["~2"];
  for (let i = 0; i < full.length; i += 8192) parts.push(String.fromCharCode(...full.subarray(i, i + 8192)));
  const resetStream = parts.join("");
  assert.throws(() => oldUnpack(resetStream), /Invalid compressed save/);
  assert.throws(() => newUnpack(resetStream), /Invalid compressed save/);

  // With the legacy non-resettable format the same code remains decodable.
  const legacyStream = "~" + resetStream.slice(2);
  assert.deepEqual(outcome(newUnpack, legacyStream), outcome(oldUnpack, legacyStream));
  assert.equal(outcome(oldUnpack, legacyStream).error, undefined);
});

test("LZW: consecutive calls do not leak reused dictionary state", () => {
  const a = unicode;
  const b = saveJson;
  const c = resetInput;
  const packedA = oldPack(a);
  const packedB = oldPack(b);
  const packedC = oldPack(c);

  same(newUnpack(packedC), c, "first: reset input");
  same(newUnpack(packedA), a, "second: unicode");
  same(newUnpack(packedB), b, "third: save");
  same(newUnpack(legacyEncode(c).encoded), c, "fourth: legacy");
  const shortLegacy = "~" + String.fromCharCode(90, 90, 256);
  same(newUnpack(shortLegacy), oldUnpack(shortLegacy), "fifth: short legacy");
  assert.throws(() => newUnpack("~2" + String.fromCharCode(65, 300)), /Invalid compressed save/);
  same(newUnpack(packedA), a, "after throwing: unicode");

  // Codes that were valid only in a previous, larger dictionary must fail now.
  same(newUnpack(packedC), c, "rebuild large dictionary");
  const stale = "~2" + String.fromCharCode(65, 1000);
  assert.throws(() => oldUnpack(stale), /Invalid compressed save/);
  assert.throws(() => newUnpack(stale), /Invalid compressed save/);

  same(newPack(c), packedC, "pack reset input");
  same(newPack(a), packedA, "pack unicode after reset input");
  same(newPack(b), packedB, "pack save after unicode");
  same(newPack(c), packedC, "pack reset input again");
});
