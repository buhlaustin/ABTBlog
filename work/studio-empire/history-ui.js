// Phase 3B UI: 20-Studio Directory, Parent/Subsidiary Consolidated View,
// 5-Metric Historical Market Share, Studio Leadership Profiles, and All-Time Producers Leaderboard.
import {
  computeStudioMetrics,
  computeParentRollups,
  studioProfile,
  studioExecutive,
  studioDisplayName,
} from "./history.js";
import {
  PRODUCER_SORTS,
  producerLeaderboard,
} from "./production.js";

const estBadge = (x) => (x?.estimated ? ' <span class="badge-est" title="Estimated historical box office">Est.</span>' : "");

export function studioDirectoryPanel(s, h, state = {}) {
  const { panel, table, stats, btn, esc, money } = h;
  const viewMode = state.studioView === "parents" ? "parents" : "studios";
  const selectedLabel = state.selectedStudio || null;

  const { simYear, simMonth, rows } = computeStudioMetrics(s);
  const { parents } = computeParentRollups(s);
  const trackedRows = rows.filter((r) => r.isPlayer || r.companyIndex != null || studioProfile(r.label));

  const toolbar =
    '<div class="report-toolbar">' +
    btn("20 Studios (Subsidiaries)", "studioView", "studios", viewMode === "studios" ? "gold" : "") +
    btn("Parent Companies (Consolidated)", "studioView", "parents", viewMode === "parents" ? "gold" : "") +
    "</div>" +
    '<p class="panel-lead">Industry standings as of ' +
    simYear +
    "-" +
    String(simMonth).padStart(2, "0") +
    " — tracking rolling 52-week market share, annual box office, lifetime theatrical grosses, and studio revenue across major labels and parent groups.</p>";

  let detailHtml = "";
  if (selectedLabel) {
    const r = trackedRows.find((x) => x.label === selectedLabel);
    if (r) {
      const comp = r.companyIndex != null ? s.companies[r.companyIndex] : null;
      const ex = comp ? studioExecutive(s, comp) : null;
      const prof = studioProfile(r.label);
      const ownershipStr = prof
        ? prof.ownership
            .filter((o) => o.fromYear <= simYear)
            .map((o) => {
              const ended = o.toYear != null && (o.toYear < simYear || (o.toYear === simYear && (o.toMonth || 12) < simMonth));
              return (
                esc(o.parent) +
                " (" +
                o.fromYear +
                (o.fromMonth ? "/" + String(o.fromMonth).padStart(2, "0") : "") +
                "–" +
                (ended ? o.toYear + (o.toMonth ? "/" + String(o.toMonth).padStart(2, "0") : "") : "Present") +
                ")"
              );
            })
            .join(" → ")
        : esc(r.parent);

      const execHtml = ex
        ? "<p><strong>Studio Head (Executive):</strong> " +
          esc(ex.name) +
          " — " +
          esc(ex.title) +
          " · Age " +
          ex.age +
          " · Skill " +
          ex.skill +
          " · Rep " +
          ex.reputation +
          (ex.dualProducer
            ? ' <span class="badge-dual">Studio Executive · Also Credited Producer</span>'
            : ' <span class="badge-exec">Studio Executive</span>') +
          "</p>" +
          "<p><small>Career History: " +
          (ex.tenures || [])
            .map((t) => esc(t.studio) + " (" + t.startYear + "–" + (t.endYear ?? "Present") + ")")
            .join(" · ") +
          "</small></p>"
        : r.isPlayer
          ? "<p><strong>Studio Head (Founder):</strong> " + esc(s.producer) + " · President &amp; Producer</p>"
          : "";

      const allFilms = [
        ...r.simulatedFilms.map((f) => ({ ...f, tag: f.coProduction ? "Simulated · Co-Prod" : "Simulated" })),
        ...r.historicalRecords.films.map((f) => ({ ...f, tag: "Historical" })),
      ].sort((a, b) => b.gross - a.gross);

      detailHtml = panel(
        "Studio Profile · " + esc(r.displayName || r.label),
        btn("✕ Close profile", "inspectStudio", "") +
          stats([
            ["Parent Company", esc(r.parent)],
            ["Rolling 52-Wk Share", r.rolling52WeekMarketShare.toFixed(1) + "%"],
            ["Annual Market Share", r.annualMarketShare.toFixed(1) + "%"],
            ["Lifetime Box Office", money(r.lifetimeBoxOffice)],
            ["Studio Revenue (Sim)", money(r.studioRevenue)],
            ["Historical Records", r.historicalRecords.count + " films · " + money(r.historicalRecords.lifetimeGross)],
          ]) +
          "<p><strong>Ownership History:</strong> " +
          ownershipStr +
          "</p>" +
          execHtml +
          "<p><strong>Standing:</strong> Prestige " +
          r.prestige +
          " · Reputation " +
          r.reputation +
          " · Influence " +
          r.industryInfluence +
          "</p>" +
          "<h4>Top Filmography (" +
          allFilms.length +
          " titles)</h4>" +
          table(
            "Title|Year|Type|Worldwide Gross",
            allFilms.slice(0, 15).map((f) => [
              esc(f.title) + estBadge(f),
              f.year,
              esc(f.tag),
              money(f.gross),
            ]),
          ),
      );
    }
  }

  const mainTable =
    viewMode === "parents"
      ? table(
          "Parent Company|Subsidiaries|Rolling 52-Wk Share|Annual Share|Lifetime WW Gross|Studio Revenue (Sim)|Historical Records",
          parents.map((p) => [
            "<strong>" + esc(p.parent) + "</strong>",
            esc(p.subsidiaries.map((sub) => studioDisplayName(sub, simYear, simMonth)).join(", ")),
            p.rolling52WeekMarketShare.toFixed(1) + "%",
            p.annualMarketShare.toFixed(1) + "%",
            money(p.lifetimeBoxOffice),
            money(p.studioRevenue),
            p.historicalRecords.count + " (" + money(p.historicalRecords.lifetimeGross) + ")",
          ]),
        )
      : table(
          "Studio|Parent Company|Studio Executive|Rolling 52-Wk Share|Annual Share|Lifetime WW Gross|Studio Revenue (Sim)|Historical Records",
          trackedRows.map((r) => [
            btn(esc(r.displayName || r.label) + (r.isPlayer ? " ★" : ""), "inspectStudio", r.label, "link"),
            esc(r.parent),
            r.executive
              ? esc(r.executive.name) + (r.executive.dualProducer ? " <small>(Dual-Hat)</small>" : "")
              : r.isPlayer
                ? esc(s.producer)
                : "—",
            r.rolling52WeekMarketShare.toFixed(1) + "%",
            r.annualMarketShare.toFixed(1) + "%",
            money(r.lifetimeBoxOffice),
            money(r.studioRevenue),
            r.historicalRecords.count + " (" + money(r.historicalRecords.lifetimeGross) + ")",
          ]),
        );

  return (
    detailHtml +
    panel(
      viewMode === "parents"
        ? "Parent Companies · Consolidated Market Share (" + parents.length + ")"
        : "Industry Market Share & Studio Directory (" + trackedRows.length + " studios)",
      toolbar + mainTable,
    )
  );
}

