// Personal Life UI: optional sub-tab under Personal Career, beside Lifestyle & Spending.
import {
  PERSONAL_LIFE_CATEGORIES,
  personalLifeJournalSummary,
  DEGREE_TYPES,
  graduateEnrollmentBlocked,
  initPersonalLifeJournal,
  degreeFinanceBadge,
} from "./personal-life.js";
import { canFinanceTuition } from "./personal-credit.js";
import { US_UNIVERSITIES, EDUCATION_MAJORS, annualTuitionK, degreeMaxYears } from "./universities.js";

const EDUCATION_FORM_IDS = ["college-tuition", "college-graduate"];

// Draft of the institution / major / degree-type inputs, kept across re-renders.
export const educationDraft = { institution: null, major: null, degree: null };
export function rememberEducationDraft(name, value) {
  if (name === "institution") educationDraft.institution = String(value ?? "");
  else if (name === "major") educationDraft.major = String(value ?? "");
  else if (name === "degree") educationDraft.degree = String(value ?? "");
}

export function quotedCollegeTuition(institution, degreeType) {
  return annualTuitionK(institution || "", degreeType || "Bachelor's Degree");
}

function educationPicker(s, p) {
  const enrolledRec = p.degrees.find((d) => d.graduationYear == null);
  const instDefault = p.enrolled
    ? (enrolledRec?.institution || p.college?.institution || "")
    : (educationDraft.institution ?? "");
  const majorDefault = p.enrolled
    ? (enrolledRec?.major || p.college?.major || "")
    : (educationDraft.major ?? "");
  const degreeDefault = p.enrolled
    ? (enrolledRec?.degree || p.college?.degreeType || "Bachelor's Degree")
    : (educationDraft.degree ?? "Bachelor's Degree");
  const tuition = p.enrolled
    ? (p.college?.annualTuition ?? quotedCollegeTuition(instDefault, degreeDefault))
    : quotedCollegeTuition(instDefault, degreeDefault);
  const maxYears = p.enrolled ? (p.college?.maxYears ?? degreeMaxYears(degreeDefault)) : degreeMaxYears(degreeDefault);
  const schools = US_UNIVERSITIES.map(([n, st]) => '<option value="' + escHtml(n) + '">' + escHtml(st) + "</option>").join("");
  const majors = EDUCATION_MAJORS.map((m) => '<option value="' + escHtml(m) + '"></option>').join("");
  const types = DEGREE_TYPES.map((t) => '<option value="' + escHtml(t) + '"' + (t === degreeDefault ? " selected" : "") + ">" + escHtml(t) + "</option>").join("");
  const earned = p.earnedDegrees || p.degrees.filter((d) => d.graduationYear != null);
  const degrees = earned.length
    ? '<ul class="personal-life-degrees" data-personal-life-degrees>' + earned.map((d) => {
      const badge = degreeFinanceBadge(d);
      return '<li data-degree-id="' + escHtml(d.id) + '">' + escHtml(d.text) + (badge ? ' <span class="badge-muted">' + escHtml(badge) + "</span>" : "") + "</li>";
    }).join("") + "</ul>"
    : '<p class="panel-hint" data-personal-life-degrees>No degrees recorded yet.</p>';
  const locked = p.enrolled ? " disabled" : "";
  const careerHint = p.careerMode
    ? " Career Mode asks for a Bachelor's Degree before Master's, Film School / MFA, MBA, Executive MBA, JD, or PhD programs."
    : "";
  const blocked = !p.enrolled ? graduateEnrollmentBlocked(s, initPersonalLifeJournal(s), degreeDefault) : "";
  const enrollment = p.enrolled
    ? '<p class="panel-hint" data-college-enrollment="' + escHtml(p.enrollmentText) + '"><strong>' + escHtml(p.enrollmentText) + "</strong>. You can graduate whenever you are ready; after " + maxYears + " years, graduation happens automatically.</p>"
    : '<p class="panel-hint" data-college-enrollment="">Annual tuition for the selected school and degree: <strong data-college-annual-tuition>' + personalMoney(tuition) + "</strong> per year from personal cash, billed while you are enrolled (max <span data-college-max-years>" + maxYears + "</span> years)." + (blocked ? " " + escHtml(blocked) + "." : "") + "</p>";
  return (
    '<div class="personal-life-education" data-personal-life-education data-college-status="' + (p.enrolled ? "enrolled" : earned.length ? "graduated" : "none") + '">' +
    '<p class="panel-hint">Optional: choose a school from ' + US_UNIVERSITIES.length + ' US universities &amp; colleges, or type any custom institution, pick a degree type, and pick or type a major. Every degree uses the same enroll, yearly tuition, and graduation path. Each finished degree is kept separately with its enrollment and graduation years.' + careerHint + "</p>" +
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

function educationButton(a, st, buttonLabel, finance) {
  return (
    '<form class="personal-life-edu-form" data-action="doPersonalLifeActivity" data-id="' + a.id + '">' +
    '<input type="hidden" name="activity" value="' + a.id + '">' +
    (finance ? '<input type="hidden" name="finance" value="student-loan">' : "") +
    '<button type="submit" class="gold"' + (st.available ? "" : " disabled") + ">" + buttonLabel + "</button>" +
    "</form>"
  );
}
import { personalMoney, personalKpiMoney } from "./personal-wealth.js";
import { date } from "./world.js";
import { careerInnerTabBar, resolveCareerInnerTab } from "./personal-career-tabs.js";

const escHtml = (x) =>
  String(x ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

export function personalLifeJournalPanel(s, h, uiState) {
  const p = personalLifeJournalSummary(s);
  const draftDegree = p.enrolled ? (p.college?.degreeType || "Bachelor's Degree") : (educationDraft.degree ?? "Bachelor's Degree");
  const draftInst = p.enrolled ? (p.college?.institution || "") : (educationDraft.institution ?? "");

  const kpis = h.stats([
    ["Personal Cash (Liquid)", personalKpiMoney(p.cash)],
    ["Milestones Completed", String(p.milestones)],
    ["Experiences Enjoyed", String(p.experiences)],
    ["Spent on Personal Life", personalKpiMoney(p.spent)],
    ["Education Credentials", '<span data-personal-life-credentials class="edu-cred-kpi">' + escHtml(p.credentialSummary || "None yet") + "</span>"],
  ]);

  const categoryHtml = (onlyCat) => PERSONAL_LIFE_CATEGORIES.filter(([cat]) => !onlyCat || cat === onlyCat).map(([cat, label]) => {
    const cards = p.statuses
      .filter((st) => st.spec.category === cat && !st.spec.legacy)
      .filter((st) => cat !== "education" || (p.enrolled ? st.spec.id === "college-graduate" : st.spec.id === "college-tuition"))
      .map((st) => {
        const a = st.spec;
        const collegeCost = a.id === "college-tuition"
          ? quotedCollegeTuition(draftInst, draftDegree)
          : a.cost;
        const cashOk = p.cash + 1e-9 >= collegeCost;
        const loanOk = a.id === "college-tuition" && canFinanceTuition(s, collegeCost);
        const blocked = a.id === "college-tuition" ? graduateEnrollmentBlocked(s, initPersonalLifeJournal(s), draftDegree) : "";
        const collegeAvailable = a.id === "college-tuition" ? !p.enrolled && (cashOk || loanOk) && !blocked : st.available;
        const collegeReason = a.id === "college-tuition"
          ? (p.enrolled ? "Currently enrolled" : blocked || (!cashOk && !loanOk ? "Needs " + personalMoney(collegeCost) + " personal cash" : ""))
          : st.reason;
        const view = a.id === "college-tuition" || a.id === "college-graduate"
          ? { ...st, available: a.id === "college-graduate" ? st.available : collegeAvailable, reason: collegeReason, spec: { ...a, cost: a.id === "college-tuition" ? collegeCost : a.cost } }
          : st;
        const financeEnroll = a.id === "college-tuition" && !cashOk && loanOk;
        const badge = a.id === "college-tuition" && p.enrolled
          ? ' <span class="badge-gold">Currently Enrolled</span>'
          : "";
        const buttonLabel = view.completed
          ? "Completed"
          : !view.available && view.reason
            ? escHtml(view.reason)
            : a.id === "college-tuition"
              ? (financeEnroll ? "Enroll with student loan · " + personalMoney(collegeCost) : "Enroll · " + personalMoney(collegeCost) + " this year")
              : a.id === "college-graduate"
                ? "Graduate · " + personalMoney(a.cost)
                : (a.repeat && view.count ? "Do Again" : a.repeat ? "Enjoy" : "Complete") + " · " + personalMoney(a.cost);
        const control = EDUCATION_FORM_IDS.includes(a.id)
          ? educationButton(a, view, buttonLabel, financeEnroll)
          : '<button type="button" data-action="doPersonalLifeActivity" data-id="' + a.id + '"' + (view.available ? "" : " disabled") + ">" + buttonLabel + "</button>";
        const maxYears = a.id === "college-tuition" || a.id === "college-graduate"
          ? (p.college?.maxYears ?? degreeMaxYears(draftDegree))
          : 0;
        const costLine = a.id === "college-tuition"
          ? personalMoney(collegeCost) + " annual tuition · pay from personal cash or a student loan · billed each year while enrolled (max " + maxYears + " years)"
          : a.id === "college-graduate"
            ? personalMoney(a.cost) + " graduation ceremony from personal cash · available while enrolled · automatic after " + maxYears + " years"
            : personalMoney(a.cost) + " from personal cash · " +
              (a.repeat ? "repeatable every " + a.repeat + " weeks" : "one-time milestone") +
              (a.credential ? " · credential: " + escHtml(a.credential) : "");
        const title = a.id === "college-graduate" && p.enrolled
          ? "Graduate"
          : a.id === "college-tuition"
            ? "Enroll"
            : a.label;
        const blurb = a.id === "college-graduate" && p.enrolled
          ? "Currently Enrolled: " + (p.college?.degreeType || "Degree") + (p.college?.institution ? " — " + p.college.institution : "") + (p.college?.major ? " — " + p.college.major : "") + " · Year " + (p.college?.yearNumber || 1) + " of max " + maxYears + " · " + personalMoney(p.college?.annualTuition || 0) + "/yr. Walk at graduation whenever you are ready."
          : a.blurb;
        return (
          '<div class="action-card" data-personal-life-item="' + a.id + '">' +
          "<h4>" + escHtml(title) + badge + "</h4>" +
          '<p class="action-card-desc">' + escHtml(blurb) + "</p>" +
          "<p>" + costLine + "</p>" +
          control +
          "</div>"
        );
      })
      .join("");
    const heading = onlyCat
      ? '<div data-personal-life-category="' + cat + '" hidden></div>'
      : '<h3 data-personal-life-category="' + cat + '">' + escHtml(label) + "</h3>";
    return heading + (cat === "education" ? educationPicker(s, p) : "") + '<div class="action-grid">' + cards + "</div>";
  }).join("");

  const rows = p.timeline.map((e) => [
    date(s, e.week),
    escHtml(e.category),
    escHtml(e.label),
    escHtml(e.detail),
    "-" + personalMoney(Math.abs(e.amount || 0)),
    personalMoney(e.balanceAfter),
  ]);

  const snapshotPanel = h.panel(
    "Personal Life",
    '<p class="panel-lead">Your life outside the studio: education, travel, relationships, family, social life, personal development, and community. Everything here is optional and paid from your <strong>personal cash</strong>, never studio cash. Ignoring Personal Life has no downside.</p>' + kpis,
  );
  const timelinePanel = h.panel(
    "Personal Life Timeline (" + p.timeline.length + ")",
    rows.length
      ? '<div class="career-life-timeline-table">' + h.table("Date|Category|Milestone / Experience|Details|Personal Cash Change|Personal Cash After", rows) + "</div>"
      : '<p class="panel-hint">No Personal Life moments yet. Go on a cruise, enroll in a degree, or mark another milestone to start your timeline.</p>',
  );

  if (!uiState) {
    return snapshotPanel + h.panel("Personal Life Activities &amp; Milestones", categoryHtml()) + timelinePanel;
  }

  const inner = resolveCareerInnerTab("personal-life", uiState);
  const bar = careerInnerTabBar("personal-life", inner);
  if (inner === "snapshot") return bar + snapshotPanel;
  if (inner === "timeline") return bar + timelinePanel;
  const catLabel = (PERSONAL_LIFE_CATEGORIES.find(([id]) => id === inner) || [])[1] || "Activities";
  return bar + h.panel(catLabel, categoryHtml(inner));
}
