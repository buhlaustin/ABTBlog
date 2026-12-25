import { date } from "./world.js";
import { deals, exclusiveUntil } from "./agreements.js";
import { free } from "./engine.js";
import { filmDbIdForSim, filmDbIdForHistorical } from "./film-database.js";
import {
  ALL_TALENT_ROLES,
  computePersonCareer,
  ensurePersonRoles,
  personRoles,
  roleAskingFee,
  roleSkill,
  earnedGenreAffinities,
} from "./talent.js";

export const TALENT_PROFILE_TABS = [
  ["overview", "Overview"],
  ["capabilities", "Capabilities"],
  ["filmography", "Filmography"],
  ["contracts", "Contracts"],
  ["awards", "Awards"],
];

function statusBadge(s, p) {
  if (p.retired && !s.rules?.available) {
    return '<span class="badge-muted">Retired</span>';
  }
  if (p.debutWeek > s.week && !s.rules?.available) {
    return '<span class="badge-muted">Debuts ' + date(s, p.debutWeek) + "</span>";
  }
  if (free(s, p)) {
    return '<span class="badge-ok">Available</span>';
  }
  if (p.rivalDeal?.left) {
    return '<span class="badge-warn">Rival Deal · ' + p.rivalDeal.left + " left</span>";
  }
  if (p.job != null) {
    const jobFilm = (s.films || []).find((f) => f.id === p.job);
    return '<span class="badge-warn">On Set' + (jobFilm ? ": " + jobFilm.title : "") + "</span>";
  }
  return '<span class="badge-warn">Booked until ' + date(s, p.until) + "</span>";
}

function roleBadges(roles, primary, esc) {
  return roles
    .map(
      (r) =>
        '<span class="' +
        (r === primary ? "badge-gold" : "badge-muted") +
        '" style="margin-right:4px">' +
        esc(r) +
        "</span>",
    )
    .join("");
}

