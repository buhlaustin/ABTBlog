// Personal Life UI: optional sub-tab under Personal Career, beside Lifestyle & Spending.
import {
  PERSONAL_LIFE_CATEGORIES,
  personalLifeJournalSummary,
  ADDITIONAL_DEGREE_TYPES,
} from "./personal-life.js";
import { US_UNIVERSITIES, EDUCATION_MAJORS, annualTuitionK, COLLEGE_MAX_YEARS } from "./universities.js";

const EDUCATION_FORM_IDS = ["college-tuition", "college-graduate", "film-school-mfa", "executive-mba", "additional-degree"];

// Draft of the institution / major / degree-type inputs, kept across re-renders.
export const educationDraft = { institution: null, major: null, degree: null };
export function rememberEducationDraft(name, value) {
  if (name === "institution") educationDraft.institution = String(value ?? "");
  else if (name === "major") educationDraft.major = String(value ?? "");
  else if (name === "degree") educationDraft.degree = String(value ?? "");
}

export function quotedCollegeTuition(institution) {
  return annualTuitionK(institution || "");
}

function educationPicker(p) {
  const enrolledRec = p.degrees.find((d) => d.activity === "college-tuition" && d.graduationYear == null);
  const instDefault = educationDraft.institution ?? (enrolledRec ? enrolledRec.institution : p.college?.institution || "");
  const majorDefault = educationDraft.major ?? (enrolledRec ? enrolledRec.major : p.college?.major || "");
  const degreeDefault = educationDraft.degree ?? "Master's Degree";
  const tuition = p.enrolled ? (p.college?.annualTuition ?? quotedCollegeTuition(instDefault)) : quotedCollegeTuition(instDefault);
  const schools = US_UNIVERSITIES.map(([n, st]) => '<option value="' + escHtml(n) + '">' + escHtml(st) + "</option>").join("");
  const majors = EDUCATION_MAJORS.map((m) => '<option value="' + escHtml(m) + '"></option>').join("");
  const types = ADDITIONAL_DEGREE_TYPES.map((t) => '<option value="' + escHtml(t) + '"' + (t === degreeDefault ? " selected" : "") + ">" + escHtml(t) + "</option>").join("");
  const earned = p.earnedDegrees || p.degrees.filter((d) => d.graduationYear != null);
  const degrees = earned.length
    ? '<ul class="personal-life-degrees" data-personal-life-degrees>' + earned.map((d) => '<li data-degree-id="' + escHtml(d.id) + '">' + escHtml(d.text) + (d.debtFree ? ' <span class="badge-muted">Debt-free</span>' : "") + "</li>").join("") + "</ul>"
    : '<p class="panel-hint" data-personal-life-degrees>No degrees recorded yet.</p>';
  const enrollment = p.enrolled
    ? '<p class="panel-hint" data-college-enrollment="' + escHtml(p.enrollmentText) + '"><strong>' + escHtml(p.enrollmentText) + "</strong> · Annual tuition " + personalMoney(tuition) + " from personal cash. You can graduate whenever you are ready; after " + COLLEGE_MAX_YEARS + " years, graduation happens automatically.</p>"
    : '<p class="panel-hint" data-college-enrollment="">Annual tuition for the selected school: <strong data-college-annual-tuition>' + personalMoney(tuition) + "</strong> per year from personal cash, billed while you are enrolled (max " + COLLEGE_MAX_YEARS + " years).</p>";
  return (
    '<div class="personal-life-education" data-personal-life-education data-college-status="' + (p.enrolled ? "enrolled" : earned.some((d) => d.activity === "college-tuition") ? "graduated" : "none") + '">' +
    '<p class="panel-hint">Optional: choose a school from ' + US_UNIVERSITIES.length + ' US universities &amp; colleges, or type any custom institution, and pick or type a major. Each degree is recorded separately with its enrollment and graduation years.</p>' +
    '<div class="compact-form personal-life-education-fields">' +
    '<label>Institution / University <input type="text" id="pl-institution" name="institution" list="us-universities" maxlength="90" placeholder="e.g. Maryville College (or type your own)" value="' + escHtml(instDefault) + '" autocomplete="off"></label>' +
    '<label>Major / Field of Study <input type="text" id="pl-major" name="major" list="education-majors" maxlength="60" placeholder="e.g. Marketing" value="' + escHtml(majorDefault) + '" autocomplete="off"></label>' +
    '<label>Degree Type (Additional Degree) <select id="pl-degree" name="degree">' + types + "</select></label>" +
    "</div>" +
    '<datalist id="us-universities">' + schools + "</datalist>" +
    '<datalist id="education-majors">' + majors + "</datalist>" +
    enrollment +
    "<h4>Degrees Earned (" + earned.length + ")</h4>" + degrees +
    (p.almaMater ? '<p class="panel-hint" data-personal-life-alma>Alma mater: <strong>' + escHtml(p.almaMater) + "</strong></p>" : "") +
    "</div>"
  );
}

