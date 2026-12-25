// Minimal self-contained PDF 1.4 writer for the Life & Career Retrospective.
// Uses the standard Helvetica fonts (no embedding, no external dependencies),
// wraps text, and paginates automatically.
import {
  buildRetrospective,
  careerNumbers,
  filterRetrospectiveEvents,
  groupByYear,
} from "./retrospective.js";

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN_X = 56;
const MARGIN_TOP = 60;
const MARGIN_BOTTOM = 56;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

// Helvetica AFM widths (per 1000 units) for ASCII 32..126.
const HELV = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const HELV_BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];

const REPLACEMENTS = {
  "\u2013": "-", "\u2014": "-", "\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"',
  "\u2022": "-", "\u00b7": "\u00b7", "\u2026": "...", "\u2192": "->", "\u2190": "<-", "\u00a0": " ",
  "\u2605": "*", "\u2606": "*", "\u2713": "*",
};

// Map text to WinAnsi-safe characters; drop anything the standard fonts can't show.
export function pdfSafeText(text) {
  let out = "";
  for (const ch of String(text ?? "").normalize("NFC")) {
    if (REPLACEMENTS[ch] != null) {
      out += REPLACEMENTS[ch];
      continue;
    }
    const code = ch.codePointAt(0);
    if (code >= 32 && code <= 126) out += ch;
    else if (code >= 160 && code <= 255) out += ch;
    else if (/\p{L}/u.test(ch)) {
      const stripped = ch.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
      out += /^[\x20-\x7e]+$/.test(stripped) ? stripped : "?";
    }
  }
  return out;
}

function charWidth(code, bold) {
  const table = bold ? HELV_BOLD : HELV;
  if (code >= 32 && code <= 126) return table[code - 32];
  if (code === 0xb7) return 278;
  return bold ? 611 : 556;
}

export function textWidth(text, size, bold = false) {
  let w = 0;
  for (const ch of pdfSafeText(text)) w += charWidth(ch.charCodeAt(0), bold);
  return (w * size) / 1000;
}

