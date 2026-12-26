// Personal Life UI: optional sub-tab under Personal Career, beside Lifestyle & Spending.
import {
  PERSONAL_LIFE_CATEGORIES,
  personalLifeJournalSummary,
  DEGREE_TYPES,
} from "./personal-life.js";
import { US_UNIVERSITIES, EDUCATION_MAJORS, programTuitionK, programMaxYears, canonicalDegreeType } from "./universities.js";
import { personalMoney, personalKpiMoney } from "./personal-wealth.js";
import { date } from "./world.js";

// Draft of the institution / major / degree-type inputs, kept across re-renders.
export const educationDraft = { institution: null, major: null, degree: null };
export function rememberEducationDraft(name, value) {
  if (name === "institution") educationDraft.institution = String(value ?? "");
  else if (name === "major") educationDraft.major = String(value ?? "");
  else if (name === "degree") educationDraft.degree = String(value ?? "");
}

export function quotedCollegeTuition(institution, degreeType) {
  return programTuitionK(institution || "", degreeType || educationDraft.degree || "Bachelor's Degree");
}

export function quotedDegreeMaxYears(degreeType) {
  return programMaxYears(degreeType || educationDraft.degree || "Bachelor's Degree");
}

const escHtml = (x) =>
  String(x ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

function selectedDegreeType(p) {
  if (p.enrolled) return p.college?.degree || p.activeDegree?.degree || "Bachelor's Degree";
  return canonicalDegreeType(educationDraft.degree || "Bachelor's Degree");
}

function educationPicker(p) {
  const enrolledRec = p.activeDegree || (p.degrees || []).find((d) => d.graduationYear == null);
  const instDefault = p.enrolled
    ? (enrolledRec ? enrolledRec.institution : p.college?.institution || "")
    : (educationDraft.institution ?? "");
  const majorDefault = p.enrolled
    ? (enrolledRec ? enrolledRec.major : p.college?.major || "")
    : (educationDraft.major ?? "");
  const degreeDefault = selectedDegreeType(p);
  const tuition = p.enrolled
    ? (p.college?.annualTuition ?? quotedCollegeTuition(instDefault, degreeDefault))
    : quotedCollegeTuition(instDefault, degreeDefault);
  const maxYears = p.enrolled ? (p.college?.maxYears ?? quotedDegreeMaxYears(degreeDefault)) : quotedDegreeMaxYears(degreeDefault);
  const schools = US_UNIVERSITIES.map(([n, st]) => '<option value="' + escHtml(n) + '">' + escHtml(st) + "</option>").join("");
  const majors = EDUCATION_MAJORS.map((m) => '<option value="' + escHtml(m) + '"></option>').join("");
  const types = DEGREE_TYPES.map((t) => '<option value="' + escHtml(t) + '"' + (t === degreeDefault ? " selected" : "") + ">" + escHtml(t) + "</option>").join("");
  const earned = p.earnedDegrees || p.degrees.filter((d) => d.graduationYear != null);
  const degrees = earned.length
    ? '<ul class="personal-life-degrees" data-personal-life-degrees>' + earned.map((d) => '<li data-degree-id="' + escHtml(d.id) + '">' + escHtml(d.text) + (d.debtFree ? ' <span class="badge-muted">Debt-free</span>' : "") + "</li>").join("") + "</ul>"
    : '<p class="panel-hint" data-personal-life-degrees>No degrees recorded yet.</p>';
  const enrollment = p.enrolled
    ? '<p class="panel-hint" data-college-enrollment="' + escHtml(p.enrollmentText) + '"><strong>' + escHtml(p.enrollmentText) + "</strong>. You can graduate whenever you are ready; after " + maxYears + " years, graduation happens automatically.</p>"
    : '<p class="panel-hint" data-college-enrollment="">Annual tuition for the selected school and degree: <strong data-college-annual-tuition>' + personalMoney(tuition) + "</strong> per year from personal cash, billed while you are enrolled (max <span data-college-max-years>" + maxYears + "</span> years).</p>";
  const locked = p.enrolled ? " disabled" : "";
  return (
    '<div class="personal-life-education" data-personal-life-education data-college-status="' + (p.enrolled ? "enrolled" : earned.length ? "graduated" : "none") + '">' +
    '<p class="panel-hint">Optional: choose a school from ' + US_UNIVERSITIES.length + ' US universities &amp; colleges, or type any custom institution, then pick a major and degree type. Every degree uses the same path: enroll, pay annual tuition from personal cash, and graduate when you are ready.</p>' +
    '<div class="compact-form personal-life-education-fields">' +
    '<label>Institution / University <input type="text" id="pl-institution" name="institution" list="us-universities" maxlength="90" placeholder="e.g. Maryville College (or type your own)" value="' + escHtml(instDefault) + '" autocomplete="off"' + locked + "></label>" +
    '<label>Major / Field of Study <input type="text" id="pl-major" name="major" list="education-majors" maxlength="60" placeholder="e.g. Marketing" value="' + escHtml(majorDefault) + '" autocomplete="off"' + locked + "></label>" +
    '<label>Degree Type <select id="pl-degree" name="degree"' + locked + ">" + types + "</select></label>" +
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

function educationCards(p) {
  const degree = selectedDegreeType(p);
  const inst = p.enrolled ? (p.college?.institution || "") : (educationDraft.institution ?? "");
  const tuition = p.enrolled ? (p.college?.annualTuition ?? quotedCollegeTuition(inst, degree)) : quotedCollegeTuition(inst, degree);
  const maxYears = p.enrolled ? (p.college?.maxYears ?? quotedDegreeMaxYears(degree)) : quotedDegreeMaxYears(degree);
  const enrollStatus = p.statuses.find((st) => st.spec.id === "college-tuition");
  const gradStatus = p.statuses.find((st) => st.spec.id === "college-graduate");
  if (p.enrolled) {
    const cashOk = p.cash + 1e-9 >= (gradStatus?.spec.cost || 2);
    const view = {
      ...(gradStatus || { spec: { id: "college-graduate", cost: 2 }, available: true, reason: "" }),
      available: cashOk,
      reason: cashOk ? "" : "Needs " + personalMoney(gradStatus?.spec.cost || 2) + " personal cash",
    };
    const buttonLabel = view.available ? "Graduate · " + personalMoney(view.spec.cost) : escHtml(view.reason);
    return (
      '<div class="action-card" data-personal-life-item="college-graduate" data-college-active-enrollment>' +
      "<h4>Currently Enrolled <span class=\"badge-gold\">In progress</span></h4>" +
      '<p class="action-card-desc">' + escHtml(p.enrollmentText) + "</p>" +
      "<p>" + personalMoney(tuition) + " annual tuition from personal cash · billed each year while enrolled (max " + maxYears + " years)</p>" +
      educationButton({ id: "college-graduate" }, view, buttonLabel) +
      "</div>"
    );
  }
  const cashOk = p.cash + 1e-9 >= tuition;
  const view = {
    ...(enrollStatus || { spec: { id: "college-tuition", cost: tuition }, available: cashOk, reason: "" }),
    available: cashOk,
    reason: cashOk ? "" : "Needs " + personalMoney(tuition) + " personal cash",
    spec: { ...(enrollStatus?.spec || { id: "college-tuition" }), cost: tuition },
  };
  const buttonLabel = view.available ? "Enroll · " + personalMoney(tuition) + " this year" : escHtml(view.reason);
  return (
    '<div class="action-card" data-personal-life-item="college-tuition">' +
    "<h4>Enroll</h4>" +
    '<p class="action-card-desc">Enroll in the selected degree and pay this year\'s tuition from personal cash. You can graduate whenever you are ready, or stay through the program\'s full length.</p>' +
    "<p>" + personalMoney(tuition) + " annual tuition from personal cash · billed each year while enrolled (max " + maxYears + " years)</p>" +
    educationButton({ id: "college-tuition" }, view, buttonLabel) +
    "</div>"
  );
}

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
    if (cat === "education") {
      return '<h3 data-personal-life-category="' + cat + '">' + escHtml(label) + "</h3>" + educationPicker(p) + '<div class="action-grid">' + educationCards(p) + "</div>";
    }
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
        const control = '<button type="button" data-action="doPersonalLifeActivity" data-id="' + a.id + '"' + (st.available ? "" : " disabled") + ">" + buttonLabel + "</button>";
        const costLine = personalMoney(a.cost) + " from personal cash · " +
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
    return '<h3 data-personal-life-category="' + cat + '">' + escHtml(label) + "</h3>" + '<div class="action-grid">' + cards + "</div>";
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