export function renderTalentProfile(s, p, uiState, h) {
  if (!p) return "";
  ensurePersonRoles(s, p);
  const { esc, btn, form, select, table, stats, panel, money, person, dealLabel } = h;
  const activeTab = TALENT_PROFILE_TABS.some(([id]) => id === uiState.talentTab)
    ? uiState.talentTab
    : "overview";
  const career = computePersonCareer(s, p);
  const roles = personRoles(p, s);
  const excl = Math.max(p.exclusive || 0, exclusiveUntil(s, p.id));
  const activeDeals = deals(s).filter((a) => a.person === p.id);

  const tabBar =
    '<div class="sub-tabs" role="tablist" aria-label="Talent profile views">' +
    TALENT_PROFILE_TABS.map(
      ([id, label]) =>
        '<button type="button" role="tab" aria-selected="' +
        (activeTab === id) +
        '" class="' +
        (activeTab === id ? "selected" : "") +
        '" data-action="talentProfileTab" data-id="' +
        id +
        '">' +
        label +
        "</button>",
    ).join("") +
    "</div>";

  const headerHtml =
    '<div class="row" style="justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;margin-bottom:10px">' +
    '<div><div style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:4px">' +
    roleBadges(roles, p.role, esc) +
    statusBadge(s, p) +
    (career.hallOfFame ? '<span class="badge-gold">★ Hall of Fame</span>' : "") +
    (career.lifetimeAchievement ? '<span class="badge-gold">🏆 Lifetime Achievement</span>' : "") +
    '</div><p style="margin:4px 0 0;color:var(--muted)">' +
    esc(p.genre + " / " + p.secondary) +
    (earnedGenreAffinities(p).length
      ? " · Earned genres: " + esc(earnedGenreAffinities(p).join(", "))
      : "") +
    " · Age " +
    p.age +
    " · Primary Quote " +
    money(roleAskingFee(p, p.role)) +
    "</p></div>" +
    '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
    btn("Negotiate agreement", "negotiate", p.id, "gold") +
    btn("Close profile", "closePerson", 0) +
    "</div></div>" +
    tabBar;

  let bodyHtml = "";

  if (activeTab === "overview") {
    const topGross = career.entries.slice().sort((a, b) => (b.gross || 0) - (a.gross || 0))[0];
    const topRated = career.entries
      .filter((e) => e.critics != null)
      .sort((a, b) => (b.critics || 0) - (a.critics || 0))[0];
    const rivalsList = Object.entries(p.rivals || {})
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([k, v]) => esc(s.companies?.[k]?.label || k) + " (" + v + ")");
    const collabs = Object.entries(s.ties || {})
      .filter(([k]) => k.split("-").map(Number).includes(p.id))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([k, v]) => person(+k.split("-").find((i) => +i !== p.id)) + " (" + v + ")");

    const sandboxRolesForm =
      s.mode === "Sandbox"
        ? '<details style="margin-top:12px"><summary>Sandbox · Customize Eligible Roles &amp; Per-Role Skills</summary>' +
          form(
            "sbTalentRoles",
            '<input type="hidden" name="person" value="' +
              p.id +
              '">' +
              '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin:8px 0">' +
              ALL_TALENT_ROLES.map((r) => {
                const checked = roles.includes(r);
                const isPrimary = r === p.role;
                return (
                  '<div class="action-card" style="padding:8px">' +
                  '<label style="display:flex;align-items:center;gap:6px">' +
                  '<input type="checkbox" name="role_' +
                  r +
                  '" value="1"' +
                  (checked ? " checked" : "") +
                  (isPrimary ? " disabled" : "") +
                  "> " +
                  (isPrimary ? '<input type="hidden" name="role_' + r + '" value="1">' : "") +
                  "<strong>" +
                  esc(r) +
                  "</strong>" +
                  (isPrimary ? " <small>(Primary)</small>" : "") +
                  "</label>" +
                  '<label style="margin-top:4px">Skill (0–100)<input type="number" name="skill_' +
                  r +
                  '" value="' +
                  roleSkill(p, r) +
                  '" min="0" max="100"></label>' +
                  "</div>"
                );
              }).join("") +
              "</div>",
            "Save Roles & Skills",
            p.id,
          ) +
          "</details>"
        : "";

    bodyHtml =
      (p.bio ? "<p>" + esc(p.bio) + "</p>" : "<p>Industry professional specializing in " + esc(p.genre) + " and " + esc(p.secondary) + " productions.</p>") +
      stats([
        ["Popularity", p.pop + "/100"],
        ["Reputation", p.rep + "/100"],
        ["Primary Skill (" + p.role + ")", roleSkill(p, p.role) + "/100"],
        ["Reliability", (p.reliable ?? 80) + "/100"],
        ["Studio Loyalty", (p.loyalty || 0) + "/100"],
        ["Career Credits", career.totalCredits],
        ["Career WW Gross", money(career.totalGross) + (career.estimated ? ' <span class="badge-est">Est.</span>' : "")],
        ["Awards (Wins / Nods)", career.wins + " / " + career.nominations],
      ]) +
      '<div class="action-grid" style="margin-top:10px">' +
      '<div class="action-card"><h4>Career Highlights</h4>' +
      "<p><strong>Highest-Grossing:</strong> " +
      (topGross ? btn(esc(topGross.title), "openFilmDb", topGross.source === "Simulated" && topGross.filmId != null ? filmDbIdForSim(topGross.filmId) : filmDbIdForHistorical(topGross.title, topGross.year), "link") + " (" + topGross.year + ") · " + money(topGross.gross) : "No box-office releases recorded yet") +
      "</p>" +
      "<p><strong>Highest-Rated:</strong> " +
      (topRated ? btn(esc(topRated.title), "openFilmDb", topRated.source === "Simulated" && topRated.filmId != null ? filmDbIdForSim(topRated.filmId) : filmDbIdForHistorical(topRated.title, topRated.year), "link") + " (" + topRated.year + ") · " + topRated.critics + "/100" : "No critical reception recorded yet") +
      "</p>" +
      "<p><strong>Eligible Disciplines:</strong> " +
      esc(roles.join(", ")) +
      "</p></div>" +
      '<div class="action-card"><h4>Industry Relationships</h4>' +
      "<p><strong>Rival Studio Ties:</strong> " +
      (rivalsList.length ? rivalsList.join(" · ") : "No active rival studio ties") +
      "</p>" +
      "<p><strong>Frequent Collaborators:</strong> " +
      (collabs.length ? collabs.join(" · ") : "No recorded collaboration ties yet") +
      "</p></div></div>" +
      sandboxRolesForm;
  } else if (activeTab === "capabilities") {
    const capRows = roles.map((r) => {
      const rs = career.byRole[r] || {
        skill: roleSkill(p, r),
        fee: roleAskingFee(p, r),
        credits: 0,
        totalGross: 0,
        avgQuality: 0,
        wins: 0,
        nominations: 0,
      };
      return [
        (r === p.role ? "<strong>" + esc(r) + "</strong> (Primary)" : esc(r)),
        rs.skill + "/100",
        money(rs.fee),
        rs.credits,
        money(rs.totalGross),
        rs.credits ? rs.avgQuality + "/100" : "—",
        rs.wins + "W / " + rs.nominations + "N",
      ];
    });
    bodyHtml =
      '<p class="panel-lead">Each eligible discipline carries its own independent skill rating, asking fee, and career track record. Talent may hold multiple eligible roles on the same production while sharing one availability calendar across competing films.</p>' +
      table(
        "Discipline|Skill|Asking Fee|Credits|Role WW Gross|Avg Reception|Awards",
        capRows,
      );
  } else if (activeTab === "filmography") {
    const srcFilter = uiState.talentFilmSource || "All";
    const roleFilter = uiState.talentFilmRole || "All";
    let items = career.entries;
    if (srcFilter !== "All") items = items.filter((e) => e.source === srcFilter);
    if (roleFilter !== "All") items = items.filter((e) => e.roles.includes(roleFilter));
    const cutoffNote =
      s.timeline === "fictional"
        ? "Fictional timeline active — showing simulated credits only."
        : "Historical credits are strictly filtered to " + s.year + " and earlier; post-start credits reflect simulated productions only.";

    bodyHtml =
      '<p class="panel-lead">' +
      esc(cutoffNote) +
      "</p>" +
      '<div class="row" style="gap:10px;flex-wrap:wrap;margin-bottom:8px">' +
      select("Source", "talentFilmSource", ["All", "Simulated", "Historical"], srcFilter) +
      select("Role", "talentFilmRole", ["All", ...career.roles], roleFilter) +
      "</div>" +
      (items.length
        ? table(
            "Title|Year|Source|Credits|WW Gross|Critics / Audience|Awards",
            items.map((e) => [
              btn(
                esc(e.title),
                "openFilmDb",
                e.source === "Simulated" && e.filmId != null
                  ? filmDbIdForSim(e.filmId)
                  : filmDbIdForHistorical(e.title, e.year),
                "link",
              ) + (e.estimated ? ' <span class="badge-est">Est.</span>' : ""),
              e.year,
              e.source === "Simulated"
                ? '<span class="badge-ok">Simulated</span>'
                : '<span class="badge-muted">Historical</span>',
              esc(e.roles.join(", ")),
              e.gross > 0 ? money(e.gross) : "—",
              (e.critics != null ? e.critics : "—") + " / " + (e.audience != null ? e.audience : "—"),
              e.wins || e.nominations ? e.wins + "W / " + e.nominations + "N" : "—",
            ]),
          )
        : "<p>No credits match the selected filters yet.</p>");
  } else if (activeTab === "contracts") {
    const dealLines = activeDeals.length
      ? activeDeals.map((a) => '<div class="line">' + dealLabel(a) + "</div>").join("")
      : "<p>No active multi-picture studio agreements with " + esc(s.studio) + ".</p>";
    bodyHtml =
      stats([
        ["Availability", free(s, p) ? "Available Now" : p.retired ? "Retired" : p.job != null ? "On Set" : "Booked until " + date(s, p.until)],
        ["Exclusivity", excl > s.week ? "Exclusive until " + date(s, excl) : "Non-exclusive"],
        ["Pictures Under Option", p.options || 0],
        ["Sequel Option", p.option?.until > s.week ? money(p.option.price) + " until " + date(s, p.option.until) : "None"],
        ["Rival Deal", p.rivalDeal?.left ? p.rivalDeal.left + " pic(s) left" : "None"],
        ["Studio Loyalty", (p.loyalty || 0) + "/100"],
      ]) +
      "<h4>Studio Agreements</h4>" +
      dealLines +
      '<div style="margin-top:10px">' +
      btn("Negotiate agreement", "negotiate", p.id, "gold") +
      "</div>";
  } else if (activeTab === "awards") {
    bodyHtml =
      stats([
        ["Total Wins", career.wins],
        ["Total Nominations", career.nominations],
        ["Hall of Fame", career.hallOfFame ? "Inducted" : "Not yet inducted"],
        ["Lifetime Achievement", career.lifetimeAchievement ? "Honored" : "Not yet honored"],
      ]) +
      (career.awardsList.length
        ? table(
            "Year|Source|Production|Ceremony|Category / Role|Outcome",
            career.awardsList.map((a) => [
              a.year,
              a.source === "Simulated"
                ? '<span class="badge-ok">Simulated</span>'
                : '<span class="badge-muted">Historical</span>',
              esc(a.title),
              esc(a.show),
              esc(a.category),
              a.detail
                ? esc(a.detail)
                : a.win
                  ? '<span class="badge-gold">Winner</span>'
                  : '<span class="badge-muted">Nominee</span>',
            ]),
          )
        : "<p>No major award wins or nominations recorded yet.</p>");
  }

  return panel("Talent Profile · " + esc(p.name), headerHtml + bodyHtml);
}
