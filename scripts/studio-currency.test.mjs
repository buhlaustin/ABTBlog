import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { money, exact, previewAmount } from "../work/studio-empire/currency.js";
import { dollars } from "../work/studio-empire/currency.js";
import { money as pressMoney } from "../work/studio-empire/coverage.js";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { save, load } from "../work/studio-empire/saves.js";

const dir = new URL("../work/studio-empire/", import.meta.url);
const source = (f) => readFileSync(new URL(f, dir), "utf8");

test("adaptive formatter matches the currency specification", () => {
  assert.equal(money(500), "$500K");
  assert.equal(money(1500), "$1.5M");
  assert.equal(money(50000), "$50M");
  assert.equal(money(250000), "$250M");
  assert.equal(money(2923706), "$2.924B");
});

test("adaptive formatter handles zero, negatives, rounding and large amounts", () => {
  assert.equal(money(0), "$0");
  assert.equal(money(-0), "$0");
  assert.equal(money(-0.0001), "$0");
  assert.equal(money(0.0001), "$0");
  assert.equal(money(-500), "-$500K");
  assert.equal(money(-1500), "-$1.5M");
  assert.equal(money(-50000), "-$50M");
  assert.equal(money(-2923706), "-$2.924B");
  // Sub-thousand amounts show whole dollars rather than $0K.
  assert.equal(money(0.4), "$400");
  assert.equal(money(-0.4), "-$400");
  assert.equal(money(1), "$1K");
  assert.equal(money(12.5), "$12.5K");
  assert.equal(money(999), "$999K");
  assert.equal(money(999.4), "$999.4K");
  // Boundary promotion after rounding.
  assert.equal(money(999.95), "$1M");
  assert.equal(money(-999.95), "-$1M");
  assert.equal(money(999.949), "$999.9K");
  assert.equal(money(9999.99), "$10M");
  assert.equal(money(99999), "$100M");
  assert.equal(money(99990), "$99.99M");
  assert.equal(money(999999), "$1B");
  assert.equal(money(999999.4), "$1B");
  assert.equal(money(999999999), "$1T");
  // Trailing decimals are trimmed.
  assert.equal(money(2000), "$2M");
  assert.equal(money(1000000), "$1B");
  assert.equal(money(1234567), "$1.235B");
  // Billions and trillions.
  assert.equal(money(2500000), "$2.5B");
  assert.equal(money(1234567890), "$1.235T");
  assert.equal(money(2500000000), "$2.5T");
  assert.equal(money(1234567890123), "$1234.568T");
  for (const n of [0, -0, 1, -1, 999.95, -50000, 2923706, 1e12]) {
    assert.doesNotMatch(money(n), /-\$0$|k|-0/);
    assert.doesNotMatch(money(n), /\.0+[KMBT]$/);
  }
  assert.equal(money(NaN), "$0");
  assert.equal(money(undefined), "$0");
});

test("exact ledger formatting shows full dollar amounts", () => {
  assert.equal(exact(50000), "$50,000,000");
  assert.equal(exact(1500), "$1,500,000");
  assert.equal(exact(-1500), "-$1,500,000");
  assert.equal(exact(500), "$500,000");
  assert.equal(exact(0), "$0");
  assert.equal(exact(-0), "$0");
  assert.equal(exact(2923706), "$2,923,706,000");
  assert.equal(exact(0.25), "$250");
});

test("input preview translates thousands into dollars", () => {
  assert.equal(previewAmount("500"), "= $500,000 · $500K");
  assert.equal(previewAmount("1500"), "= $1,500,000 · $1.5M");
  assert.equal(previewAmount("50000"), "= $50,000,000 · $50M");
  assert.equal(previewAmount("-2500"), "= -$2,500,000 · -$2.5M");
  assert.equal(previewAmount("0"), "= $0");
  assert.equal(
    previewAmount("800,500,300"),
    "= $800,000 · $800K, $500,000 · $500K, $300,000 · $300K",
  );
  assert.equal(previewAmount(""), "");
  assert.match(previewAmount("abc"), /thousands of dollars/);
});

test("box office boards and press share the adaptive formatter", () => {
  for (const n of [500, 1500, 50000, 250000, 2923706, -1500, 0]) {
    assert.equal(dollars(n), money(n));
    assert.equal(pressMoney(n), money(n));
  }
});

test("no stray $k formatting remains anywhere in Studio Empire", () => {
  const files = readdirSync(dir).filter((f) => /\.(js|html|css)$/.test(f));
  assert.ok(files.includes("currency.js"));
  for (const f of files) {
    const text = source(f);
    assert.doesNotMatch(text, /\(\$k\)|in \$k|\$\d+(\.\d+)?[km]\b/, f);
    if (f !== "empire-ui.js") assert.doesNotMatch(text, /\+ "k"/, f);
    assert.doesNotMatch(text, /"k worldwide"/, f);
  }
  const ui = source("ui.js");
  assert.doesNotMatch(ui, /const money = /);
  assert.match(ui, /from "\.\/currency\.js"/);
  // Only the detailed Finances → Overview ledger renders exact dollars.
  assert.equal((ui.match(/exact\(n\)/g) || []).length, 0);
  const corpUi = source("corporate-ui.js");
  assert.equal((corpUi.match(/exactFn\(n\)|exact\(n\)/g) || []).length, 1);
  const ledger = corpUi.slice(corpUi.indexOf('panel(\n    "Ledger"'));
  assert.match(ledger.slice(0, 500), /exactFn\(n\)|exact\(n\)/);
});

test("monetary inputs are labelled in $K and previewed", () => {
  const labels = [];
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".js")))
    for (const m of source(f).matchAll(/\(\$K, thousands\)/g)) labels.push(f);
  assert.ok(
    labels.length >= 30,
    "expected every money input label, got " + labels.length,
  );
  assert.match(source("ui.js"), /decorateInputs\(app\)/);
  assert.match(source("ui.js"), /updatePreview\(e\.target\)/);
});

test("formatting is presentation only: accounting and saves are unchanged", async () => {
  let s = create(
    { studio: "Quartz", producer: "Rae", year: 2000, cash: 50000, level: 1 },
    345,
  );
  assert.equal(s.cash, 50000);
  s = command(s, "borrow", { amount: 1500 });
  assert.equal(s.cash, 51500);
  assert.equal(s.debt, 1500);
  for (let i = 0; i < 6; i++) s = command(s, "advance", { weeks: 4 });
  assert.ok(s.ledger.every(([, , n]) => Number.isSafeInteger(n)));
  const slots = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k) => slots.get(k) ?? null,
      setItem: (k, v) => slots.set(k, v),
      removeItem: (k) => slots.delete(k),
    },
  });
  const before = JSON.stringify(s);
  await save(1, s);
  const restored = await load(1);
  assert.equal(JSON.stringify(restored), before);
  assert.equal(restored.cash, s.cash);
  assert.deepEqual(restored.ledger, s.ledger);
  // Old news text stored in saves is left untouched.
  assert.ok(!("currency" in restored));
});