export function producersLeaderboardPanel(s, h, state = {}) {
  const { panel, table, stats, select, btn, esc, money } = h;
  const sortBy = state.producerSort || "lifetimeGross";
  const selectedId = state.selectedProducer ?? null;
  const board = producerLeaderboard(s, sortBy);

  let detailHtml = "";
  if (selectedId !== null && selectedId !== "") {
    const p = board.find((x) => String(x.id) === String(selectedId));
    if (p) {
      detailHtml = panel(
        "Producer Career Profile · " + esc(p.name),
        btn("✕ Close producer", "inspectProducer", "") +
          stats([
            ["Studio Affiliation", esc(p.studioAffiliation)],
            ["Lifetime WW Box Office", money(p.lifetimeGross)],
            ["Average Film Gross", money(p.averageGross)],
            ["Credited Films", p.creditsCount],
            ["Best Picture Wins / Nods", p.bestPictureWins + " / " + p.bestPictureNods],
            ["Producer Awards", p.producerAwardWins + " wins · " + p.producerAwardNods + " nods"],
          ]) +
          (p.dualExecutive && p.executiveRole
            ? '<p><span class="badge-dual">Dual-Hat: ' + esc(p.executiveRole) + "</span></p>"
            : "") +
          (p.bio ? "<p>" + esc(p.bio) + "</p>" : "") +
          (p.highestGrossingFilm
            ? "<p><strong>Highest-Grossing Film:</strong> " +
              esc(p.highestGrossingFilm.title) +
              " (" +
              p.highestGrossingFilm.year +
              ") · " +
              money(p.highestGrossingFilm.gross) +
              "</p>"
            : "") +
          (p.milestones.length
            ? "<p><strong>Career Milestones:</strong> " + p.milestones.map(esc).join(" · ") + "</p>"
            : "") +
          "<h4>Credited Filmography (" +
          p.filmography.length +
          ")</h4>" +
          (p.filmography.length
            ? table(
                "Title|Year|Studio|Origin|Worldwide Gross",
                p.filmography.slice(0, 20).map((f) => [
                  esc(f.title) + estBadge(f),
                  f.year,
                  esc(f.studio),
                  f.historical ? "Historical" : f.coProduction ? "Co-Production" : "Simulated",
                  money(f.gross),
                ]),
              )
            : "<p>No released credits yet.</p>"),
      );
    }
  }

  return (
    detailHtml +
    panel(
      "All-Time Producers Leaderboard",
      "<p>Credited film producers ranked by box office and awards (Best Picture &amp; Producer of the Year). Studio executives are tracked separately unless holding dual producer credits.</p>" +
        select("Sort producers by", "producerSort", PRODUCER_SORTS, sortBy) +
        table(
          "Rank|Producer|Affiliation|Credits|Lifetime WW Gross|Avg Gross|Best Picture|Nods",
          board.map((p, idx) => [
            idx + 1,
            btn(esc(p.name), "inspectProducer", String(p.id), "link") +
              (p.dualExecutive ? ' <small title="Also holds Studio Executive role">(Exec+Prod)</small>' : ""),
            esc(p.studioAffiliation),
            p.creditsCount,
            money(p.lifetimeGross),
            money(p.averageGross),
            p.bestPictureWins + "W / " + p.bestPictureNods + "N",
            p.totalNods + p.totalWins,
          ]),
        ),
    )
  );
}
