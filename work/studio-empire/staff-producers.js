import { check, news } from "./world.js";
import { isSoldStudioFilm } from "./sold-film.js";
import {
  initExecSuite,
  activeExecutives,
  managedExecutiveSeat,
} from "./executives-p4c.js";

export const STAFF_PRODUCER_CREDITS = ["Executive Producer", "Co-Producer"];
export const STAFF_PRODUCER_ASSIST_CAP = 4;

export function staffFieldKey(roleId) {
  return encodeURIComponent(String(roleId || ""));
}

export function filmStaffProducers(f) {
  if (!f) return [];
  if (!Array.isArray(f.staffProducers)) return [];
  return f.staffProducers.filter(
    (row) =>
      row &&
      row.roleId &&
      STAFF_PRODUCER_CREDITS.includes(row.credit),
  );
}

export function migrateStaffProducers(s) {
  if (!s) return s;
  for (const f of s.films || []) {
    if (!f) continue;
    if (!Array.isArray(f.staffProducers)) f.staffProducers = [];
  }
  const ex = s.execSuite;
  if (!ex) return s;
  const seats = [
    ...Object.values(ex.seats || {}),
    ...Object.values(ex.subsidiarySeats || {}),
  ];
  for (const seat of seats) {
    if (seat && !Array.isArray(seat.filmCredits)) seat.filmCredits = [];
  }
  return s;
}

function seatIsEligible(seat) {
  if (!seat || seat.status === "Departed") return false;
  if (seat.holderType === "player") return false;
  if (seat.role === "President") return false;
  return Boolean(seat.name);
}

export function eligibleStaffProducers(s) {
  initExecSuite(s);
  return activeExecutives(s)
    .filter(seatIsEligible)
    .map((seat) => ({
      roleId: seat.role,
      name: seat.name,
      title: seat.title || seat.role,
      skill: Number(seat.skill) || 0,
    }));
}

function creditOf(value) {
  return value === "Co-Producer" ? "Co-Producer" : "Executive Producer";
}

export function parseStaffProducers(s, d = {}) {
  const eligible = eligibleStaffProducers(s);
  const byKey = new Map(eligible.map((row) => [staffFieldKey(row.roleId), row]));
  const attached = [];
  const seen = new Set();
  for (const [key, row] of byKey) {
    const on =
      d["staff_" + key] === "1" ||
      d["staff_" + key] === 1 ||
      d["staff_" + key] === true ||
      d["staff_" + key] === "on" ||
      d["staffAttach_" + key];
    if (!on) continue;
    if (seen.has(row.roleId)) continue;
    seen.add(row.roleId);
    attached.push({
      roleId: row.roleId,
      name: row.name,
      title: row.title,
      credit: creditOf(d["staffCredit_" + key]),
    });
  }
  if (Array.isArray(d.staffProducers)) {
    for (const raw of d.staffProducers) {
      const roleId = raw?.roleId || raw;
      const match = eligible.find((row) => row.roleId === roleId);
      if (!match || seen.has(match.roleId)) continue;
      seen.add(match.roleId);
      attached.push({
        roleId: match.roleId,
        name: match.name,
        title: match.title,
        credit: creditOf(raw?.credit),
      });
    }
  }
  return attached;
}

function formHasStaffPicker(d = {}) {
  if (d.staffProducersForm === "1" || d.staffProducersForm === 1 || d.staffProducersForm === true) return true;
  if (Array.isArray(d.staffProducers)) return true;
  return Object.keys(d).some((k) => k.startsWith("staff_") || k.startsWith("staffCredit_") || k.startsWith("staffAttach_"));
}

export function setFilmStaffProducers(s, f, rows) {
  check(f && f.company == null, "Choose one of your studio's productions");
  check(
    !isSoldStudioFilm(f) && !["Library", "Cancelled"].includes(f.stage),
    "Cannot change staff producer credits after release",
  );
  const eligible = eligibleStaffProducers(s);
  const next = [];
  const seen = new Set();
  for (const raw of rows || []) {
    const match = eligible.find((row) => row.roleId === raw.roleId);
    check(match, "Choose a hired studio executive");
    if (seen.has(match.roleId)) continue;
    seen.add(match.roleId);
    next.push({
      roleId: match.roleId,
      name: match.name,
      title: match.title,
      credit: creditOf(raw.credit),
    });
  }
  f.staffProducers = next;
  maybeApplyStaffProducerAssist(s, f);
  return next;
}

export function applyStaffProducersFromForm(s, f, d = {}) {
  if (!formHasStaffPicker(d)) {
    if (!Array.isArray(f.staffProducers)) f.staffProducers = [];
    return filmStaffProducers(f);
  }
  return setFilmStaffProducers(s, f, parseStaffProducers(s, d));
}

export function staffProducerAssist(s, f) {
  const rows = filmStaffProducers(f);
  if (!rows.length) return 0;
  let total = 0;
  rows.forEach((row, i) => {
    const seat = managedExecutiveSeat(s, row.roleId);
    const skill = Number(seat?.skill ?? 70);
    const raw = Math.max(0, (skill - 58) * 0.07);
    const weight = i === 0 ? 1 : i === 1 ? 0.5 : 0.28;
    const creditMult = row.credit === "Executive Producer" ? 1 : 0.85;
    total += raw * weight * creditMult;
  });
  return Math.min(STAFF_PRODUCER_ASSIST_CAP, Math.max(0, Math.round(total)));
}