function educationButton(a, st, buttonLabel) {
  return (
    '<form class="personal-life-edu-form" data-action="doPersonalLifeActivity" data-id="' + a.id + '">' +
    '<input type="hidden" name="activity" value="' + a.id + '">' +
    '<button type="submit" class="gold"' + (st.available ? "" : " disabled") + ">" + buttonLabel + "</button>" +
    "</form>"
  );
}
import { personalMoney, personalKpiMoney } from "./personal-wealth.js";
import { date } from "./world.js";

const escHtml = (x) =>
  String(x ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

export function personalLifeJournalPanel(s, h) {
  const p = personalLifeJournalSummary(s);

  const kpis = h.stats([
    ["Personal Cash (Liquid)", personalKpiMoney(p.cash)],
    ["Milestones Completed", String(p.milestones)],
    ["Experiences Enjoyed", String(p.experiences)],
    ["Spent on Personal Life", personalKpiMoney(p.spent)],
    ["Education Credentials", p.credentials.length ? '<span data-personal-life-credentials>' + p.credentials.map(escHtml).join("; ") + "</span>" : "None yet"],
  ]);

  const categories = PERSONAL_LIFE_CATEGORIES.map(([cat, label]) => {
    const cards = p.statuses
      .filter((st) => st.spec.category === cat)
      .map((st) => {
        const a = st.spec;
        const inst = educationDraft.institution ?? p.college?.institution ?? "";
        const collegeCost = a.id === "college-tuition" ? (p.enrolled ? (p.college?.annualTuition ?? quotedCollegeTuition(inst)) : quotedCollegeTuition(inst)) : a.cost;
        const cashOk = p.cash + 1e-9 >= collegeCost;
        const collegeAvailable = a.id === "college-tuition" ? !st.completed && cashOk : st.available;
        const collegeReason = a.id === "college-tuition" && !st.completed && !cashOk ? "Needs " + personalMoney(collegeCost) + " personal cash" : st.reason;
        const view = a.id === "college-tuition" ? { ...st, available: collegeAvailable, reason: collegeReason, spec: { ...a, cost: collegeCost } } : st;
        const badge = a.id === "college-tuition" && p.enrolled
          ? ' <span class="badge-gold">Currently Enrolled</span>'
          : view.completed
            ? ' <span class="badge-gold">Completed</span>'
            : view.count > 0
              ? ' <span class="badge-muted">Done ' + view.count + "×</span>"
              : "";
        const buttonLabel = a.id === "college-tuition" && p.enrolled
          ? "Currently Enrolled"
          : view.completed
            ? "Completed"
            : !view.available && view.reason
              ? escHtml(view.reason)
              : a.id === "college-tuition"
                ? "Enroll · " + personalMoney(collegeCost) + " this year"
                : a.id === "college-graduate"
                  ? "Graduate · " + personalMoney(a.cost)
                  : (a.repeat && view.count ? "Do Again" : a.repeat ? "Enjoy" : "Complete") + " · " + personalMoney(a.cost);
        const control = EDUCATION_FORM_IDS.includes(a.id)
          ? educationButton(a, view, buttonLabel)
          : '<button type="button" data-action="doPersonalLifeActivity" data-id="' + a.id + '"' + (view.available ? "" : " disabled") + ">" + buttonLabel + "</button>";
        const costLine = a.id === "college-tuition"
          ? personalMoney(collegeCost) + " annual tuition from personal cash · billed each year while enrolled (max " + COLLEGE_MAX_YEARS + " years)"
          : a.id === "college-graduate"
            ? personalMoney(a.cost) + " graduation ceremony from personal cash · available while enrolled · automatic after " + COLLEGE_MAX_YEARS + " years"
            : personalMoney(a.cost) + " from personal cash · " +
              (a.repeat ? "repeatable every " + a.repeat + " weeks" : "one-time milestone") +
              (a.credential ? " · credential: " + escHtml(a.credential) : "");
        return (
          '<div class="action-card" data-personal-life-item="' + a.id + '">' +
          "<h4>" + escHtml(a.label) + badge + "</h4>" +
          '<p class="action-card-desc">' + escHtml(a.blurb) + "</p>" +
          "<p>" + costLine + "</p>" +
          control +
          "</div>"
        );
      })
      .join("");
    return '<h3 data-personal-life-category="' + cat + '">' + escHtml(label) + "</h3>" + (cat === "education" ? educationPicker(p) : "") + '<div class="action-grid">' + cards + "</div>";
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
