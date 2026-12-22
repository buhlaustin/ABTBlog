// Presentation only. Every internal Studio Empire amount stays in thousands of
// dollars; these helpers only change how amounts are displayed or labelled.
const UNITS = [
  [1e3, "K", 1],
  [1e6, "M", 2],
  [1e9, "B", 3],
  [1e12, "T", 3],
];
const trim = (text) =>
  text.includes(".") ? text.replace(/0+$/, "").replace(/\.$/, "") : text;

// Adaptive display: 500 -> $500K, 1500 -> $1.5M, 50000 -> $50M,
// 2923706 -> $2.924B. Rounding that reaches 1000 of a unit promotes it
// (999.95 -> $1M, 999999 -> $1B).
export function money(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "$0";
  const dollars = Math.abs(v) * 1000;
  if (Math.round(dollars) === 0) return "$0";
  const sign = v < 0 ? "-" : "";
  if (dollars < 1000) return sign + "$" + Math.round(dollars);
  let i = 0;
  while (i + 1 < UNITS.length && dollars >= UNITS[i + 1][0]) i++;
  for (;;) {
    const [size, suffix, digits] = UNITS[i];
    const text = trim((dollars / size).toFixed(digits));
    if (Number(text) >= 1000 && i + 1 < UNITS.length) {
      i++;
      continue;
    }
    return sign + "$" + text + suffix;
  }
}

// Exact dollars for detailed ledger entries: 50000 -> $50,000,000.
export function exact(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "$0";
  const dollars = Math.round(v * 1000);
  if (dollars === 0) return "$0";
  return (
    (dollars < 0 ? "-" : "") + "$" + Math.abs(dollars).toLocaleString("en-US")
  );
}

// Live preview under monetary inputs, which are entered in thousands.
export function previewAmount(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return "";
  const parts = text.split(",").map((x) => x.trim());
  const out = [];
  for (const part of parts) {
    if (!part) continue;
    const v = Number(part);
    if (!Number.isFinite(v))
      return "Enter thousands of dollars, e.g. 1500 = $1.5M";
    out.push(exact(v) + (Math.abs(v) >= 1 ? " · " + money(v) : ""));
  }
  return out.length ? "= " + out.join(", ") : "";
}

const MONEY_LABEL = /\(\$K, thousands\)|in \$K \(thousands\)/;
export function isMoneyInput(input) {
  if (!input || input.tagName !== "INPUT") return false;
  if (input.dataset?.money != null) return true;
  const label = input.closest?.("label");
  return !!label && MONEY_LABEL.test(label.textContent || "");
}
function output(input) {
  let el = input.nextElementSibling;
  if (!el || !el.classList?.contains("money-preview")) {
    el = input.ownerDocument.createElement("small");
    el.className = "money-preview";
    input.insertAdjacentElement("afterend", el);
  }
  return el;
}
export function updatePreview(input) {
  if (!isMoneyInput(input)) return false;
  output(input).textContent = previewAmount(input.value);
  return true;
}
export function decorateInputs(root) {
  for (const input of root.querySelectorAll("input"))
    if (isMoneyInput(input)) updatePreview(input);
}

// Box office and record boards share the adaptive formatter.
export const dollars = money;