export function maybeApplyStaffProducerAssist(s, f) {
  if (!f || f.staffProdBonusApplied) return 0;
  if (f.cut == null) return 0;
  const bonus = staffProducerAssist(s, f);
  f.staffProdBonusApplied = true;
  f.staffProdBonus = bonus;
  if (bonus) {
    f.cut += bonus;
    if (typeof f.quality === "number") f.quality = Math.min(100, f.quality + bonus);
  }
  return bonus;
}

export function recordStaffProducerCredits(s, f) {
  if (!f) return;
  for (const row of filmStaffProducers(f)) {
    const seat = managedExecutiveSeat(s, row.roleId);
    if (!seat) continue;
    if (!Array.isArray(seat.filmCredits)) seat.filmCredits = [];
    if (!seat.filmCredits.some((c) => c && (c.filmId === f.id || c.title === f.title))) {
      seat.filmCredits.push({
        filmId: f.id,
        title: f.title,
        credit: row.credit,
        week: s.week || 0,
      });
    }
    if (!Array.isArray(seat.history)) seat.history = [];
    const line = row.credit + " · " + f.title;
    if (!seat.history.includes(line)) seat.history.push(line);
  }
}

export function coProducerCount(f) {
  return (f?.producer != null ? 1 : 0) + filmStaffProducers(f).length;
}

export function staffProducersAction(s, f, action, d = {}) {
  if (action !== "setStaffProducers") return false;
  const rawId = d.filmId ?? d.id;
  const target =
    f ||
    (rawId !== "" && rawId != null
      ? s.films.find((x) => x.id === +rawId)
      : null);
  check(target, "Select a production");
  const rows = parseStaffProducers(s, d);
  setFilmStaffProducers(s, target, rows);
  news(
    s,
    (rows.length
      ? rows.map((r) => r.name + " (" + r.credit + ")").join(", ")
      : "No staff co-producers") +
      " on " +
      target.title,
  );
  return true;
}

function escHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
}

export function staffProducerPickerHtml(s, f, h = {}) {
  const esc = h.esc || escHtml;
  const attached = new Map(filmStaffProducers(f).map((row) => [row.roleId, row]));
  const eligible = eligibleStaffProducers(s);
  const rows = eligible.length
    ? eligible
        .map((row) => {
          const key = staffFieldKey(row.roleId);
          const current = attached.get(row.roleId);
          const credit = current?.credit || "Executive Producer";
          return (
            '<div class="staff-prod-row">' +
            '<label class="staff-prod-check"><input type="checkbox" name="staff_' +
            esc(key) +
            '" value="1"' +
            (current ? " checked" : "") +
            "> " +
            esc(row.name) +
            " · " +
            esc(row.title) +
            "</label>" +
            '<label class="staff-prod-credit">Credit<select name="staffCredit_' +
            esc(key) +
            '">' +
            STAFF_PRODUCER_CREDITS.map(
              (c) =>
                '<option value="' +
                c +
                '"' +
                (c === credit ? " selected" : "") +
                ">" +
                c +
                "</option>",
            ).join("") +
            "</select></label></div>"
          );
        })
        .join("")
    : '<p class="staff-prod-empty">Hire a studio executive to add an optional co-producer.</p>';
  return (
    '<details class="staff-prod-picker"' +
    (attached.size ? " open" : "") +
    ">" +
    "<summary>Staff Co-Producers / Executive Producers (optional)</summary>" +
    '<input type="hidden" name="staffProducersForm" value="1">' +
    '<p class="staff-prod-note">Attach hired executives without changing your own credit or the freelance producer.</p>' +
    rows +
    "</details>"
  );
}

export function staffProducersFilmPanel(s, f, h) {
  if (!f || f.company != null || isSoldStudioFilm(f) || ["Library", "Cancelled"].includes(f.stage)) return "";
  return h.panel(
    "Staff Co-Producers / Executive Producers",
    h.form(
      "setStaffProducers",
      '<input type="hidden" name="id" value="' + f.id + '">' + staffProducerPickerHtml(s, f, h),
      "Update staff producers",
      f.id,
    ),
  );
}

export function staffProducerCreditsHtml(f, h = {}) {
  const esc = h.esc || escHtml;
  const rows = filmStaffProducers(f);
  if (!rows.length) return "";
  return (
    '<div class="film-credit-card film-credit-staff"><small>Staff producers</small>' +
    '<ul class="film-staff-prod-list">' +
    rows
      .map(
        (row) =>
          "<li><span class=\"film-cast-name\">" +
          esc(row.name) +
          '</span><span class="film-role-badge">' +
          esc(row.title || row.roleId) +
          '</span><span class="film-role-badge">' +
          esc(row.credit) +
          "</span></li>",
      )
      .join("") +
    "</ul></div>"
  );
}