export function wrapText(text, size, bold, maxWidth) {
  const words = pdfSafeText(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (let word of words) {
    // Break single words longer than the line.
    while (textWidth(word, size, bold) > maxWidth && word.length > 1) {
      let cut = word.length - 1;
      while (cut > 1 && textWidth(word.slice(0, cut), size, bold) > maxWidth) cut--;
      if (line) {
        lines.push(line);
        line = "";
      }
      lines.push(word.slice(0, cut));
      word = word.slice(cut);
    }
    const candidate = line ? line + " " + word : word;
    if (textWidth(candidate, size, bold) <= maxWidth) line = candidate;
    else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function pdfString(text) {
  let out = "";
  for (const ch of pdfSafeText(text)) {
    const code = ch.charCodeAt(0);
    if (ch === "(" || ch === ")" || ch === "\\") out += "\\" + ch;
    else if (code > 126) out += "\\" + code.toString(8).padStart(3, "0");
    else out += ch;
  }
  return "(" + out + ")";
}

class Doc {
  constructor() {
    this.pages = [];
    this.newPage();
  }
  newPage() {
    this.ops = [];
    this.pages.push(this.ops);
    this.y = PAGE_H - MARGIN_TOP;
  }
  ensure(height) {
    if (this.y - height < MARGIN_BOTTOM) this.newPage();
  }
  text(str, x, y, size, bold, color) {
    const [r, g, b] = color || [0.1, 0.1, 0.12];
    this.ops.push(
      "BT " + r + " " + g + " " + b + " rg /" + (bold ? "F2" : "F1") + " " + size + " Tf " + x.toFixed(2) + " " + y.toFixed(2) + " Td " + pdfString(str) + " Tj ET",
    );
  }
  line(x1, y1, x2, y2, color = [0.75, 0.62, 0.25]) {
    this.ops.push(color.join(" ") + " RG 0.8 w " + x1.toFixed(2) + " " + y1.toFixed(2) + " m " + x2.toFixed(2) + " " + y2.toFixed(2) + " l S");
  }
  paragraph(str, { size = 10.5, bold = false, indent = 0, color, gap = 3, hanging = 0 } = {}) {
    const lines = wrapText(str, size, bold, CONTENT_W - indent);
    const lh = size * 1.35;
    lines.forEach((ln, i) => {
      this.ensure(lh);
      this.text(ln, MARGIN_X + indent + (i ? hanging : 0), this.y - size, size, bold, color);
      this.y -= lh;
    });
    this.y -= gap;
  }
  heading(str) {
    this.ensure(40);
    this.y -= 8;
    this.paragraph(str, { size: 14, bold: true, color: [0.45, 0.34, 0.08], gap: 2 });
    this.line(MARGIN_X, this.y + 2, PAGE_W - MARGIN_X, this.y + 2);
    this.y -= 8;
  }
}

function latin1Bytes(str) {
  const bytes = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i) & 0xff;
  return bytes;
}

export function assemblePdf(pageStreams, info = {}) {
  const objects = [];
  const pageCount = pageStreams.length;
  const fontRegular = 3 + pageCount * 2;
  const fontBold = fontRegular + 1;
  const infoObj = fontBold + 1;
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  const kids = pageStreams.map((_, i) => 3 + i * 2 + " 0 R").join(" ");
  objects[2] = "<< /Type /Pages /Kids [" + kids + "] /Count " + pageCount + " >>";
  pageStreams.forEach((stream, i) => {
    const pageId = 3 + i * 2;
    objects[pageId] =
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + PAGE_W + " " + PAGE_H + "] /Resources << /Font << /F1 " + fontRegular + " 0 R /F2 " + fontBold + " 0 R >> >> /Contents " + (pageId + 1) + " 0 R >>";
    objects[pageId + 1] = "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream";
  });
  objects[fontRegular] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objects[fontBold] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  objects[infoObj] = "<< /Title " + pdfString(info.title || "Life & Career Retrospective") + " /Creator (Studio Empire) >>";

  let out = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const offsets = [];
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = out.length;
    out += i + " 0 obj\n" + objects[i] + "\nendobj\n";
  }
  const xref = out.length;
  out += "xref\n0 " + objects.length + "\n0000000000 65535 f \n";
  for (let i = 1; i < objects.length; i++) out += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
  out += "trailer\n<< /Size " + objects.length + " /Root 1 0 R /Info " + infoObj + " 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
  return latin1Bytes(out);
}

const BADGE_COLORS = {
  personal: [0.55, 0.25, 0.55],
  corporate: [0.15, 0.35, 0.6],
  film: [0.6, 0.4, 0.05],
  awards: [0.55, 0.45, 0.05],
  finance: [0.1, 0.45, 0.3],
};

export function buildBiographyPdf(s, { order = "oldest", filter = "all" } = {}) {
  const r = buildRetrospective(s);
  const h = r.header;
  const doc = new Doc();

  doc.paragraph("LIFE & CAREER RETROSPECTIVE", { size: 11, bold: true, color: [0.55, 0.42, 0.1], gap: 2 });
  doc.paragraph(h.founder, { size: 26, bold: true, gap: 0 });
  doc.paragraph(h.studio + "  |  " + h.startYear + " - " + h.currentYear, { size: 12, color: [0.35, 0.35, 0.4], gap: 6 });
  doc.line(MARGIN_X, doc.y + 2, PAGE_W - MARGIN_X, doc.y + 2);
  doc.y -= 6;

  doc.heading("Career in Numbers");
  const rows = careerNumbers(h);
  const colW = CONTENT_W / 2;
  for (let i = 0; i < rows.length; i += 2) {
    const pair = rows.slice(i, i + 2);
    const wrapped = pair.map(([, v]) => wrapText(v, 10.5, true, colW - 8));
    const height = 13 + Math.max(...wrapped.map((w) => w.length)) * 14 + 6;
    doc.ensure(height);
    pair.forEach(([k], j) => {
      const x = MARGIN_X + j * colW;
      doc.text(k.toUpperCase(), x, doc.y - 9, 8, true, [0.45, 0.45, 0.5]);
      wrapped[j].forEach((ln, li) => doc.text(ln, x, doc.y - 23 - li * 14, 10.5, true));
    });
    doc.y -= height;
  }

  doc.heading("Biography");
  doc.paragraph(h.narrative, { size: 11, gap: 4 });

  doc.heading("Timeline" + (order === "newest" ? " (Newest First)" : ""));
  const groups = groupByYear(filterRetrospectiveEvents(r.events, filter), order);
  if (!groups.length) doc.paragraph("No entries yet.");
  for (const g of groups) {
    doc.ensure(48);
    doc.paragraph(String(g.year), { size: 13, bold: true, color: [0.45, 0.34, 0.08], gap: 3 });
    for (const e of g.events) {
      const badge = "[" + e.categoryLabel + "]";
      const bw = textWidth(badge, 9, true) + 8;
      const titleLines = wrapText(e.title, 10.5, true, CONTENT_W - bw - 4);
      const detailLines = e.detail ? wrapText(e.date + "  |  " + e.detail, 9.5, false, CONTENT_W - bw - 4) : wrapText(e.date, 9.5, false, CONTENT_W - bw - 4);
      const blockH = titleLines.length * 14 + detailLines.length * 12.5 + 6;
      // Keep short entries together; very long entries may flow across pages.
      if (blockH < 200) doc.ensure(blockH);
      doc.ensure(16);
      doc.text(badge, MARGIN_X, doc.y - 10, 9, true, BADGE_COLORS[e.category] || [0.2, 0.2, 0.2]);
      const x = MARGIN_X + bw + 4;
      titleLines.forEach((ln) => {
        doc.ensure(14);
        doc.text(ln, x, doc.y - 10.5, 10.5, true);
        doc.y -= 14;
      });
      detailLines.forEach((ln) => {
        doc.ensure(12.5);
        doc.text(ln, x, doc.y - 9.5, 9.5, false, [0.35, 0.35, 0.4]);
        doc.y -= 12.5;
      });
      doc.y -= 6;
    }
    doc.y -= 4;
  }

  // Footer with page numbers.
  const streams = doc.pages.map((ops, i) => {
    const label = pdfSafeText(h.studio + " - Life & Career Retrospective") ;
    const footer =
      "0.6 0.6 0.65 rg BT /F1 8 Tf " + MARGIN_X + " 32 Td " + pdfString(label) + " Tj ET " +
      "BT /F1 8 Tf " + (PAGE_W - MARGIN_X - 50).toFixed(2) + " 32 Td " + pdfString("Page " + (i + 1) + " of " + doc.pages.length) + " Tj ET";
    return ops.join("\n") + "\n" + footer;
  });
  return assemblePdf(streams, { title: h.founder + " - " + h.studio + " - Life & Career Retrospective" });
}
