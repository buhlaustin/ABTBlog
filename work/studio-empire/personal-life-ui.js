// Personal Life UI: optional sub-tab under Personal Career, beside Lifestyle & Spending.
import {
  PERSONAL_LIFE_CATEGORIES,
  personalLifeJournalSummary,
} from "./personal-life.js";
import { personalMoney } from "./personal-wealth.js";
import { date } from "./world.js";

const escHtml = (x) =>
  String(x ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

export function personalLifeJournalPanel(s, h) {
  const p = personalLifeJournalSummary(s);

  const kpis = h.stats([
    ["Personal Cash (Liquid)", personalMoney(p.cash)],
    ["Milestones Completed", String(p.milestones)],
    ["Experiences Enjoyed", String(p.experiences)],
    ["Spent on Personal Life", personalMoney(p.spent)],
    ["Education Credentials", p.credentials.length ? p.credentials.map(escHtml).join(", ") : "None yet"],
  ]);

  const categories = PERSONAL_LIFE_CATEGORIES.map(([cat, label]) => {
    const cards = p.statuses
      .filter((st) => st.spec.category === cat)
      .map((st) => {
        const a = st.spec;
        const badge = st.completed
          ? ' <span class="badge-gold">Completed</span>'
          : st.count > 0
            ? ' <span class="badge-muted">Done ' + st.count + "×</span>"
            : "";
        const buttonLabel = st.completed
          ? "Completed"
          : !st.available && st.reason
            ? escHtml(st.reason)
            : (a.repeat && st.count ? "Do Again" : a.repeat ? "Enjoy" : "Complete") + " · " + personalMoney(a.cost);
        return (
          '<div class="action-card" data-personal-life-item="' + a.id + '">' +
          "<h4>" + escHtml(a.label) + badge + "</h4>" +
          '<p class="action-card-desc">' + escHtml(a.blurb) + "</p>" +
          "<p>" + personalMoney(a.cost) + " from personal cash · " +
          (a.repeat ? "repeatable every " + a.repeat + " weeks" : "one-time milestone") +
          (a.credential ? " · credential: " + escHtml(a.credential) : "") +
          "</p>" +
          '<button type="button" data-action="doPersonalLifeActivity" data-id="' + a.id + '"' + (st.available ? "" : " disabled") + ">" + buttonLabel + "</button>" +
          "</div>"
        );
      })
      .join("");
    return '<h3 data-personal-life-category="' + cat + '">' + escHtml(label) + '</h3><div class="action-grid">' + cards + "</div>";
  }).join("");

  const rows = p.timeline.map((e) => [
    date(s, e.week),
    escHtml(e.category),
    escHtml(e.label),
    escHtml(e.detail),
    "-" + personalMoney(Math.abs(e.amount || 0)),
    personalMoney(e.balanceAfter),
  ]);

  return (
    h.panel(
      "Personal Life",
      '<p class="panel-lead">Your life outside the studio: education, travel, relationships, family, social life, personal development, and community. Everything here is optional and paid from your <strong>personal cash</strong>, never studio cash. Ignoring Personal Life has no downside.</p>' + kpis,
    ) +
    h.panel("Personal Life Activities &amp; Milestones", categories) +
    h.panel(
      "Personal Life Timeline (" + p.timeline.length + ")",
      rows.length
        ? h.table("Date|Category|Milestone / Experience|Details|Personal Cash Change|Personal Cash After", rows)
        : '<p class="panel-hint">No Personal Life moments yet. Go on a cruise, pay for college debt-free, or mark another milestone to start your timeline.</p>',
    )
  );
}
