import { franchiseDisplay } from "./franchise-names.js";
import { beginRenderCache, endRenderCache } from "./render-cache.js";
import { BRAND_NAME_MAX, brandOptions, canDeleteBrand, franchiseDeleteBlockers, isDeletedBrand, isListedBrand, listedBrands } from "./franchises.js";
import { facilityCountLabel } from "./production.js";
import { retrospectiveText, biographyFilename } from "./retrospective.js";
import { buildBiographyPdf } from "./retrospective-pdf.js";
import { filmFounderRoles, hasCompletedDraft, presidentTalents, PRESIDENT_TALENTS, careerLeaderboard } from "./career.js";
import { BIRTH_MONTHS, defaultBirthYear, formatFounderAge } from "./founder-age.js";
import { initPresidentComp, CREATIVE_FEE_ROLES, presidentSalary } from "./president-comp.js";
import { studioDirectoryPanel } from "./history-ui.js";
import {
  personalCareerPanel,
  founderRolesFilmPanel,
  industryEventsPanel,
  realEstatePanel,
  novuxPanel,
  multiFormatSelectorHtml,
  reReleasePanel,
  reReleaseRunPanel,
  exhibitorLicenseQuoteHtml,
  filteredPersonalFilmography,
  formatPersonalFilmographyText,
} from "./phase4a-ui.js";
import {
  ipPortfolioPanel,
  televisionPanel,
  tvLinkFranchiseOptionsHtml,
  tvAwardsPanel,
  ipLicenseDealPreviewText,
} from "./phase4b-ui.js";
import { tvPartnerOptions } from "./tv.js";
import { capTableAndStartupPanel, cSuiteExecutivesPanel, opexAndRestructuringPanel, subsidiaryLeadershipPanel } from "./phase4c-ui.js";
import { previewDepartmentStaffing, MAX_DEPT_HEADCOUNT, resolveOpexSubTab } from "./opex.js";
import { managementHubPanel, sandboxExpansionPanel } from "./phase4d-ui.js";
import { formatExecutiveSummaryText } from "./management.js";
import { industryArchivesHubPanel } from "./film-database-ui.js";
import { filmDbIdForSim, filmDbIdForHistorical } from "./film-database.js";
import { START_PRESET_LIST } from "./startup-finance.js";
import { normalizeName } from "./roster.js";
import {
  newTalentDirectory,
  nextTalentSort,
  talentPageHtml,
  talentResultsHtml,
} from "./talent-page-ui.js";
import { hasRole, roleSkill } from "./talent.js";
import { MAX_CAST, CAST_ROLES, castEntries, castPersonName, presidentActsIn, presidentCastRole } from "./casting.js";
import {
  UNIVERSE_STATUSES,
  CROSSOVER_TYPES,
  CROSSOVER_LABELS,
  FYC_FOCUSES,
  getUniverse,
  getPhase,
  allPhases,
  primaryBrandOf,
  participatingBrandsOf,
  filmUniverse,
  universeBrands,
  universeStats,
  franchiseStats,
  franchiseTvSeries,
  universeTvSeries,
} from "./universes.js";
import { syncIpPortfolio } from "./ip.js";
import {
  tvSeriesBrand,
  filmBoostForTv,
  tvShowCrossMediaStrength,
} from "./tv.js";
import {
  VIRTUAL_STAGES,
  initFacilities,
  initProducers,
  virtualStageInfo,
  filmingCapacity,
  postCapacity,
  activeFilming,
  activePost,
  facilityUpgradeCost,
  facilityWeeklyUpkeep,
  studioValuation,
  eraConditions,
  actorAvailability,
} from "./production.js";
import { edition } from "./editor.js";
import {
  generateFinancialReport,
  formatFinancialReportText,
} from "./corporate.js";
import { operatingDivisionBenefits } from "./operating-division-benefits.js";
import {
  acquisitionsPanel,
  equityAndCompPanel,
  expirationAlertsPanel,
  bulkProductionPanel,
  coProductionPanel,
  subsidiaryBadge,
  filmLabelBadges,
  filmDistributorBadge,
  subsidiaryPickerField,
  filmLabelControlsHtml,
  visualReleaseCalendarPanel,
  autoLicensingPanel,
  financialReportModal,
  financeOverviewPanel,
  normalizeFinanceOverviewSubTab,
} from "./corporate-ui.js";
import { journal } from "./press-ui.js";
import { AUDIENCES, canEditFilmAudience, filmAudience } from "./audience.js";
let paper = {};
const publication = () => journal(s, paper, { btn, esc, select });
import {
  roles,
  deals,
  live,
  remaining,
  commitment,
  reservations,
  eligible,
  salary,
  salarySchedule,
  inspectDeal,
  payments,
} from "./agreements.js";
import { target, windowInfo, future } from "./windows.js";
import { openingRange } from "./engine.js";
import { resolveBuyer } from "./acquisition-buyers.js";
import { board, timelines, metrics } from "./legacy.js";
import { studioDisplayNameAt } from "./history.js";
import {
  money,
  exact,
  updatePreview,
  decorateInputs,
  dollars,
} from "./currency.js";
import {
  sandboxUI,
  applyPreset,
  managePreset,
  ballotOptions,
  fillSandboxLazyDetails,
  fillSandboxLazySelect,
  SANDBOX_CONTROLS_TABS,
} from "./sandbox-ui.js";
import { convert } from "./sandbox.js";
let sandboxSetup = false;
const boxUI = () => sandboxUI(s, { esc, field, select, btn, panel, form, go });
const auto = () => (s?.rules ? 4 : 0);
import { screens, nextFestCircuitSort } from "./industry-ui.js";
import { create, date, genres, sum } from "./world.js";
import {
  scheduleRivals,
  command,
  quote,
  active,
  free,
  freeForFilm,
  fee,
  profit,
  gross,
  reserve,
  available,
  credit,
  lineAvailable,
} from "./engine.js";
import {
  save,
  snapshot,
  load, slotSummary,
  remove,
  SaveConflict,
  encode,
  serializeSaveFile,
  parseSaveFile,
  suggestedSaveFilename,
  writeRawSlot,
} from "./saves.js";
import {
  cloudClient,
  CloudConflictError,
  slotIdForIndex,
  computeChecksumHex,
} from "./cloud-saves.js";
import { createAutoSyncScheduler } from "./cloud-autosync.js";
import {
  renderExportImportBar,
  renderCloudSavesPanel,
} from "./cloud-saves-ui.js";
const app = document.querySelector("#app"),
  toast = document.querySelector("#toast");
import { conventionSeason, conventionQuote } from "./studio.js";
import { renderSlateSvg, initSlatePresentations } from "./slate-presentation.js";
import {
  createDefaultBuilderState,
  buildActiveSpecFromState,
  applyPresetToBuilder,
  addTeaserToBuilder,
  slatePresentationModal,
  slugFilename,
  exportSlateSvgFile,
  exportSlatePngFile,
  SLATE_BUILDER_FIELD_MAP,
  SLATE_LIVE_PREVIEW_FIELDS,
  applySlateBuilderField,
  refreshSlateLivePreview,
} from "./slate-presentation-ui.js";
import { setWindowsStatus, setWindowsPage, getWindowsView, setWindowsResult } from "./streaming-ui.js";
import { office, setStreamingTab, setStreamingMarket, setCatalogView, setAgreementsPage, setWindowsQuery, getStreamingMarket, getCatalogView, setAnnualReportYear, setAnnualReportTab, setAnnualReportCopied, resetAnnualReportView, formatClosedAnnualReportText } from "./empire-ui.js";
import { getIpMarketCatalog } from "./ip-market-ui.js";
import { corporateLifePanel } from "./corporate-life-ui.js";
import { distributionPanel, filmDistributionAssignmentHtml, setDistributionTab, setSelectedAgreement, setAgreementBookingPage, setSelfBookingPage, agreementEntitySuffix, syncDistributionDealForm, syncDistributionDealForms, syncFormatClauseFields } from "./distribution-ui.js";
import { filmEligibleForDistributionAssignment, initDistribution, listAgreements, agreementsForFilm } from "./distribution.js";
import {
  filmDetailTabsHtml,
  filmDetailHeaderHtml,
  filmFinanceKpisHtml,
  filmReleaseMetricsHtml,
  filmCreditsHtml,
  nearbyCompetitionHtml,
  normalizeFilmDetailTab,
  firstRunAssignmentLines,
  firstRunBookingPreview,
  soldIndieFilmDetailHtml,
} from "./film-detail-ui.js";
import { releaseCalendarHtml, weeklyBoxOfficeHtml, chartFilmTitle } from "./charts-ui.js";
import { isSoldIndieFilm } from "./indie-auction.js";
import { isSoldStudioFilm } from "./sold-film.js";
import { staffProducersFilmPanel } from "./staff-producers.js";
import { defaultRuntimeForGenre, RUNTIME_MIN, RUNTIME_MAX } from "./runtime.js";
import { defaultSlateView, nextSlateSort, slateTableHtml, sortSlate } from "./slate-table.js";
let suite;
let slateView = defaultSlateView();
let p3bState = { studioView: "studios", selectedStudio: null, studioTab: "overview", studioFilmType: "All", studioFilmQuery: "", studioFilmSort: "gross", studioFilmPage: 1, producerSort: "lifetimeGross", selectedProducer: null };
let p4aState = { talentPageTab: "roster", careerSubTab: "overview", careerInnerTabs: {}, wealthSubTab: "summary", creditSubTab: "overview", personalLedgerQuery: "", personalLedgerCategory: "all", personalLedgerYear: "all", personalLedgerSort: "date", personalLedgerDir: "desc", personalLedgerPage: 1, careerRole: "All", careerFilmStatus: "All", careerFilmKind: "All", careerFilmGenre: "All", careerFilmYear: "All", careerFilmSort: "newest", careerFilmQuery: "", careerFilmOffset: 0, careerFilmViewAll: false, careerFilmCopied: false, careerLbRole: "All", careerLbSort: "totalGross", careerLbQuery: "", careerLbPage: 1, talentTab: "overview", talentFilmSource: "All", talentFilmRole: "All", personalWealthCat: "all", personalWealthPrice: "all", personalWealthAffordable: false, personalWealthQuery: "", novuxTab: "rd", moonshotFocus: "", moonshotGroup: "all", moonshotStatus: "all", novuxDealTech: "", novuxDealCompany: "0", novuxDealFilm: "", novuxDealYears: "3", novuxDealCustomTitle: "", novuxDealPartnerType: "studio", novuxDealExhibitor: "", novuxDealExhibitorTech: "", novuxDealScreens: "", realEstateSubTab: "portfolio", realEstatePendingSell: null, realEstateQty: {}, realEstatePortfolioQuery: "", realEstateOwnership: "all", realEstateCategory: "all", realEstateStatus: "all", realEstateSort: "default", realEstateView: "list", realEstateRenameId: null };
let p4bState = { ipSubTab: "portfolio", ipLicenseIpId: "", ipContractsTab: "active", ipContractsIpFilter: "all", ipContractsPage: { active: 1, adaptations: 1, activity: 1 }, tvSubTab: "shows", tvShowsTab: "active", tvEditSeriesId: "", tvDrafts: {}, tvOpenLinkId: "", tvLinksQuery: "", tvLinksPage: 1, tvRenewal: null, tvEarningsPeriod: "quarter", tvEarningsShowAll: false, tvEarningsOpen: [] };
let p4dState = { execSubView: "overview", execPeriod: "trailing_52w", execScope: "consolidated", execCopied: false, marketQuery: "", marketHideZero: false, marketPeriod: "annual", marketSort: "annualGross", marketDir: "desc", acquisitionsSubTab: "publishers", maDiligenceTarget: null, corpLifeTab: "culture", corpLifeCultureTab: "profile", corpLifeScale: "standard", corpLifeHistPage: 1, opexSubTab: "overhead", deptDemandOpen: null, industryHubTab: "filmDb", rankingsSub: "top250", selectedFilmId: null, filmDbReturn: null, filmDbQuery: "", filmDbOrigin: "All", filmDbGenre: "All", filmDbDecade: "All", filmDbSort: "community", filmDbOffset: "0", top250Offset: "0", archiveYear: null, compareA: null, compareB: null, compareC: "", backlotQuery: "", backlotTopic: "All Topics", backlotSection: "All News", calQuery: "", calType: "All", calSort: "week", calDir: "asc", calPage: 1, prodQuery: "", prodKind: "All", prodStatus: "All", prodSort: "title", prodDir: "asc", prodPage: 1, festSort: "week", festDir: "asc", festSubTab: "", festAcqDetailId: null, capTableTab: "cap", capTableDismissedAlert: "", ipoSubTab: "overview", ipoTicker: "", ipoFloatPct: 20, ipoTargetLow: "", ipoTargetHigh: "", ipoConfirm: false, splitKind: "forward", splitFactor: 2, splitConfirm: false };
let franchiseRename = { id: null, draft: "", error: "" };
let sandboxControlsTab = "controls";
let sandboxControlsScroll = null;
const pages = [
  "Dashboard",
  "Productions",
  "Script Marketplace",
  "Talent",
  "Franchises",
  "Release Calendar",
  "Box Office",
  "Film Library",
  "Finances",
  "Industry News",
  "Saved games",
  "Industry Events",
  "Awards",
  "Marketing",
  "Film Festivals",
  "Records & Statistics",
  "Roadmaps",
  "Film Licensing",
  "Sandbox Controls",
  "Studio Legacy",
  "Contracts",
  "IP Marketplace",
  "Streaming",
  "Executives",
  "Annual Reports",
  "Personal Career",
  "Real Estate",
  "IP & Licensing",
  "Television",
  "Cap Table & Startup",
  "C-Suite Executives",
  "OpEx & Restructuring",
  "Studio Archives",
  "Executive Overview",
  "Research & Development",
  "IP & Acquisitions",
  "Compensation & Talents",
  "Corporate Life",
  "Distribution Deals",
];
// Sidebar groups start collapsed; at most one group is open at a time (accordion).
let openNavGroup = null;
let s,
  page = 0,
  focus,
  detail,
  original = false,
  timer;
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const btn = (label, action, id = "", cls = "") =>
  `<button type="button" class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`;
const go = (i, label = pages[i]) => btn(label, "page", i);
const field = (label, key, value = "", min, max = 100000, step, maxlength = 150) =>
  `<label>${label}<input required name="${key}" value="${esc(value)}" ${min == null ? 'maxlength="' + maxlength + '"' : 'type="number" min="' + min + '" max="' + max + '"' + (step != null && step !== "" ? ' step="' + step + '"' : "")}></label>`;
const optField = (label, key, value = "") =>
  `<label>${label}<input name="${key}" value="${esc(value)}" maxlength="150"></label>`;
const select = (label, key, opts, v) =>
  (opts.length > 100 &&
  [
    "writer",
    "director",
    "coDirector",
    "lead",
    "support",
    "actor",
    "person",
    "editTalent",
  ].includes(key)
    ? "<label>Find " +
      esc(label) +
      '<input type="search" data-find="' +
      key +
      '" placeholder="Type a name"></label>'
    : "") +
  `<label>${label}<select name="${key}">${opts
    .map((x) => {
      const [id, t] = Array.isArray(x) ? x : [x, x];
      return (
        '<option value="' +
        esc(id) +
        '" ' +
        (id === v ? "selected" : "") +
        ">" +
        esc(t) +
        "</option>"
      );
    })
    .join("")}</select></label>`;
const form = (action, html, label, id = "") =>
  `<form data-action="${action}" data-id="${id}">${html}<button class="gold">${label}</button></form>`;
const panel = (title, body) =>
  "<section><h3>" + title + "</h3>" + body + "</section>";
const table = (cols, rows) =>
  rows.length
    ? '<div class="scroll"><table><thead><tr>' +
      cols
        .split("|")
        .map((c) => "<th>" + c + "</th>")
        .join("") +
      "</tr></thead><tbody>" +
      rows
        .map(
          (row) =>
            "<tr>" + row.map((c) => "<td>" + c + "</td>").join("") + "</tr>",
        )
        .join("") +
      "</tbody></table></div>"
    : "<p>No entries yet.</p>";
function notify(text) {
  toast.textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => (toast.textContent = ""), 4200);
}
const summaries = [];
function remember(i, x) {
  summaries[i] = x && { studio: x.studio, week: x.week, year: x.year };
}
function read(i) {
  return summaries[i];
}
async function refreshSlots() {
  await Promise.all(
    Array.from({ length: 8 }, async (_, i) => {
      try {
        remember(i, await slotSummary(i));
      } catch {
        summaries[i] = { invalid: true };
      }
    }),
  );
}
async function persist(i, state, expected, compress = true) {
  const version = await save(i, state, expected, compress);
  remember(i, state);
  if (s && i === auto() && state === s) noteCloudAutosave(i);
  return version;
}
const cloudState = {
  authTab: "login",
  busy: false,
  error: "",
  status: "",
  slots: [],
  loaded: false,
  conflict: null,
  autoSync: cloudClient.getAutoSync(),
  autoSyncState: null,
};

// Background cloud auto-sync of the active game's Autosave slot. Only ever runs
// after the local autosave has been written, and is never awaited by gameplay.
let cloudAutoSyncRenders = false;
const cloudAutoSync = createAutoSyncScheduler({
  isEnabled: () => cloudClient.isSignedIn() && cloudState.autoSync,
  upload: ({ slotIndex }) => backgroundUploadAutosave(slotIndex),
  onChange: (st) => {
    cloudState.autoSyncState = st;
    // Re-render only when the Cloud Saves panel is on screen, and never while a
    // form field has focus (so typing is not interrupted).
    if (!cloudAutoSyncRenders) return;
    if (!app.querySelector("[data-cloud-sync-status]")) return;
    const el = document.activeElement;
    if (el && app.contains(el) && ["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName)) return;
    render();
  },
  onConflict: ({ error }) => {
    cloudState.error = "";
    notify("Cloud Autosave conflict detected — background sync paused until you choose Keep Local or Load Cloud.");
    void error;
  },
  onAuthError: () => {
    notify("Cloud Saves session expired — sign in again to resume background sync.");
  },
  onError: ({ error }) => {
    cloudState.error = error?.message || "Background cloud sync failed.";
  },
});
cloudAutoSyncRenders = true;

async function backgroundUploadAutosave(slotIndex) {
  const slotId = slotIdForIndex(slotIndex);
  if (!slotId) throw Object.assign(Error("Invalid save slot."), { status: 400 });
  const snap = await snapshot(slotIndex);
  if (!snap?.state || !snap?.version) throw Object.assign(Error("No local autosave found."), { status: 400 });
  const targetState = snap.state;
  let res;
  try {
    res = await cloudClient.uploadSave({
      slotId,
      payload: snap.version,
      studioName: targetState.studio,
      mode: targetState.mode,
      year: targetState.year,
      week: targetState.week,
      schemaVersion: 1,
      force: false,
    });
  } catch (err) {
    if (err instanceof CloudConflictError) {
      // Never overwrite a newer cloud save from the background.
      cloudState.conflict = {
        direction: "upload",
        slotIndex,
        slotId,
        background: true,
        local: { studio: targetState.studio, year: targetState.year, week: targetState.week },
        cloud: err.cloud,
      };
    }
    throw err;
  }
  if (res?.slot) {
    cloudState.slots = [res.slot, ...cloudState.slots.filter((x) => x.slot !== res.slot.slot)];
  }
  if (cloudState.conflict?.slotId === slotId) cloudState.conflict = null;
  return res;
}

/** Called after a local autosave of the active game's Autosave slot succeeded. */
function noteCloudAutosave(slotIndex) {
  try {
    if (!s || slotIndex !== auto()) return;
    if (!cloudClient.isSignedIn() || !cloudState.autoSync) return;
    cloudAutoSync.noteLocalAutosave({ slotIndex, week: s.week });
  } catch {
    /* Cloud sync must never affect local play */
  }
}

async function refreshCloudSaves({ silent = false } = {}) {
  if (!cloudClient.isSignedIn()) {
    cloudState.slots = [];
    cloudState.loaded = false;
    return;
  }
  cloudState.busy = true;
  if (!silent) {
    cloudState.error = "";
    render();
  }
  try {
    const res = await cloudClient.listCloudSaves();
    cloudState.slots = res?.slots || [];
    cloudState.loaded = true;
    if (!silent) cloudState.error = "";
  } catch (err) {
    if (!silent) cloudState.error = err?.message || "Failed to refresh cloud saves.";
  } finally {
    cloudState.busy = false;
    render();
  }
}

async function uploadLocalSlotToCloud(slotIndex, { force = false, silent = false } = {}) {
  const slotId = slotIdForIndex(slotIndex);
  if (!slotId) throw Error("Invalid save slot.");
  const snap = await snapshot(slotIndex);
  const targetState = snap?.state || (slotIndex === auto() ? s : null);
  if (!targetState) throw Error("No local save found in that slot.");
  const payload = snap?.version || encode(targetState);

  cloudState.busy = true;
  if (!silent) {
    cloudState.error = "";
    cloudState.status = "";
    render();
  }
  try {
    const res = await cloudClient.uploadSave({
      slotId,
      payload,
      studioName: targetState.studio,
      mode: targetState.mode,
      year: targetState.year,
      week: targetState.week,
      schemaVersion: 1,
      force,
    });
    cloudState.conflict = null;
    cloudAutoSync.noteExternalSync(slotIndex, targetState.week);
    if (res?.slot) {
      cloudState.slots = [
        res.slot,
        ...cloudState.slots.filter((x) => x.slot !== res.slot.slot),
      ];
    }
    cloudState.status = res?.unchanged
      ? "Cloud save is already up to date."
      : `Uploaded ${targetState.studio} to Cloud Saves.`;
    if (!silent) notify(cloudState.status);
  } catch (err) {
    if (err instanceof CloudConflictError) {
      cloudState.conflict = {
        direction: "upload",
        slotIndex,
        slotId,
        local: {
          studio: targetState.studio,
          year: targetState.year,
          week: targetState.week,
        },
        cloud: err.cloud,
      };
      cloudState.error = "";
      notify("Cloud save conflict detected — choose Keep Local or Load Cloud.");
    } else {
      cloudState.error = err?.message || "Cloud upload failed.";
      if (!silent) notify(cloudState.error);
    }
  } finally {
    cloudState.busy = false;
    render();
  }
}

async function downloadCloudSlotToLocal(slotIndex, { force = false } = {}) {
  const slotId = slotIdForIndex(slotIndex);
  if (!slotId) throw Error("Invalid save slot.");
  cloudState.busy = true;
  cloudState.error = "";
  cloudState.status = "";
  render();
  try {
    const res = await cloudClient.downloadSave(slotId);
    const localSnap = await snapshot(slotIndex).catch(() => null);
    const localSummary = read(slotIndex);
    if (!force && localSummary && !localSummary.invalid && localSnap?.version) {
      const localChecksum = await computeChecksumHex(localSnap.version);
      if (
        cloudClient.hasLocalPullConflict({
          slotId,
          localSummary,
          localChecksum,
          cloudMeta: res.slot,
        })
      ) {
        cloudState.conflict = {
          direction: "download",
          slotIndex,
          slotId,
          local: localSummary,
          cloud: res.slot,
          downloadedPayload: res.payload,
        };
        cloudState.busy = false;
        notify("Local save differs from Cloud — choose Keep Local or Load Cloud.");
        render();
        return;
      }
    }
    const { state: imported, version } = await writeRawSlot(slotIndex, res.payload);
    remember(slotIndex, imported);
    if (res.slot) cloudClient.setSyncRecord(slotId, res.slot);
    cloudState.conflict = null;
    s = imported;
    lastAutosave = slotIndex === auto() ? version : undefined;
    cloudAutoSync.reset();
    cloudState.status = `Loaded ${imported.studio} from Cloud Saves.`;
    notify(cloudState.status);
    navigate(0);
  } catch (err) {
    cloudState.error = err?.message || "Failed to load Cloud save.";
    notify(cloudState.error);
  } finally {
    cloudState.busy = false;
    render();
  }
}

function copyTextFallback(text, okMessage = "Biography copied to clipboard") {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    if (ok) notify(okMessage);
    return ok;
  } catch {
    return false;
  }
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function triggerDownloadFile(filename, text) {
  const blob = new Blob([text], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slots() {
  return [0, 1, 2, 3, 4, 5, 6, 7]
    .map((i) => {
      const x = read(i);
      if (x?.invalid)
        return (
          '<div class="row">Unreadable ' +
          (i >= 4 ? "Sandbox" : "Career") +
          " save " +
          (i % 4) +
          " " +
          btn("Delete", "delete", i) +
          "</div>"
        );
      if (!x && (!s || i < auto() || i >= auto() + 4)) return "";
      return (
        '<div class="row"><strong>' +
        (i >= 4 ? "Sandbox · " : "") +
        (i % 4 ? "Slot " + (i % 4) : "Autosave") +
        "</strong> " +
        (x ? esc(x.studio) + " · " + date(x) : "Empty") +
        "<span>" +
        (x ? btn("Load", "load", i) + btn("Export", "exportSave", i) + btn("Delete", "delete", i) : "") +
        (x && i < 4 ? btn("Copy to Sandbox", "convert", i) : "") +
        (i % 4 && s && i >= auto() && i < auto() + 4
          ? btn("Save", "save", i)
          : "") +
        "</span></div>"
      );
    })
    .join("");
}
const logo = '<div class="logo"><i>✦</i> Studio Empire</div>';
function setup() {
  return `<main class="start"><div class="poster"><small>INDEPENDENT PICTURES</small><h1>Studio<br><em>Empire</em></h1><p>From first draft to opening night.</p><div class="city">${[36, 52, 28, 72, 44, 62, 95, 60, 38, 75, 42, 58, 30].map((h) => '<i style="height:' + h + '%"></i>').join("")}</div></div><article><small>PRODUCER’S OFFICE</small><h2>Found your studio</h2>${btn("Career Mode", "mode", 0, !sandboxSetup ? "gold" : "")}${btn("Sandbox Mode", "mode", 1, sandboxSetup ? "gold" : "")}${
    sandboxSetup
      ? boxUI().setup()
      : form(
          "new",
            field("Studio name", "studio", "Meridian Pictures") +
            field("Producer", "producer", "Alex West") +
            field("Starting year", "year", 2026, 1900, 2200) +
            select("Birth month", "birthMonth", BIRTH_MONTHS, 1) +
            field("Birth year", "birthYear", defaultBirthYear(2026), 1800, 2199) +
            select("Film history", "timeline", timelines, "historical") +
            select(
              "Starting preset",
              "startPreset",
              [["", "Custom Capital"], ...START_PRESET_LIST.map((p) => [p.id, p.label])],
              "",
            ) +
            field("Capital ($K, thousands)", "cash", 10000, 0, 1000000) +
            select(
              "Difficulty",
              "level",
              [
                [0, "Easy · +25% cash"],
                [1, "Standard"],
                [2, "Hard · −25% cash"],
              ],
              1,
            ),
          "Open studio →",
        )
  }<p>Money inputs are entered in $K (thousands of dollars): 1500 = $1.5M, 50000 = $50M. Progress saves automatically on this device.</p>${s ? btn("Back to studio", "page", 0) : ""}${[0, 1, 2, 3, 4, 5, 6, 7].some((i) => read(i)) ? slots() : ""}${renderExportImportBar({ btn, esc, hasActiveGame: !!s, autoIndex: s ? auto() : 0 })}${renderCloudSavesPanel({ panel, btn, esc, session: cloudClient.getSession(), cloudState, readLocal: read, hasActiveGame: !!s, autoIndex: s ? auto() : 0, compact: true })}</article></main>`;
}
const person = (id) =>
  id === "PLAYER"
    ? btn("<strong>" + esc(s.producer || "President") + "</strong> (President)", "page", 25, "link")
    : s.people[id]
      ? btn(esc(s.people[id].name), "openPerson", id, "link")
      : "TBA";
const filmLink = (f) =>
  btn(esc(f.title) + (f.manual ? " †" : ""), "film", f.id, "link") +
  filmLabelBadges(s, f, esc) +
  filmDistributorBadge(s, f, esc);
const franchises = () => brandOptions(s);
const liveCharacter = (c) => !isDeletedBrand(s.brands?.[c.brand]);
const attach = (f) =>
  !f.distributionOnly &&
  !f.brands.length &&
  franchises().length &&
  f.stage !== "Cancelled" &&
  !isSoldStudioFilm(f)
    ? form(
        "attach",
        select("Franchise", "brand", franchises()),
        "Add film",
        f.id,
      )
    : "";
const stats = (items) =>
  '<div class="stats">' +
  items
    .map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>")
    .join("") +
  "</div>";
const list = (films) =>
  table(
    "Production|Audience|Stage|Progress|Spent|Receipts",
    films.map((f) => [
      filmLink(f),
      filmAudience(f),
      f.event ? "⚠ Decision" : f.hold ? "On hold" : f.stage,
      f.left
        ? '<progress max="' +
          f.duration +
          '" value="' +
          (f.duration - f.left) +
          '"></progress> ' +
          f.left +
          " wk"
        : f.stage === "In theaters"
          ? activeReRelease(f)
            ? "Re-release · wk " + (activeReRelease(f).weekly?.length || 1)
            : f.weekly.length + " wk"
          : "—",
      money(f.cost),
      money(f.revenue),
    ]),
  );
const slate = () => s.films.filter(active);
const orderedSlate = () => sortSlate(slate(), slateView);
const slateList = (films) =>
  slateTableHtml(films, slateView, { btn, filmLink, esc });
const actions = () =>
  btn("+ Original project", "original", "", "gold") + go(2, "Buy a script");
const feed = (n) =>
  s.news
    .slice(0, n)
    .map(
      (x) =>
        '<div class="line"><small>' +
        date(s, x.week) +
        "</small> " +
        esc(x.text) +
        "</div>",
    )
    .join("");
function calendar(n) {
  return releaseCalendarHtml(s, n, { table, filmLink, esc, money });
}
function rankings(n) {
  return weeklyBoxOfficeHtml(s, n, { table, filmLink, esc, money });
}
import { catalog } from "./catalog.js";
import { rememberEducationDraft, quotedCollegeTuition, educationDraft } from "./personal-life-ui.js";
import { refreshPersonalCreditPreview, convertPersonalCreditDollarPayload } from "./personal-credit-ui.js";
import { canFinanceTuition } from "./personal-credit.js";
import { personalMoney } from "./personal-wealth.js";
import { degreeMaxYears } from "./universities.js";
import { graduateEnrollmentBlocked, initPersonalLifeJournal } from "./personal-life.js";
import { activeReRelease, novuxProductionModifiers } from "./novux.js";
let industry;
const libraryScreen = () =>
  catalog(s, filters, { esc, select, btn, stats, panel, go, table });
const contractFields = (writer = false) =>
  "<details><summary>Negotiate contract terms</summary><p>Each signing earns the selected terms. Performance pays at 75 critics. Box bonus pays at $5M worldwide.</p>" +
  field("Performance bonus ($K, thousands)", "bonus", 0, 0, 1000) +
  field("Box bonus ($K, thousands)", "box", 0, 0, 1000) +
  field("Profit share (%)", "backend", 0, 0, 5) +
  '<label><input type="checkbox" name="exclusive"> Exclusive for 52 weeks</label>' +
  (writer
    ? ""
    : '<label><input type="checkbox" name="sequel"> Lock sequel fee for two years</label>') +
  '<label><input type="checkbox" name="control"> Creative control prevents cuts</label></details>';
function chase(f) {
  const rows = board(s),
    i = rows.findIndex((x) => (f ? x.id === f.id : x.origin === "Your studio")),
    top = rows[0];
  if (f && i < 0) return "";
  const count = rows
    .slice(0, 10)
    .filter((x) => x.origin === "Your studio").length;
  const gap = (x) => dollars(x.gross - rows[i].gross + 1);
  return panel(
    "Race to #1",
    (top
      ? "<strong>" + esc(top.title) + " · " + dollars(top.gross) + "</strong>"
      : "Set the first worldwide record.") +
      "<p>" +
      (i < 0
        ? "Release a film in theaters to enter the chart."
        : esc(rows[i].title) +
          " · #" +
          (i + 1) +
          (i === 0
            ? " · World record holder"
            : " · " +
              gap(top) +
              " to take #1" +
              (i > 1
                ? " · " +
                  gap(rows[i - 1]) +
                  " to pass " +
                  esc(rows[i - 1].title)
                : ""))) +
      "</p>" +
      go(19, "All-time box office · " + count + "/10 top spots"),
  );
}
let filters = {};
let ledgerView = {
  page: 1,
  query: "",
  category: "all",
  project: "all",
  flow: "all",
  period: "all",
  year: "",
  quarter: "",
  sort: "date",
  dir: "desc",
  group: "none",
};
function legacyPage() {
  const {
    metric = "Worldwide",
    origin = "All",
    decade = "All",
    studio = "All",
    offset = "0",
  } = filters;
  const rows = board(s, metric);
  const decades = [
    ...new Set(rows.map((x) => Math.floor(x.year / 10) * 10 + "s")),
  ]
    .sort()
    .reverse();
  const list = rows
    .map((x, i) => ({ ...x, rank: i + 1 }))
    .filter(
      (x) =>
        (studio === "All" || x.studio === studio) &&
        (origin === "All" || origin === x.origin) &&
        (decade === "All" || decade === Math.floor(x.year / 10) * 10 + "s"),
    );
  const start = +offset < list.length ? +offset : 0;
  function rank(x) {
    const prev = s.legacy?.previous?.indexOf(x.id) ?? -1;
    if (metric !== "Worldwide" || x.rank > 10 || !s.legacy?.previous?.length)
      return x.rank;
    const delta = prev + 1 - x.rank;
    return (
      x.rank +
      (prev < 0
        ? " NEW"
        : delta > 0
          ? " ↑" + delta
          : delta < 0
            ? " ↓" + -delta
            : "")
    );
  }
  return (
    panel(
      "All-time box office",
      "<p>Take #1 worldwide, then see how many of the top ten you can hold. Play continues after every record.</p>" +
        "<p>" +
        esc(
          timelines.find(([id]) => id === (s.timeline ?? "foundation"))?.[1],
        ) +
        " · " +
        rows.filter((x) => x.origin === "Historical").length +
        " benchmarks. Selected grosses through July 2026, rounded to $1,000. The source column dates partial 2026 totals. Historical mode schedules post-start films as live theatrical releases. † Manual results.</p>" +
        select("Chart", "legacy_metric", metrics, metric) +
        select(
          "Show",
          "legacy_origin",
          ["All", "Your studio", "Rivals", "Historical", "Custom"],
          origin,
        ) +
        select(
          "Studio / distributor",
          "legacy_studio",
          [
            "All",
            ...new Set(
              rows
                .map((x) => x.studio)
                .filter(Boolean)
                .sort(),
            ),
          ],
          studio,
        ) +
        (studio !== "All"
          ? "<p>" +
            list.length +
            " matching films · " +
            dollars(sum(list, (x) => x.gross)) +
            " worldwide. Historical films use one studio or theatrical distributor per title and do not affect simulation revenue.</p>"
          : "") +
        select("Decade", "legacy_decade", ["All", ...decades], decade) +
        (list.length > 50
          ? select(
              "Results",
              "legacy_offset",
              Array.from({ length: Math.ceil(list.length / 50) }, (_, i) => [
                String(i * 50),
                i * 50 + 1 + "–" + Math.min(i * 50 + 50, list.length),
              ]),
              String(start),
            )
          : "") +
        (metrics.indexOf(metric) > 2
          ? "<p>Estimates use 2.5% annual ticket inflation and a $10 ticket in 2023. Adjusted totals use current game-year dollars.</p>"
          : "") +
        table(
          "Rank|Film|Year|Source|" + metric,
          list
            .slice(start, start + 50)
            .map((x) => [
              rank(x),
              btn(
                esc(x.title),
                "openFilmDb",
                x.origin === "Your studio" || x.origin === "Rivals"
                  ? filmDbIdForSim(x.id)
                  : x.origin === "Custom"
                    ? "custom:" + x.id
                    : filmDbIdForHistorical(x.title, x.year),
                x.origin === "Your studio" ? "gold" : "link",
              ) + (x.estimated ? ' <span class="badge-est" title="Estimated historical box office">Est.</span>' : ""),
              x.year,
              esc(x.studio ?? x.origin) +
                (x.reported ? " · " + esc(x.reported) : ""),
              metric === "Estimated admissions"
                ? x.value.toLocaleString()
                : dollars(x.value ?? x.gross),
            ]),
        ),
    ) +
    panel(
      "Studio legacy",
      table(
        "First achieved|Milestone",
        Object.entries(s.legacy?.wins ?? {})
          .reverse()
          .map(([key, w]) => [date(s, w), esc(key)]),
      ),
    ) +
    panel(
      "Worldwide record holders",
      table(
        "Since|Film|Source|Peak while #1",
        [...(s.legacy?.history ?? [])]
          .reverse()
          .map((x) => [
            date(s, x.week),
            esc(x.title),
            esc(x.origin),
            dollars(x.gross),
          ]),
      ),
    )
  );
}
function facilitiesPanel() {
  const fac = initFacilities(s);
  const vs = virtualStageInfo(s);
  const era = eraConditions(s);
  const rows = [
    ["Soundstages", facilityCountLabel(s, "soundstages"), "soundstages"],
    ["Production crews", facilityCountLabel(s, "crews"), "crews"],
    ["Post-production suites", facilityCountLabel(s, "postFacilities"), "postFacilities"],
    ["Virtual production", vs.name + " (Tier " + vs.tier + "/3)", "virtualStage"],
  ];
  const upgradeBtns = rows
    .map(([label, current, kind]) => {
      const cost = facilityUpgradeCost(s, kind);
      const nextLabel =
        kind === "virtualStage" && VIRTUAL_STAGES[fac.virtualStage + 1]
          ? "Build " + VIRTUAL_STAGES[fac.virtualStage + 1].name
          : "Expand " + label.toLowerCase();
      return [
        esc(label),
        esc(current),
        cost != null
          ? form(
              "upgradeFacility",
              '<input type="hidden" name="kind" value="' + kind + '">',
              nextLabel + " · " + money(cost),
            )
          : "Max tier",
      ];
    });
  return panel(
    "Studio facilities & production tech",
    stats([
      ["Filming capacity", activeFilming(s) + " / " + filmingCapacity(s)],
      ["Post capacity", activePost(s) + " / " + postCapacity(s)],
      ["Virtual stage", vs.name],
      ["Facility upkeep", money(facilityWeeklyUpkeep(s)) + "/wk"],
    ]) +
      "<p>" +
      esc(vs.description) +
      " · " +
      esc(era.eraLabel) +
      " (avg ticket $" +
      era.ticketPrice.toFixed(2) +
      ")</p>" +
      table("Facility|Current|Upgrade", upgradeBtns),
  );
}
function dashboard() {
  const val = studioValuation(s);
  return (
    chase() +
    stats([
      ["Cash", money(s.cash)],
      ["Valuation", money(val.total)],
      ["WIP productions", money(val.wip)],
      ["Reputation", s.rep + " / 100"],
      ["Active films", slate().length],
      ["Filming capacity", activeFilming(s) + " / " + filmingCapacity(s)],
    ]) +
    panel(
      "Production slate",
      actions() +
        (slate().length
          ? slateList(slate())
          : "<p>Start with a screenplay. Keep funds for talent, post-production and a release campaign.</p>"),
    ) +
    '<div class="grid">' +
    panel("Upcoming releases", calendar(5)) +
    panel(
      "Studio wire",
      feed(5) +
        detailBox(
          "Internal archive",
          s.archive
            .slice(-100)
            .reverse()
            .map((x) => "<p>" + date(s, x.week) + " · " + esc(x.text) + "</p>")
            .join("") + feed(150),
        ),
    ) +
    "</div>" +
    expirationAlertsPanel(s, { panel, table, btn, esc }) +
    industry.brief() +
    panel("Weekly box office", rankings(5))
  );
}
function newFilm() {
  return panel(
    "Commission an original",
    form(
      "create",
      field("Working title", "title") +
        select("Genre", "genre", genres) +
        select("Secondary", "secondary", ["", ...genres]) +
        field("Premise", "premise", "", undefined, undefined, undefined, 1000) +
        select("Audience", "audience", AUDIENCES, "Adults") +
        select("Rating", "rating", ["G", "PG", "PG-13", "R"], "PG-13") +
        field(
          "Budget ($K, thousands)",
          "budget",
          1800,
          200,
          s.rules ? 100000000 : 750000,
        ) +
        select("Franchise", "brand", [["", "Standalone"], ...franchises()]) +
        select("Installment", "kind", [
          "Original",
          "Sequel",
          "Prequel",
          "Spin-off",
          "Reboot",
          "Crossover",
        ]) +
        select("Crossover partner", "other", [["", "None"], ...franchises()]) +
        (franchises().length >= 3
          ? detailBox(
              "Additional crossover franchises",
              s.brands
                .filter((b) => !b.deleted && !b.archived)
                .map((b) => checkbox("crossover_" + b.id, b.title, false))
                .join(""),
            )
          : "") +
        subsidiaryPickerField(s, select),
      "Plan film",
    ),
  );
}
function market() {
  return panel(
    "Screenplays · refresh in " + (8 - (s.week % 8)) + " weeks",
    table(
      "Script / premise|Writer|Genre|Audience|Potential|Budget|Rights",
      s.market.map((x) => [
        "<b>" + esc(x.title) + "</b><p>" + esc(x.premise) + "</p>",
        person(x.writer),
        x.genre,
        filmAudience(x),
        x.potential + "/100",
        money(x.budget),
        btn("Buy " + money(x.price), "buy", x.id),
      ]),
    ),
  );
}
const checkbox = (key, label, on = false) =>
  '<label><input type="checkbox" name="' +
  key +
  '" ' +
  (on ? "checked" : "") +
  "> " +
  esc(label) +
  "</label>";
const detailBox = (label, html) =>
  "<details><summary>" + label + "</summary>" + html + "</details>";
const obligation = () => (s.rules?.freeCast ? 0 : sum(deals(s), commitment));
function dealLabel(a) {
  const p = s.people[a.person];
  return esc(
    [
      p.name,
      a.status,
      a.universe != null
        ? "Universe: " + (getUniverse(s, a.universe)?.title || "Shared Universe")
        : a.brand == null
          ? "Studio"
          : s.brands[a.brand].title,
      s.characters.find((c) => c.id === a.character)?.name,
      remaining(a) + " unassigned",
      date(s, a.end),
    ]
      .filter(Boolean)
      .join(" · "),
  );
}
function dealView(a) {
  const p = s.people[a.person],
    { paid, bonus } = payments(s, a);
  const terms =
    "<p>" +
    esc(a.types.join(", ")) +
    " · " +
    a.count +
    " guaranteed + " +
    a.options +
    " optional · " +
    money(a.base) +
    " per film + " +
    a.raise +
    "% compounded per appearance · signing " +
    money(a.signing) +
    " · performance " +
    money(a.bonus) +
    " · backend " +
    a.backend +
    "% · exit " +
    a.penalty +
    "% · " +
    date(s, a.start) +
    " – " +
    date(s, a.end) +
    (a.exclusive ? " · Exclusive" : "") +
    (a.priority ? " · Priority" : "") +
    "</p>";
  const controls =
    a.status === "Proposed"
      ? btn("Submit offer", "submitDeal", a.id) +
        btn("Withdraw", "dropDeal", a.id)
      : a.status === "Under negotiation"
        ? btn("Accept counter " + money(a.counter), "acceptDeal", a.id) +
          btn("Withdraw", "dropDeal", a.id)
        : "";
  const assigned = a.slots.filter((x) => !x.done).length;
  return panel(
    dealLabel(a),
    terms +
      controls +
      (live(a) || a.signed != null
        ? stats([
            ["Completed", a.slots.length - assigned],
            ["Assigned", assigned],
            ["Paid", money(paid)],
            [
              "Guaranteed balance",
              money(s.rules?.freeCast ? 0 : commitment(a)),
            ],
            ["Potential bonuses", money(s.rules?.noPenalties ? 0 : bonus)],
          ]) +
          table(
            "Appearance|Film|Role|Fee|Progress",
            a.slots.map((x) => [
              x.n,
              filmLink(s.films.find((f) => f.id === x.film)),
              x.role,
              money(x.price),
              x.done ? "Completed" : x.started ? "In production" : "Reserved",
            ]),
          )
        : "") +
      (live(a)
        ? "<p>" +
          (free(s, p) ? "Available" : "Booked") +
          (a.risk ? " · Schedule at risk" : "") +
          (a.request ? " · Raise requested" : "") +
          (a.end - s.week <= 13 ? " · Expiring soon" : "") +
          " · Next salary " +
          money(salary(a)) +
          " · Remaining commitment " +
          money(s.rules?.freeCast ? 0 : commitment(a)) +
          (a.options ? " · Next option " + money(salary(a, a.count + 1)) : "") +
          "</p>" +
          (a.options ? btn("Exercise option", "exerciseDeal", a.id) : "") +
          detailBox(
            "Extend or renegotiate",
            form(
              "amendDeal",
              field(
                "Total guaranteed",
                "count",
                a.count,
                s.rules ? 1 : a.count,
                1000,
              ) +
                (s.rules
                  ? field("Optional", "options", a.options, 0, 500)
                  : "") +
                field("Future base ($K, thousands)", "base", a.base, 1, 1e6) +
                field(
                  "Weeks until expiry",
                  "end",
                  a.end - s.week,
                  1,
                  Number.MAX_SAFE_INTEGER,
                ),
              "Apply amendment",
              a.id,
            ),
          ) +
          detailBox(
            "Release talent",
            form(
              "endDeal",
              select("Method", "method", ["Mutual", "Terminate"]) +
                "<p>Unilateral exit costs " +
                money(
                  s.rules?.noPenalties || s.rules?.freeCast
                    ? 0
                    : Math.ceil((commitment(a) * a.penalty) / 100),
                ) +
                " and affects loyalty and reputation.</p>",
              "End agreement",
              a.id,
            ),
          )
        : ""),
  );
}
function contracts() {
  const people = s.people
    .filter((p) => !p.retired)
    .sort((a, b) => (b.role === "Actor") - (a.role === "Actor"));
  const p =
    people.find((p) => p.id === detail) ??
    people.find((p) => !p.rivalDeal?.left && !p.options) ??
    people[0];
  return (
    panel(
      "Talent agreements",
      "<p>" +
        money(obligation()) +
        " guaranteed beyond paid fees. Unused guarantees fall due at expiry. Active agreements apply automatically when hiring eligible talent on any production, or you can pre-reserve roles in advance. Options become guaranteed when exercised.</p>" +
        detailBox(
          "New agreement",
          form(
            "proposeDeal",
            select(
              "Talent",
              "person",
              people.map((x) => [
                x.id,
                x.name +
                  " · " +
                  x.role +
                  " · " +
                  money(x.fee) +
                  (x.rivalDeal?.left
                    ? " · Rival contract"
                    : x.options
                      ? " · Legacy options"
                      : ""),
              ]),
              p?.id,
            ) +
              field("Guaranteed appearances", "count", 8, 1, 500) +
              field("Optional appearances", "options", 0, 0, 500) +
              field(
                "Base per appearance ($K, thousands)",
                "base",
                p?.fee || 1,
                1,
                1e6,
              ) +
              field("Signing bonus ($K, thousands)", "signing", 0, 0, 1e8) +
              field(
                "Compounding salary increase per appearance (%)",
                "raise",
                5,
                0,
                100,
              ) +
              field(
                "Performance at 75 critics ($K, thousands)",
                "bonus",
                0,
                0,
                1000,
              ) +
              field("Profit share (%)", "backend", 0, 0, 5) +
              field("Start in weeks", "start", 0, 0, Number.MAX_SAFE_INTEGER) +
              field("Expire in weeks", "end", 520, 1, Number.MAX_SAFE_INTEGER) +
              field("Early exit (% unpaid)", "penalty", 25, 0, 100) +
              select("Franchise scope", "brand", [
                ["", "Studio-wide"],
                ...brandOptions(s),
              ]) +
              select("Shared universe scope", "universe", [
                ["", "None (franchise or studio-wide)"],
                ...(s.universes || []).map((u) => [u.id, u.title]),
              ]) +
              select("Character", "character", [
                ["", "Any"],
                ...s.characters.filter(liveCharacter).map((c) => [
                  c.id,
                  c.name + " · " + s.brands[c.brand].title,
                ]),
              ]) +
              checkbox("exclusive", "Exclusive") +
              checkbox("priority", "Priority over rival bookings") +
              "<p>Counting actor roles</p>" +
              roles
                .slice(0, 4)
                .map((r, i) => checkbox(r, r, i < 2))
                .join("") +
              '<output class="salary-schedule"></output>',
            "Draft agreement",
          ),
        ),
    ) +
    [...deals(s)].reverse().map(dealView).join("") +
    panel(
      "Existing picture options",
      table(
        "Talent|Remaining|Locked fee",
        s.people
          .filter((p) => p.options)
          .map((p) => [esc(p.name), p.options, money(p.lock)]),
      ),
    ) +
    panel(
      "Rival commitments",
      table(
        "Studio|Talent|Remaining",
        s.people
          .filter((p) => p.rivalDeal?.left)
          .map((p) => [
            esc(s.companies[p.rivalDeal.company].label),
            esc(p.name),
            p.rivalDeal.left +
              (p.rivalDeal.franchise ? " · " + esc(p.rivalDeal.franchise) : ""),
          ]),
      ),
    )
  );
}
function castingDeals(f) {
  const activeDeals = deals(s).filter((a) => live(a) && remaining(a) > 0);
  const rows = reservations(s, f);
  if (
    !rows.length &&
    (!activeDeals.length ||
      !["Development", "Writing", "Review", "Casting"].includes(f.stage))
  )
    return "";
  return panel(
    "Contract casting",
    rows
      .map(
        ({ a, x }) =>
          "<p>" +
          esc(s.people[a.person].name) +
          " · " +
          x.role +
          " · " +
          money(x.price) +
          (x.done
            ? " · Completed"
            : x.started
              ? " · Working"
              : form(
                  "removeRole",
                  '<input type="hidden" name="deal" value="' + a.id + '">',
                  "Remove reservation",
                  f.id,
                )) +
          "</p>",
      )
      .join("") +
      (activeDeals.length &&
      ["Development", "Writing", "Review", "Casting"].includes(f.stage)
        ? detailBox(
            "Reserve a contracted appearance",
            activeDeals
              .map(
                (a) =>
                  "<p>" +
                  dealLabel(a) +
                  " · " +
                  money(salary(a)) +
                  " · " +
                  (free(s, s.people[a.person]) ? "Available" : "Booked") +
                  " · " +
                  a.types.join(", ") +
                  " · " +
                  ([-1, 0, ...Array.from({ length: MAX_CAST }, (_, k) => k + 1)].some(
                    (i) => eligible(s, a, f, i),
                  )
                    ? "Eligible"
                    : "Outside scope") +
                  " · starts " +
                  date(s, a.start) +
                  "</p>",
              )
              .join("") +
              form(
                "reserveRole",
                select(
                  "Agreement",
                  "deal",
                  activeDeals.map((a) => [
                    a.id,
                    s.people[a.person].name + " · " + money(salary(a)),
                  ]),
                ) +
                  select("Position", "slot", [
                    ...Array.from({ length: MAX_CAST }, (_, k) => [
                      k + 1,
                      "Actor slot " + (k + 1),
                    ]),
                    [0, "Director"],
                    [-1, "Writer"],
                  ]) +
                  select("Actor credit", "role", roles.slice(0, 4)),
                "Reserve role",
                f.id,
              ),
          )
        : ""),
  );
}
function scheduleSummary(f) {
  const t = target(s, f);
  return (
    (f.release != null && f.release <= s.week
      ? "Released"
      : f.unscheduled
        ? "Unscheduled"
        : f.release
          ? "Confirmed"
          : t.public
            ? "Announced"
            : "Tentative") +
    " · " +
    (f.unscheduled || t.week == null ? "Undated" : date(s, t.week)) +
    (f.intlRelease != null && f.release != null && f.intlRelease !== f.release
      ? " · International " + date(s, f.intlRelease)
      : "")
  );
}
function scheduleForm(f) {
  if (isSoldStudioFilm(f) || ["Cancelled", "Library", "Streaming", "In theaters"].includes(f.stage))
    return "";
  const t = target(s, f),
    wait = Math.max(1, (t.week ?? s.week + 26) - s.week);
  return panel(
    "Release plan · " + scheduleSummary(f),
    "<p>Compare any two weeks. Before a booking, estimates assume a wide opening with $500K promotion. Confirm the first-run booking on this tab when the film is ready.</p>" +
      form(
        "planDate",
        field(
          "Target in weeks",
          "targetWait",
          wait,
          1,
          Number.MAX_SAFE_INTEGER,
        ) +
          field(
            "Compare in weeks",
            "compare",
            wait + 8,
            1,
            Number.MAX_SAFE_INTEGER,
          ) +
          select(
            "Seasonal theme",
            "theme",
            [["", "None"], "Christmas", "Family", "Romance"],
            f.theme,
          ) +
          field(
            "International opening in weeks",
            "intlWait",
            Math.max(1, ((f.intlRelease ?? t.week ?? s.week + 26) - s.week)),
            1,
            Number.MAX_SAFE_INTEGER,
          ) +
          select("If a contract conflicts", "resolution", [
            ["review", "Show the conflict first"],
            ["accept", "Accept the contractual consequences"],
            ["resolve", "Use another eligible agreement"],
            ["renegotiate", "Ask to renegotiate the deal"],
          ]) +
          (t.public ? "" : checkbox("announce", "Announce publicly")) +
          "<output></output>",
        f.release ? "Move booking" : "Save release plan",
        f.id,
      ) +
      (f.stage === "Marketing" || f.stage === "Scheduled" || f.release
        ? form(
            "delayRelease",
            select("If a contract conflicts", "resolution", [
              ["review", "Show the conflict first"],
              ["accept", "Accept the contractual consequences"],
              ["resolve", "Use another eligible agreement"],
              ["renegotiate", "Ask to renegotiate the deal"],
            ]),
            "Hold without a date",
            f.id,
          )
        : "") +
      (f.unscheduled
        ? form(
            "restoreRelease",
            field("Return in weeks", "wait", 8, 1, Number.MAX_SAFE_INTEGER) +
              select("If a contract conflicts", "resolution", [
                ["review", "Show the conflict first"],
                ["accept", "Accept the contractual consequences"],
                ["resolve", "Use another eligible agreement"],
                ["renegotiate", "Ask to renegotiate the deal"],
              ]),
            "Place on calendar",
            f.id,
          )
        : ""),
  );
}
function longSlate() {
  return panel(
    "Multi-year slate",
    table(
      "Production|Franchise|Stage|Release|Talent & obligations|Demand and risks",
      s.films
        .filter(
          (f) => active(f) && !["In theaters", "Streaming"].includes(f.stage),
        )
        .sort(
          (a, b) =>
            (target(s, a).week ?? Infinity) - (target(s, b).week ?? Infinity),
        )
        .map((f) => {
          const w = target(s, f).week,
            x = w != null && windowInfo(s, f, w);
          const names = [
            ...new Set([
              f.writer,
              ...(f.cast || []),
              ...reservations(s, f).map((r) => r.a.person),
            ]),
          ].filter((i) => i != null);
          return [
            filmLink(f),
            esc((f.brands || []).map((i) => s.brands?.[i]?.title).filter(Boolean).join(", ")),
            f.stage,
            scheduleSummary(f),
            esc(
                names
                  .map((i) =>
                    i === "PLAYER"
                      ? (s.producer || "President") + " (President)"
                      : s.people?.[i]?.name || "",
                  )
                  .filter(Boolean)
                  .join(", "),
              ) +
              " " +
              reservations(s, f)
                .map(
                  ({ a, x }) =>
                    x.role +
                    " through " +
                    date(s, a.end) +
                    (a.risk ? " · conflict" : ""),
                )
                .join(" · "),
            x
              ? Math.round(x.season * 100) +
                "%" +
                (x.direct ? " · audience overlap" : "") +
                (x.close ? " · franchise overlap" : "") +
                (!f.release && w <= s.week + Math.max(4, f.left || 0)
                  ? " · tight deadline"
                  : "")
              : "—",
          ];
        }),
    ),
  );
}

const newDirectory = () => newTalentDirectory();
let directory = newDirectory();
let talentListScrollY = 0;
let talentProfileReturn = "roster";
let pendingTalentScrollRestore = null;
let subsidiaryListScrollY = 0;
let pendingSubsidiaryScrollRestore = null;
function rememberSubsidiaryListView() {
  subsidiaryListScrollY = typeof window !== "undefined" ? window.scrollY : 0;
}
function clearSubsidiaryDetail() {
  p4dState.subsidiaryDetailId = null;
  p4dState.subsidiaryDetailTab = "overview";
  p4dState.subsidiaryFilmOffset = 0;
  p4dState.subsidiaryFoldConfirm = false;
  p4dState.subsidiaryShowId = null;
  p4dState.subsidiaryRenameId = null;
  p4dState.subsidiaryRenameError = "";
  p4dState.subsidiaryRenameDraft = "";
  p4dState.subsidiaryMergeOpen = false;
  p4dState.subsidiaryMergeError = "";
  p4dState.subsidiaryMergeDraft = null;
}
function rememberSubsidiaryReturn() {
  if (p4dState.subsidiaryDetailId == null || p4dState.subsidiaryDetailId === "") return;
  p4dState.subsidiaryReturn = {
    page: 35,
    subsidiaryDetailId: p4dState.subsidiaryDetailId,
    subsidiaryDetailTab: p4dState.subsidiaryDetailTab || "overview",
    subsidiaryFilmOffset: p4dState.subsidiaryFilmOffset || 0,
    subsidiaryShowId: p4dState.subsidiaryShowId || null,
    scrollY: typeof window !== "undefined" ? window.scrollY : 0,
  };
}
function restoreSubsidiaryReturn(ret) {
  if (!ret) return false;
  page = 35;
  p4dState.acquisitionsSubTab = "owned";
  p4dState.subsidiaryDetailId = ret.subsidiaryDetailId;
  p4dState.subsidiaryDetailTab = ret.subsidiaryDetailTab || "overview";
  p4dState.subsidiaryFilmOffset = ret.subsidiaryFilmOffset || 0;
  p4dState.subsidiaryShowId = ret.subsidiaryShowId || null;
  p4dState.subsidiaryFoldConfirm = false;
  pendingSubsidiaryScrollRestore = ret.scrollY || 0;
  p4dState.subsidiaryReturn = null;
  return true;
}
function talentHelpers() {
  return {
    esc,
    btn,
    form,
    select,
    table,
    stats,
    panel,
    money,
    person,
    dealLabel,
  };
}
function talentResults() {
  return talentResultsHtml(s, directory, talentHelpers());
}
function rememberTalentListView() {
  talentListScrollY = typeof window !== "undefined" ? window.scrollY : 0;
  talentProfileReturn =
    p3bState.selectedProducer != null && p3bState.selectedProducer !== ""
      ? "leaderboard"
      : p4aState.talentPageTab === "leaderboard"
        ? "leaderboard"
        : "roster";
}
function talent() {
  return talentPageHtml(
    s,
    {
      detail,
      directory,
      talentPageTab: p4aState.talentPageTab,
      talentProfileReturn,
      p4aState,
      p3bState,
    },
    talentHelpers(),
  );
}
function tvCanonWeek(show, season) {
  if (season.premiereWeek != null) return season.premiereWeek;
  const sch = season.schedule || {};
  return (season.startWeek || 0) + (sch.devWeeks || 0) + (sch.writersWeeks || 0) + (sch.prodWeeks || 0) + (sch.postWeeks || 0);
}

function tvShowSeasonsLabel(show) {
  const n = (show.seasons || []).filter((x) => x.stage !== "Cancelled").length;
  return n + (n === 1 ? " season" : " seasons");
}

function tvShowNetwork(show) {
  const latest = (show.seasons || [])[show.seasons.length - 1];
  return latest?.partner || "—";
}

function tvShowReception(show) {
  const done = (show.seasons || []).filter((x) => x.quality != null);
  if (!done.length) return "TBD";
  const q = Math.round(done.reduce((a, x) => a + x.quality, 0) / done.length);
  const v = done.filter((x) => x.viewership).reduce((a, x) => a + x.viewership, 0) / Math.max(1, done.filter((x) => x.viewership).length);
  return "Q" + q + (v ? " · " + v.toFixed(1) + "M avg" : "");
}

function tvBoostStatusText(show) {
  const filmIn = filmBoostForTv(s, show).boost;
  const strength = tvShowCrossMediaStrength(s, show);
  const bits = [];
  if (strength > 0) bits.push("TV → films active");
  if (filmIn > 0) bits.push("Films → TV +" + (Math.round(filmIn * 1000) / 10) + "%");
  return bits.length ? bits.join(" · ") : tvSeriesBrand(s, show) != null || tvSeriesUniverse(s, show) != null ? "Idle" : "—";
}

// Combined canon timeline: films + linked TV seasons with medium badges.
function crossMediaCanonTable(films, shows) {
  const rows = [];
  for (const f of films || []) {
    if (f.stage === "Cancelled") continue;
    const week = f.release ?? null;
    rows.push({
      week,
      sort: week ?? 1e9,
      cells: [
        '<span class="uni-chip">Film</span>',
        filmLink(f),
        esc(f.stage),
        week != null ? "Week " + week : "TBD",
        f.audienceScore != null && week != null && week <= s.week ? "Audience " + f.audienceScore : "—",
        money((f.dom || 0) + (f.int || 0)),
        "—",
      ],
    });
  }
  for (const show of shows || []) {
    for (const season of show.seasons || []) {
      if (season.stage === "Cancelled") continue;
      const week = tvCanonWeek(show, season);
      rows.push({
        week,
        sort: week,
        cells: [
          '<span class="uni-chip tv-badge-universe">TV Series</span>',
          esc(show.title) + " · S" + season.seasonNumber + " <small>(" + esc(show.format) + " · " + esc(tvShowSeasonsLabel(show)) + " · " + esc(tvShowNetwork(show)) + ")</small>",
          esc(season.stage),
          (season.premiereWeek != null ? "Week " : "Target week ") + week,
          season.quality != null ? "Q" + season.quality + (season.viewership ? " · " + season.viewership + "M avg" : "") : "TBD",
          money(season.revenue || 0),
          esc(tvBoostStatusText(show)),
        ],
      });
    }
  }
  if (!rows.length) return '<p class="panel-hint">No linked TV series yet.</p>';
  rows.sort((a, b) => a.sort - b.sort);
  return table("Medium|Title|Stage|Release|Reception|Revenue|Cross-Media Boost", rows.map((r) => r.cells));
}

function tvStatsRow(st) {
  return stats([
    ["TV series", String(st.tvSeriesCount || 0)],
    ["TV seasons", String(st.tvSeasons || 0)],
    ["TV revenue", money(st.tvRevenue || 0)],
    ["TV avg viewership", st.tvAvgViewership ? st.tvAvgViewership + "M" : "—"],
    ["TV avg quality", st.tvAvgQuality ?? "—"],
    ["TV awards / nods", (st.tvAwards || 0) + " / " + (st.tvNominations || 0)],
    ["TV library value", money(st.tvLibraryValue || 0)],
  ]);
}

function tvLinkActions(scope, id, defaultFormat) {
  const shows = (s.television?.series || []).filter((x) => x && x.status !== "Cancelled");
  const hidden =
    scope === "brand"
      ? '<input type="hidden" name="brandId" value="' + id + '">'
      : '<input type="hidden" name="universeId" value="' + id + '">';
  const launch =
    '<form class="compact-form franchise-tv-launch" data-action="createTvSeries" data-id="">' +
    hidden +
    '<input type="hidden" name="format" value="' + defaultFormat + '">' +
    field("TV spin-off title", "title") +
    select("Genre", "genre", genres) +
    '<button type="submit" class="gold">+ Launch TV Spin-Off</button></form>';
  const link = shows.length
    ? '<form class="compact-form" data-action="linkTvSeries" data-id="">' +
      hidden +
      select("Existing TV series", "seriesId", shows.map((x) => [x.id, x.title + (tvSeriesBrand(s, x) != null ? " · " + (s.brands[tvSeriesBrand(s, x)]?.title || "") : "")])) +
      '<button type="submit">Link TV series</button></form>'
    : "";
  return '<div class="tv-link-actions' + (scope === "brand" ? " franchise-tv-actions" : " action-grid") + '">' + launch + link + "</div>";
}

function franchiseRenameForm(b) {
  const renaming = String(franchiseRename.id ?? "") === String(b.id);
  const draft = renaming && franchiseRename.draft != null && franchiseRename.draft !== ""
    ? franchiseRename.draft
    : b.title;
  if (!renaming) {
    return btn("Rename", "promptRenameBrand", b.id, "franchise-btn-secondary franchise-rename-btn");
  }
  const error = franchiseRename.error
    ? '<p class="franchise-rename-error" role="alert">' + esc(franchiseRename.error) + "</p>"
    : "";
  return (
    '<form class="franchise-rename-form" data-action="renameBrand" data-id="' +
    esc(String(b.id)) +
    '"><input type="hidden" name="brand" value="' +
    b.id +
    '"><input name="name" maxlength="' +
    BRAND_NAME_MAX +
    '" value="' +
    esc(draft) +
    '" aria-label="Franchise name"><button class="gold" type="submit">Save</button>' +
    btn("Cancel", "cancelRenameBrand", b.id, "franchise-btn-secondary franchise-cancel-rename") +
    "</form>" +
    error
  );
}
function franchiseLifecycleControls(b) {
  const hidden = '<input type="hidden" name="brand" value="' + b.id + '">';
  const rename = franchiseRenameForm(b);
  if (b.archived) {
    return (
      '<div class="franchise-lifecycle">' +
      rename +
      '<form data-action="restoreBrand" data-id="" class="franchise-inline-form">' + hidden + '<button class="franchise-btn-secondary">Restore</button></form>' +
      "</div>"
    );
  }
  const deletable = canDeleteBrand(s, b.id);
  const blockers = franchiseDeleteBlockers(s, b.id);
  return (
    '<div class="franchise-lifecycle">' +
    rename +
    '<form data-action="archiveBrand" data-id="" class="franchise-inline-form">' + hidden + '<button class="franchise-btn-secondary">Archive</button></form>' +
    (deletable
      ? '<form data-action="deleteBrand" data-id="" class="franchise-inline-form">' + hidden + '<button class="franchise-btn-danger">Delete</button></form>'
      : '<p class="panel-hint">Delete unavailable · ' +
        esc(blockers.join(", ")) +
        ". Archive it instead to hide it from active dropdowns.</p>") +
    "</div>"
  );
}
function franchiseCard(b) {
  const uniOptions = [
    ["", "Standalone (no universe)"],
    ...(s.universes || []).map((u) => [u.id, u.title]),
  ];
  const fst = franchiseStats(s, b.id);
  const parentUni = getUniverse(s, b.universe);
  return panel(
    esc(b.title) +
      (parentUni ? " · " + esc(parentUni.title) : " · Standalone franchise") +
      (b.hiatus ? " · On hiatus" : "") +
      (b.archived ? " · Archived" : ""),
    deals(s)
            .filter((a) => a.brand === b.id)
            .map(dealLabel)
            .join("<br>") +
            "<p>Owned by " +
            esc(s.studio) +
            (franchiseDisplay(b.description) ? " · " + esc(franchiseDisplay(b.description)) : "") +
            "</p><p>Characters · " +
            esc(franchiseDisplay(b.characters) || "—") +
            " / Canon · " +
            esc(franchiseDisplay(b.canon) || "—") +
            "</p><details><summary>Edit continuity, universe & hiatus</summary>" +
            form(
              "editBrand",
              optField("Characters", "characters", franchiseDisplay(b.characters)) +
                optField("Canon", "canon", franchiseDisplay(b.canon)),
              "Update",
              b.id,
            ) +
            form(
              "assignBrandUniverse",
              '<input type="hidden" name="brand" value="' +
                b.id +
                '">' +
                select("Shared universe", "universe", uniOptions, b.universe ?? ""),
              "Update universe",
            ) +
            form(
              "franchiseHiatus",
              '<input type="hidden" name="brand" value="' +
                b.id +
                '"><input type="hidden" name="active" value="' +
                (!b.hiatus) +
                '">',
              b.hiatus ? "End hiatus" : "Put on hiatus",
            ) +
            form(
              "rebootFranchise",
              '<input type="hidden" name="brand" value="' + b.id + '">',
              "Reboot franchise",
            ) +
            "</details>" +
            stats([
              ["Recognition", franchiseDisplay(b.recognition) || "0"],
              ["Loyalty", franchiseDisplay(b.loyalty) || "0"],
              ["Fatigue", franchiseDisplay(b.fatigue) || "0"],
              ["Confidence", b.confidence ?? 50],
              ["Critics", b.critical ?? "—"],
              ["Momentum", b.momentum ?? 0],
              ["Continuity", b.consistency ?? 100],
              ["Worldwide (Primary)", money(fst.worldwide)],
              ["Spent (Primary)", money(fst.totalSpend)],
              ["Net (Primary)", money(fst.profit)],
              ["Licensing", money(fst.licensingRevenue)],
            ]) +
            list(fst.films) +
            "<p><strong>Linked TV Series (" +
            franchiseTvSeries(s, b.id).length +
            "):</strong></p>" +
            tvStatsRow(fst) +
            crossMediaCanonTable([], franchiseTvSeries(s, b.id)) +
            (b.archived ? "" : tvLinkActions("brand", b.id, "Spin-Off")) +
            (fst.crossoverAppearances.length
              ? "<p><strong>Crossover appearances (financials credited to primary franchise):</strong> " +
                fst.crossoverAppearances.map(filmLink).join(" ") +
                "</p>"
              : "") +
            '<div class="franchise-action-bar">' +
            (b.archived ? "" : btn("Plan installment", "original", b.id, "gold franchise-btn-primary")) +
            franchiseLifecycleControls(b) +
            "</div>",
  );
}
function archivedFranchisesSection() {
  const archived = listedBrands(s).filter((b) => b.archived);
  if (!archived.length) return "";
  return (
    '<details class="archived-franchises"><summary>Archived Franchises (' +
    archived.length +
    ")</summary>" +
    archived.map((b) => franchiseCard(b)).join("") +
    "</details>"
  );
}
function brands() {
  syncIpPortfolio(s);
  const universes = s.universes || [];
  const uniOptions = [
    ["", "Standalone (no universe)"],
    ...universes.map((u) => [u.id, u.title]),
  ];
  const universeCards = universes
    .map((u) => {
      const st = universeStats(s, u.id);
      const uBrands = universeBrands(s, u.id);
      const sagaOptions = [
        ["", "Direct universe phase (no saga)"],
        ...(u.sagas || []).map((sg) => [sg.id, sg.title]),
      ];
      const sagaBlocks = (u.sagas || [])
        .map((sg, si) => {
          const phaseRows = (sg.phases || [])
            .map((ph, pi) => {
              const entries = s.plans.filter((r) => r.phaseId === ph.id);
              const pFilms = st.films.filter((f) => f.phaseId === ph.id);
              return (
                '<div class="line"><strong>' +
                esc(ph.title) +
                "</strong> · " +
                esc(ph.status) +
                " · " +
                entries.length +
                " roadmap / " +
                pFilms.length +
                " films " +
                (ph.status !== "Announced" && ph.status !== "Concluded"
                  ? form(
                      "announcePhase",
                      '<input type="hidden" name="universe" value="' +
                        u.id +
                        '"><input type="hidden" name="phaseId" value="' +
                        ph.id +
                        '">',
                      "Announce phase",
                    )
                  : "") +
                (pi > 0
                  ? form(
                      "reorderPhase",
                      '<input type="hidden" name="universe" value="' +
                        u.id +
                        '"><input type="hidden" name="phase" value="' +
                        ph.id +
                        '"><input type="hidden" name="dir" value="up">',
                      "↑",
                    )
                  : "") +
                (pi + 1 < sg.phases.length
                  ? form(
                      "reorderPhase",
                      '<input type="hidden" name="universe" value="' +
                        u.id +
                        '"><input type="hidden" name="phase" value="' +
                        ph.id +
                        '"><input type="hidden" name="dir" value="down">',
                      "↓",
                    )
                  : "") +
                "</div>"
              );
            })
            .join("");
          return (
            '<div class="line"><strong>Saga: ' +
            esc(sg.title) +
            "</strong> · " +
            esc(sg.status) +
            (sg.description ? " — " + esc(sg.description) : "") +
            (sg.status !== "Concluded"
              ? form(
                  "concludeSaga",
                  '<input type="hidden" name="universe" value="' +
                    u.id +
                    '"><input type="hidden" name="saga" value="' +
                    sg.id +
                    '">',
                  "Conclude saga",
                )
              : "") +
            (si > 0
              ? form(
                  "reorderSaga",
                  '<input type="hidden" name="universe" value="' +
                    u.id +
                    '"><input type="hidden" name="saga" value="' +
                    sg.id +
                    '"><input type="hidden" name="dir" value="up">',
                  "↑",
                )
              : "") +
            (si + 1 < u.sagas.length
              ? form(
                  "reorderSaga",
                  '<input type="hidden" name="universe" value="' +
                    u.id +
                    '"><input type="hidden" name="saga" value="' +
                    sg.id +
                    '"><input type="hidden" name="dir" value="down">',
                  "↓",
                )
              : "") +
            phaseRows +
            "</div>"
          );
        })
        .join("");
      const directPhases = (u.phases || [])
        .map((ph) => {
          const entries = s.plans.filter((r) => r.phaseId === ph.id);
          return (
            '<div class="line"><strong>' +
            esc(ph.title) +
            "</strong> · " +
            esc(ph.status) +
            " · " +
            entries.length +
            " roadmap entries " +
            (ph.status !== "Announced" && ph.status !== "Concluded"
              ? form(
                  "announcePhase",
                  '<input type="hidden" name="universe" value="' +
                    u.id +
                    '"><input type="hidden" name="phaseId" value="' +
                    ph.id +
                    '">',
                  "Announce phase",
                )
              : "") +
            "</div>"
          );
        })
        .join("");
      return panel(
        "Shared Universe · " +
          esc(u.title) +
          " (" +
          esc(u.status) +
          (u.rebootCount ? " · Reboot #" + u.rebootCount : "") +
          ")",
        "<p>" +
          esc(u.description || "Shared cinematic universe.") +
          "</p>" +
          stats([
            ["Worldwide", money(st.worldwide)],
            ["Domestic", money(st.domestic)],
            ["Studio receipts", money(st.revenue)],
            ["Profit", money(st.profit)],
            ["Production spend", money(st.productionSpend)],
            ["Marketing spend", money(st.marketingSpend)],
            ["Licensing", money(st.licensingRevenue)],
            ["Audience", st.audienceSatisfaction ?? "—"],
            ["Recognition", st.recognition],
            ["Momentum", st.momentum],
            ["Fatigue", st.fatigue],
            ["Awards / Nods", st.awards + " / " + st.nominations],
            ["Released / Upcoming", st.releasedCount + " / " + st.upcomingCount],
            ["Franchises", st.franchisesCount],
            ["Active talent", st.activeTalentCount],
          ]) +
          '<div class="uni-rollup">' +
          "<p><strong>Member Franchises (" +
          uBrands.length +
          "):</strong> " +
          (uBrands.length
            ? uBrands
                .map((b) => {
                  const cnt = franchiseStats(s, b.id).films.length;
                  return '<span class="uni-chip">' + esc(b.title) + " (" + cnt + ")</span>";
                })
                .join(" ")
            : '<span class="badge-muted">None yet</span>') +
          "</p>" +
          (st.films.length
            ? table(
                "Universe Film|Franchise|Crossover Type|Stage|Worldwide",
                st.films.map((uf) => {
                  const pb = primaryBrandOf(uf);
                  const guests = participatingBrandsOf(uf);
                  const ct = uf.crossoverType && uf.crossoverType !== "None" ? uf.crossoverType : "Standalone";
                  return [
                    filmLink(uf),
                    pb != null ? esc(s.brands[pb]?.title || "—") : "Universe Event",
                    esc(ct) + (guests.length ? " (" + guests.map((g) => esc(s.brands[g]?.title || "")).join(", ") + ")" : ""),
                    esc(uf.stage),
                    money((uf.dom || 0) + (uf.int || 0)),
                  ];
                }),
              )
            : '<p class="panel-hint">No films linked to this universe yet.</p>') +
          "<p><strong>Linked TV Series (" +
          universeTvSeries(s, u.id).length +
          "):</strong></p>" +
          tvStatsRow(st) +
          crossMediaCanonTable([], universeTvSeries(s, u.id)) +
          tvLinkActions("universe", u.id, "Spin-Off") +
          "</div>" +
          (sagaBlocks || directPhases
            ? '<div class="uni-structure">' + sagaBlocks + directPhases + "</div>"
            : '<p class="panel-hint">No sagas or phases defined yet (optional).</p>') +
          '<details class="uni-manage"><summary>Manage Universe · Structure, Franchises &amp; Settings</summary>' +
          '<div class="action-grid uni-manage-grid">' +
          '<div class="action-card"><h4>Structure (Sagas &amp; Phases)</h4>' +
          '<form class="compact-form" data-action="createSaga" data-id=""><input type="hidden" name="universe" value="' + u.id + '">' +
          field("New saga title", "title") +
          optField("Description", "description") +
          '<button type="submit">Add saga</button></form>' +
          '<form class="compact-form" data-action="createPhase" data-id=""><input type="hidden" name="universe" value="' + u.id + '">' +
          select("Parent saga (optional)", "saga", sagaOptions) +
          field("New phase title", "title") +
          optField("Description", "description") +
          '<button type="submit">Add phase</button></form>' +
          "</div>" +
          '<div class="action-card"><h4>Franchises &amp; Films</h4>' +
          '<form class="compact-form" data-action="brand" data-id=""><input type="hidden" name="universe" value="' + u.id + '">' +
          field("New franchise in universe", "title") +
          optField("Description", "description") +
          '<button type="submit" class="gold">Create franchise</button></form>' +
          (brandOptions(s).length
            ? '<form class="compact-form" data-action="assignBrandUniverse" data-id=""><input type="hidden" name="universe" value="' + u.id + '">' +
              select("Add existing franchise", "brand", brandOptions(s)) +
              '<button type="submit">Add franchise</button></form>'
            : "") +
          (s.films.some((x) => x.stage !== "Cancelled" && !isSoldStudioFilm(x))
            ? '<form class="compact-form" data-action="setFilmCrossover" data-id=""><input type="hidden" name="universe" value="' + u.id + '">' +
              select("Film", "film", s.films.filter((x) => x.stage !== "Cancelled" && !isSoldStudioFilm(x)).map((x) => [x.id, x.title + " · " + x.stage])) +
              select("Crossover type", "crossoverType", CROSSOVER_TYPES.map((t) => [t, t === "None" ? "Standalone" : t + " Crossover"])) +
              (brandOptions(s).length
                ? select("Primary / Host franchise (optional)", "primaryBrand", [["", "— Universe-level / None —"], ...brandOptions(s)]) +
                  select("Guest / Co-owned franchise (optional)", "guestBrand", [["", "— None —"], ...brandOptions(s)])
                : "") +
              '<button type="submit">Link film &amp; crossover</button></form>'
            : "") +
          "</div>" +
          '<div class="action-card"><h4>Universe Settings &amp; Status</h4>' +
          '<form class="compact-form" data-action="editUniverse" data-id="' + u.id + '">' +
          field("Rename universe", "title", u.title) +
          optField("Description", "description", u.description) +
          '<button type="submit">Save details</button></form>' +
          '<form class="compact-form" data-action="setUniverseStatus" data-id="' + u.id + '">' +
          select("Status", "status", UNIVERSE_STATUSES, u.status) +
          '<button type="submit">Update status</button></form>' +
          '<form class="compact-form" data-action="rebootUniverse" data-id="' + u.id + '">' +
          '<button type="submit" class="danger">Reboot universe</button></form>' +
          "</div>" +
          "</div></details>",
      );
    })
    .join("");
  return (
    go(16) +
    panel(
      "Create Shared Universe",
      form(
        "createUniverse",
        field("Universe name", "title") +
          optField("Description", "description"),
        "Create universe",
      ),
    ) +
    universeCards +
    panel(
      "Register studio IP (Franchise)",
      form(
        "brand",
        field("Franchise", "title") +
          select("Shared universe (optional)", "universe", uniOptions) +
          optField("Description", "description") +
          optField("Recurring characters", "characters") +
          optField("Continuity notes", "canon"),
        "Register",
      ),
    ) +
    listedBrands(s)
      .filter((b) => !b.archived)
      .map((b) => franchiseCard(b))
      .join("") +
    archivedFranchisesSection() +
    panel(
      "Standalone titles",

      s.films
        .filter((x) => !x.brands.length && x.stage !== "Cancelled")
        .map((x) => filmLink(x) + attach(x))
        .join(""),
    )
  );
}
function box() {
  const helpers = { panel, table, stats, select, btn, esc, money };
  if (p3bState.selectedStudio) return studioDirectoryPanel(s, helpers, p3bState);
  return panel("This week", rankings()) + studioDirectoryPanel(s, helpers, p3bState);
}
import { initExecSuite, execEfficiencyModifiers, EXEC_ROLE_IDS, EXEC_ROLE_TO_DEPARTMENT, managedExecutiveSeat, isSubsidiarySeatRole } from "./executives-p4c.js";
function finance() {
  const corpHelpers = { panel, stats, table, form, field, select, btn, esc, money, filmLink, exact };
  return financeOverviewPanel(
    s,
    {
      financeOverviewSubTab,
      ledgerPage: ledgerView.page || 1,
      ledgerView,
    },
    corpHelpers,
  );
}
function controls(f) {
  const assigned = (slot) =>
    reservations(s, f).find((r) => r.x.slot === slot && !r.x.started)?.a.person;
  const button = (t, a) => btn(t, a, f.id);
  const submit = (a, html, t) => form(a, html, t, f.id);
  const poolCache = new Map();
  const buildPool = (role, slot = null) =>
    s.people
      .filter((p) => hasRole(p, role, s) && freeForFilm(s, p, f.id))
      .sort((a, b) => fee(a, role) - fee(b, role))
      .map((p) => {
        const info = slot != null ? inspectDeal(s, f, p, slot) : null;
        const m = info?.match;
        const shownFee = m ? (m.revision ? 0 : m.x.price) : fee(p, role);
        const tag = m
          ? m.revision
            ? " · Contract revision (#" + m.x.n + ")"
            : " · Contract (" + remaining(m.a) + " left)"
          : deals(s).some((a) => live(a) && a.person === p.id)
            ? " · Contract"
            : "";
        return [
          p.id,
          p.name +
            " · " +
            (p.category ? p.category + " · " : "") +
            money(shownFee) +
            " · " +
            p.genre +
            " / " +
            p.secondary +
            " · " +
            p.skill +
            " skill / " +
            p.pop +
            " fame" +
            (p.options ? " ★" : "") +
            tag,
        ];
      });
  const pool = (role, slot = null) => {
    const key = role + ":" + String(slot);
    if (!poolCache.has(key)) poolCache.set(key, buildPool(role, slot));
    return poolCache.get(key);
  };
  if (f.event)
    return panel(
      esc(f.event.text),
      btn(
        s.rules?.noOverrun
          ? "Resolve without overrun"
          : "Pay " + money(f.event.price),
        "pay",
        f.id,
      ) +
        btn(
          s.rules?.noDelay ? "Keep schedule" : "Delay two weeks",
          "delay",
          f.id,
        ) +
        (f.contracts.some((x) => x.control)
          ? " Creative control · no cuts "
          : btn("Cut quality", "cut", f.id)) +
        (!s.rules?.noExit && f.event.text === "Lead threatens to walk"
          ? (() => {
              const walkSlot = Math.min(
                f.cast.length - 1,
                Math.max(1, f.event.slot ?? 1),
              );
              const departing = s.people[f.cast[walkSlot]];
              const walkMeta = f.castMeta?.[walkSlot - 1];
              return submit(
                "resolve",
                select(
                  "Replace " + (departing?.name || "actor"),
                  "actor",
                  pool("Actor", walkSlot).filter(([id]) => !f.cast.includes(id)),
                ) +
                  '<input type="hidden" name="choice" value="replace">' +
                  '<input type="hidden" name="slot" value="' +
                  walkSlot +
                  '" data-role="' +
                  esc(walkMeta?.role || (walkSlot === 1 ? "Lead" : "Supporting")) +
                  '" data-character-id="' +
                  (walkMeta?.characterId || "") +
                  '"><div class="contract-lock" hidden></div>',
                s.rules?.noDelay ? "Recast" : "Recast · +2 weeks",
              );
            })()
          : ""),
    );
  if (f.hold) return button("Resume", "hold");
  switch (f.stage) {
    case "Development":
    case "Review": {
      const writers = [
        ["PLAYER", (s.producer || "President") + " (President · You)"],
        ...pool("Writer", -1),
      ];
      const playerWriting =
        f.writer === "PLAYER" || (f.writer == null && filmFounderRoles(f).includes("Writer"));
      const selected =
        playerWriting
          ? "PLAYER"
          : (assigned(-1) ??
            writers.find(([id]) => id === f.writer)?.[0] ??
            writers[1]?.[0] ??
            "PLAYER");
      const draftDone = hasCompletedDraft(f);
      const presSelected = selected === "PLAYER" || selected == null;
      const pc = initPresidentComp(s);
      const sal = presidentSalary(s);
      const presidentPayNote =
        '<p class="president-pay-note" data-president-pay' +
        (presSelected ? "" : " hidden") +
        ">" +
        esc(s.producer || "The President") +
        " is paid through executive compensation: " +
        (sal.deferred ? "salary deferred" : money(sal.annual) + "/yr salary") +
        (pc.creativeFees.Writer ? ", plus a " + money(pc.creativeFees.Writer) + " writing fee when the film is released" : "") +
        (pc.backendPct ? " and " + pc.backendPct + "% backend participation" : "") +
        '. Adjust salary, creative fees, and backend on the <button type="button" class="linklike" data-action="page" data-id="36">Founder → Compensation &amp; Talents</button> page.</p>';
      const offerField =
        '<div data-writer-offer' +
        (presSelected ? " hidden" : "") +
        ">" +
        field(
          "Offer ($K, thousands)",
          "price",
          presSelected ? 0 : fee(s.people[selected]),
          0,
          1000000,
        ) +
        "</div>";
      return (
        (f.stage === "Review" ? button("Approve screenplay", "approve") : "") +
        button("Put on hold", "hold") +
        panel(
          draftDone
            ? "Request revision or change writer"
            : playerWriting
              ? "Write first draft"
              : "Commission screenplay",
          submit(
            "write",
            select("Screenwriter", "writer", writers, selected) +
              select(
                "Co-writer (optional)",
                "coWriter",
                [["", "— None —"], ...writers],
                f.coWriter ?? "",
              ) +
              '<div class="contract-lock" hidden></div>' +
              offerField +
              presidentPayNote +
              field("Writing weeks", "weeks", 6, 2, 24) +
              (presSelected ? "" : contractFields(true)),
            draftDone ? "Revise" : presSelected ? "Start writing" : "Hire writer",
          ) +
            "<p>Short deadlines under five weeks command a premium. Genre specialists improve the draft.</p>",
        )
      );
    }
    case "Casting": {
      const plan = s.plans.find((r) => r.film === f.id);
      const resList = reservations(s, f).filter(
        (r) => r.x.slot >= 1 && !r.x.started,
      );
      const plannedChars = plan
        ? s.characters.flatMap((c) =>
            c.parts
              .filter((p) => p.plan === plan.id && p.slot >= 1)
              .map((p) => ({ slot: p.slot, c, p })),
          )
        : [];
      const baseSeeded = Math.min(
        MAX_CAST,
        Math.max(
          2,
          ...resList.map((r) => r.x.slot),
          ...plannedChars.map((x) => x.slot),
        ),
      );
      const presidentActsSeed = presidentActsIn(f);
      const maxSeeded = presidentActsSeed ? Math.min(MAX_CAST, baseSeeded + 1) : baseSeeded;
      const charOptions = [
        ["", "Custom / new"],
        ...s.characters.filter(liveCharacter).map((c) => [
          c.id,
          c.name + " · " + s.brands[c.brand].title,
        ]),
      ];
      const usedDefaults = new Set();
      const presidentActs = presidentActsIn(f);
      const presidentOption = presidentActs
        ? [["PLAYER", (s.producer || "President") + " (President · You · " + (filmFounderRoles(f).includes("Actor") ? "Actor" : "Cameo") + ")"]]
        : [];
      const renderSlotRow = (slot) => {
        const actors = [...presidentOption, ...pool("Actor", slot)];
        const res = resList.find((r) => r.x.slot === slot);
        const planned = plannedChars.find((x) => x.slot === slot);
        let chosen = res?.a.person ?? planned?.c.preferred;
        const presidentSlot = presidentActsSeed && slot === maxSeeded && maxSeeded > baseSeeded;
        if (presidentSlot && chosen == null) chosen = "PLAYER";
        if (chosen == null && slot <= 2) {
          chosen = actors.find(([id]) => id !== "PLAYER" && !usedDefaults.has(id))?.[0] ?? "";
        }
        if (chosen !== "" && chosen != null) usedDefaults.add(chosen);
        const defaultRole =
          res?.x.role && CAST_ROLES.includes(res.x.role)
            ? res.x.role
            : planned?.p.role && CAST_ROLES.includes(planned.p.role)
              ? planned.p.role
              : slot === 1
                ? "Lead"
                : "Supporting";
        const slotRole = presidentSlot ? presidentCastRole(f) : defaultRole;
        const defaultCharName = presidentSlot
          ? f.founderCastEntry?.character || ""
          : planned?.c.name || "";
        const defaultCharId = planned?.c.id || "";
        return (
          '<div class="cast-slot" data-slot="' +
          slot +
          '">' +
          select(
            "Actor " + slot,
            "actor_" + slot,
            [["", "— Empty slot —"], ...actors],
            chosen ?? "",
          ) +
          select("Role", "role_" + slot, CAST_ROLES, slotRole) +
          '<label>Character<input type="text" name="character_' +
          slot +
          '" value="' +
          esc(defaultCharName) +
          '" placeholder="Character name (optional)" maxlength="60"></label>' +

          '<button type="button" class="cast-remove" data-action="removeCastSlot" title="Remove slot"' +
          (maxSeeded <= 1 ? " disabled" : "") +
          ">×</button></div>"
        );
      };
      const slotRows = Array.from({ length: maxSeeded }, (_, i) =>
        renderSlotRow(i + 1),
      ).join("");
      const producers = initProducers(s)
        .filter((pr) => !pr.job)
        .slice()
        .sort((a, b) => String(a.name).localeCompare(String(b.name)))
        .map((pr) => [
          pr.id,
          pr.name +
            " · " +
            pr.genre +
            " · Skill " +
            pr.skill +
            " · Budget ctrl " +
            pr.budgetControl +
            " · " +
            money(pr.fee),
        ]);
      const vs = virtualStageInfo(s);
      const capFull = !s.rules?.noCapacity && activeFilming(s) >= filmingCapacity(s);
      const busyNote =
        "<p><strong>Studio capacity:</strong> Filming " +
        activeFilming(s) +
        " / " +
        filmingCapacity(s) +
        " · Virtual stage: " +
        esc(vs.name) +
        (vs.tier ? " (-" + Math.round(vs.costDiscount * 100) + "% cost, -" + vs.weekReduction + " wk, +" + vs.qualityBonus + " craft)" : "") +
        (capFull ? " · <em>Capacity full — expand facilities or queue shoot below</em>" : "") +
        "</p>";
      return panel(
        "Pre-production",
        busyNote +
        submit(
          "shoot",
          select(
            "Director",
            "director",
            [
              ["PLAYER", (s.producer || "President") + " (President · You)"],
              ...pool("Director", 0),
            ],
            filmFounderRoles(f).includes("Director") ? "PLAYER" : (assigned(0) ?? pool("Director", 0)[0]?.[0] ?? "PLAYER"),
          ) +
            (f.series
              ? ""
              : select(
                  "Co-Director (optional)",
                  "coDirector",
                  [
                    ["", "— None —"],
                    ...(!filmFounderRoles(f).includes("Director")
                      ? [["PLAYER", (s.producer || "President") + " (President · You)"]]
                      : []),
                    ...(() => {
                      const choices = pool("Director", -2);
                      if (!choices.length) return choices;
                      const excluded = String(
                        filmFounderRoles(f).includes("Director")
                          ? "PLAYER"
                          : (assigned(0) ?? pool("Director", 0)[0]?.[0] ?? "PLAYER"),
                      );
                      return choices.filter(([id]) => String(id) !== excluded);
                    })(),
                  ],
                  f.coDirector ?? "",
                )) +
            select(
              "Producer (optional)",
              "producer",
              [["", "— Studio producer (none) —"], ...producers],
              f.producer ?? "",
            ) +
            '<div class="cast-slots" data-max="' +
            MAX_CAST +
            '">' +
            slotRows +
            "</div>" +
            (presidentActsSeed
              ? '<p class="president-cast-note"><strong>' +
                esc(s.producer || "President") +
                " (President)</strong> is credited as " +
                esc(filmFounderRoles(f).includes("Actor") ? "Actor" : "Cameo") +
                " on this production and is pre-cast in the last slot. You can move yourself to any slot or change your cast role.</p>"
              : "") +
            '<div class="cast-bar"><span class="cast-count">Cast slots: ' +
            maxSeeded +
            " / " +
            MAX_CAST +
            '</span><button type="button" data-action="addCastSlot"' +
            (maxSeeded >= MAX_CAST ? " disabled" : "") +
            ">+ Add cast</button></div>" +
            '<div class="contract-lock" hidden></div>' +
            field(
              f.series
                ? "Budget per episode ($K, thousands)"
                : "Shoot budget ($K, thousands)",
              "budget",
              f.budget,
              200,
              s.rules ? 100000000 : 750000,
            ) +
            (f.series
              ? field("Episodes", "episodes", 8, 1) +
                select("Release", "cadence", ["Weekly", "Binge"])
              : "") +
            field("Filming weeks", "weeks", 7, 3, 52) +
            contractFields() +
            '<label><input type="checkbox" name="multi"> Three-picture deals · 30% premium locks two more fees</label><output></output>',
          "Authorize filming",
        ) +
          detailBox(
            "Schedule / queue shoot for later",
            submit(
              "queueShoot",
              select(
                "Director",
                "director",
                s.people
                  .filter((p) => hasRole(p, "Director", s) && !p.retired && !(p.debutWeek > s.week))
                  .slice(0, 60)
                  .map((p) => [
                    p.id,
                    p.name + " · " + actorAvailability(s, p.id).status,
                  ]),
              ) +
                select(
                  "Lead actor",
                  "lead",
                  s.people
                    .filter((p) => hasRole(p, "Actor", s) && !p.retired && !(p.debutWeek > s.week))
                    .slice(0, 80)
                    .map((p) => [
                      p.id,
                      p.name + " · " + actorAvailability(s, p.id).status,
                    ]),
                ) +
                field("Budget ($K, thousands)", "budget", f.budget, 200, 750000) +
                field("Filming weeks", "weeks", 7, 3, 52) +
                field("Start week (absolute)", "startWeek", s.week + 4, s.week + 1, s.week + 104),
              "Queue shoot",
            ),
          ) +
          button("Hold", "hold"),
      );
    }
    case "Queued":
      return panel(
        "Queued production",
        "<p>Scheduled to start filming " +
          date(s, f.queueStart || s.week) +
          " once cast and studio capacity are available.</p>" +
          button("Hold", "hold"),
      );
    case "Filming": {
      const entries = castEntries(f);
      // The President (founder entry, slot 99 / id "PLAYER") is not an NPC slot in f.cast
      // and cannot be recast; stale ids are skipped so the panel never reads undefined.
      const replaceable = entries.filter(
        (e) =>
          !e.founder &&
          e.id !== "PLAYER" &&
          e.slot >= 1 &&
          e.slot < (f.cast?.length ?? 0) &&
          s.people?.[e.id] &&
          !(f.contracts || []).some((t) => t.id === e.id && t.control),
      );
      const replacements = pool("Actor", 1).filter(
        ([id]) => !f.cast.includes(id),
      );
      if (!replaceable.length || !replacements.length) return "";
      return detailBox(
        "Recast actor during filming",
        submit(
          "replaceActor",
          select(
            "Cast slot to replace",
            "slot",
            replaceable.map((e) => [
              e.slot,
              castPersonName(s, e.id) +
                " (" +
                e.role +
                (e.character ? " · " + e.character : "") +
                ")",
            ]),
          ) +
            select("Replacement actor", "actor", replacements) +
            '<div class="contract-lock" hidden></div>',
          s.rules?.noDelay ? "Replace actor" : "Replace actor · +2 weeks",
        ),
      );
    }
    case "Post": {
      const postBenefits = operatingDivisionBenefits(s);
      const postDiscountPct = Math.round((postBenefits.postSpendDiscount || 0) * 100);
      const postDiscountNote = postDiscountPct
        ? "<p>In-house post house: editing, visual effects, and sound cost " +
          postDiscountPct +
          "% less. Enter the full spend; the cut still gets that quality.</p>"
        : "";
      return panel(
        "Post-production · Suites " + activePost(s) + " / " + postCapacity(s),
        postDiscountNote +
          submit(
            "post",
            ["editing", "effects", "sound", "testing", "reshoots"]
              .map((k, i) =>
                field(
                  [
                    "Editing",
                    "Visual effects",
                    "Sound & score",
                    "Test screenings",
                    "Reshoots",
                  ][i] +
                    " ($K, thousands)" +
                    (postDiscountPct && ["editing", "effects", "sound"].includes(k)
                      ? " · " + postDiscountPct + "% off"
                      : ""),
                  k,
                  [120, 100, 80, 40, 0][i],
                  0,
                ),
              )
              .join("") +
              field(
                "Runtime (minutes)",
                "runtime",
                defaultRuntimeForGenre(f.genre),
                RUNTIME_MIN,
                RUNTIME_MAX,
              ),
            "Finish cut",
          ),
      );
    }
    case "Marketing":
      return panel(
        "Test screenings & reshoots",
        (f.testScreening
          ? "<p><strong>Test Screening #" +
            f.testScreening.count +
            ":</strong> Audience estimate " +
            f.testScreening.score +
            "/100 · Critic estimate " +
            f.testScreening.criticEstimate +
            "/100 · Flagged area: <strong>" +
            esc(f.testScreening.weakestArea) +
            "</strong> — " +
            esc(f.testScreening.notes) +
            "</p>"
          : "<p>Run a pre-release test screening to diagnose audience reaction and unlock targeted reshoots.</p>") +
          ((f.testScreening?.count || 0) < 2
            ? submit(
                "testScreen",
                field("Screening budget ($K, thousands)", "cost", 150, 50, 2000),
                "Run test screening",
              )
            : "") +
          ((f.reshootCount || (f.extra ? 1 : 0)) < 2
            ? submit(
                "reshoot",
                select("Reshoot scale", "scale", [
                  ["Targeted", "Targeted · 2 weeks / " + money(Math.max(1, Math.ceil(f.budget * 0.08 * (1 - (novuxProductionModifiers(s, f).reshootCostDisc || 0)))))],
                  ["Extensive", "Extensive · 3 weeks / " + money(Math.max(1, Math.ceil(f.budget * 0.15 * (1 - (novuxProductionModifiers(s, f).reshootCostDisc || 0)))))],
                ]) +
                  select(
                    "Creative focus",
                    "focus",
                    ["Script", "Performances", "Visuals", "Pacing"],
                    f.testScreening?.weakestArea || "Pacing",
                  ),
                "Order reshoots",
              )
            : "<p>Maximum reshoots completed.</p>"),
      );
    case "Shelved":
      return panel(
        f.writtenOff ? "Permanently vaulted (Tax write-off)" : "Shelved in studio vault",
        "<p>Shelved " +
          date(s, f.shelvedWeek || s.week) +
          (f.writtenOff
            ? " · Written off for tax credit. Cannot be released."
            : " · Incurring $15K/wk vault storage. Can be unshelved for theatrical or streaming release.") +
          "</p>" +
          (!f.writtenOff ? button("Unshelve for release", "unshelveFilm") : ""),
      );
    case "Library":
      return f.distributionOnly || f.deals?.some((x) => x.end > s.week)
        ? go(17)
        : s.week >= f.license
          ? button("License for one year", "license")
          : "Licensing opens " + date(s, f.license);
    case "Cancelled":
      return "";
    default:
      return f.left
        ? '<progress max="' +
            f.duration +
            '" value="' +
            (f.duration - f.left) +
            '"></progress> ' +
            f.left +
            " weeks remaining"
        : "";
  }
}
function filmDetailHelpers() {
  return { esc, btn, person, money, filmLink, panel, stats, table, go };
}
function audienceEditForm(f) {
  if (!canEditFilmAudience(s, f)) return "";
  return (
    '<div class="film-audience-edit">' +
    form(
      "setAudience",
      select("Target audience", "audience", AUDIENCES, filmAudience(f)),
      "Update audience",
      f.id,
    ) +
    "</div>"
  );
}
function filmNearbyWeek(f, wait) {
  if (wait != null && wait !== "") return future(s, wait);
  return target(s, f).week ?? s.week + 2;
}
function firstRunBookingPanel(f) {
  if (f.stage !== "Marketing" || f.hold || f.event) return "";
  const wait = Math.max(1, (target(s, f).week ?? s.week + 2) - s.week);
  const week = filmNearbyWeek(f, wait);
  const assignment = firstRunAssignmentLines(
    s,
    f,
    f.distributionAgreementId ? String(f.distributionAgreementId) : "",
    { ads: 500, strategy: f.original ? "Streaming" : "Wide" },
  );
  return panel(
    "First-run distribution" +
      (f.feedback != null ? " · test audience estimate " + f.feedback + "/100" : ""),
    '<p class="panel-lead">Choose the opening week, partner, release pattern, and formats. Nearby competition updates with the week you pick.</p>' +
      '<p class="film-booking-assignment">Current assignment: <strong>' +
      esc(assignment.current) +
      "</strong></p>" +
      '<p class="film-booking-selected">This booking: <strong>' +
      esc(assignment.selected) +
      "</strong></p>" +
      form(
        "market",
        '<div class="film-booking-fields">' +
          select(
            "Release pattern",
            "strategy",
            f.original ? ["Streaming"] : ["Wide", "Limited", "Streaming"],
          ) +
          field("Marketing ($K, thousands)", "ads", 500, 0) +
          field("Weeks to release", "wait", wait, 1, Number.MAX_SAFE_INTEGER) +
          (f.original
            ? ""
            : select(
                "Distribution assignment",
                "agreementId",
                [
                  ["", "Default Self-Distribution"],
                  ...(() => {
                    const applicable = agreementsForFilm(s, f);
                    return applicable.map((a) => [String(a.id), a.title + agreementEntitySuffix(s, applicable, a)]);
                  })(),
                ],
                f.distributionAgreementId ? String(f.distributionAgreementId) : "",
              )) +
          "</div>" +
          '<div class="film-booking-formats">' +
          multiFormatSelectorHtml(s, f) +
          "</div>" +
          "<output></output>",
        "Book release",
        f.id,
      ) +
      nearbyCompetitionHtml(s, f, week, filmDetailHelpers()),
  );
}
function shelveCompletedFilmPanel(f) {
  if (f.stage !== "Marketing" || f.hold || f.event) return "";
  return detailBox(
    "Shelve completed film",
    form(
      "shelveFilm",
      '<label><input type="checkbox" name="writeOff"> Take 22% tax write-off (permanently vaults film; reputation &amp; loyalty penalty)</label>',
      "Shelve film",
      f.id,
    ),
  );
}
function filmFranchiseMetaHtml(f) {
  const pb = primaryBrandOf(f);
  const parts = participatingBrandsOf(f);
  const uid = filmUniverse(s, f);
  const u = getUniverse(s, uid);
  const phInfo = u && f.phaseId != null ? getPhase(u, f.phaseId) : null;
  const metaBits = [
    pb != null ? "Primary franchise: " + esc(s.brands[pb]?.title || "") : "",
    f.crossoverType && f.crossoverType !== "None" ? "Crossover: " + esc(f.crossoverType) : "",
    parts.length ? "Tagged franchises: " + parts.map((id) => esc(s.brands[id]?.title || "")).join(", ") : "",
    u ? "Shared Universe: " + esc(u.title) : "",
    phInfo ? (phInfo.saga ? esc(phInfo.saga.title) + " / " : "") + esc(phInfo.phase.title) : "",
    f.castingReception ? "Casting reception: " + esc(f.castingReception.sentiment) + " (" + f.castingReception.score + "/100)" : "",
    f.fycFocus ? "FYC Focus: " + esc(f.fycFocus) : "",
  ].filter(Boolean);
  const pcList = (f.postCredits || [])
    .map((pc) => "<li>" + esc(pc.teaseType) + ": " + esc(pc.targetLabel) + (pc.note ? " — " + esc(pc.note) : "") + (pc.applied ? " (aired)" : " (queued)") + "</li>")
    .join("");
  const canPostCredit = !isSoldStudioFilm(f) && !["Library", "In theaters", "Streaming", "Cancelled"].includes(f.stage);
  const pcTargets = [
    ...s.plans.filter((r) => !r.closed).map((r) => [r.id, "Plan: " + r.title]),
  ];
  return (
    (metaBits.length ? "<p>" + metaBits.join(" · ") + "</p>" : "") +
    (pcList ? "<p><strong>Post-credit scenes:</strong></p><ul>" + pcList + "</ul>" : "") +
    (canPostCredit && pcTargets.length
      ? "<details><summary>Add post-credit scene</summary>" +
        form(
          "addPostCredit",
          '<input type="hidden" name="film" value="' + f.id + '">' +
            '<input type="hidden" name="teaseType" value="plan">' +
            select("Tease roadmap project", "targetId", pcTargets) +
            optField("Scene note", "note"),
          "Attach post-credit scene",
        ) +
        "</details>"
      : "")
  );
}
function filmSignedTermsHtml(f) {
  if (!f.contracts.length) return "";
  return panel(
    "Signed terms",
    table(
      "Talent|Fee|Performance|Box bonus|Backend|Provisions",
      f.contracts.map((t) => [
        person(t.id),
        money(t.price),
        money(t.bonus || 0),
        money(t.box || 0),
        (t.backend || 0) + "%",
        [
          t.deal
            ? (t.revision
                ? "Contract revision · #"
                : "Agreement · " + t.role + " #") + t.appearance
            : t.multi
              ? "Three pictures"
              : "Single picture",
          t.control ? "Creative control" : "",
          t.exclusive
            ? "Exclusive until " +
              date(
                s,
                t.deal
                  ? (deals(s).find((a) => a.id === t.deal)?.end ??
                      t.week + 52)
                  : t.week + 52,
              )
            : "",
          t.sequel ? "Sequel option" : "",
        ]
          .filter(Boolean)
          .join(" · "),
      ]),
    ),
  );
}
function filmBoxOfficePanel(f) {
  if (!f.release) return "";
  return panel(
    (f.strategy || "Release") +
      " · " +
      date(s, f.release) +
      " · Awareness " +
      (f.awareness ?? 0) +
      "%",
    filmReleaseMetricsHtml(s, f, { money }) +
      (f.release <= s.week
        ? '<div class="film-action-bar">' + btn("View Film Database Profile", "openFilmDb", filmDbIdForSim(f.id), "gold") + "</div>"
        : "") +
      (f.weekly.length
        ? table(
            "Week|Domestic|International|Gross|Change",
            f.weekly.map((w, i) => [
              date(s, f.release + i),
              money(w.dom),
              money(w.int),
              money(w.total),
              w.change + "%",
            ]),
          )
        : ""),
  );
}
function filmCancelAttachHtml(f) {
  return (
    (active(f) && !f.release
      ? btn(
          f.partner
            ? "Cancel and repay " + money(f.offer)
            : "Cancel project",
          "cancel",
          f.id,
          "danger",
        )
      : "") + attach(f)
  );
}
function report(f) {
  if (isSoldIndieFilm(f)) {
    return (
      soldIndieFilmDetailHtml(s, f, filmDetailHelpers(), {
        tab: filmDetailTab,
        menu: industry.menu(),
      })
    );
  }
  const tab = normalizeFilmDetailTab(filmDetailTab);
  const helpers = filmDetailHelpers();
  // Build only the controls and distribution panels displayed by this tab.
  let controlsCache;
  const filmControls = () => {
    if (controlsCache === undefined) controlsCache = controls(f);
    return controlsCache;
  };
  const stageControls = () => (f.event ? "" : filmControls());
  // Preserve the inexpensive state initialization previously done by controls
  // even when the active tab does not display those controls.
  const displaysControls =
    tab === "overview" ||
    (tab === "production" && f.stage !== "Marketing") ||
    (tab === "marketing" && f.stage === "Marketing") ||
    (tab === "distribution" && f.stage === "Library");
  if (!displaysControls && !f.event && !f.hold) {
    if (f.stage === "Casting") initProducers(s);
    else if (f.stage === "Development" || f.stage === "Review") initPresidentComp(s);
  }
  let body = "";
  if (tab === "overview") {
    body =
      audienceEditForm(f) +
      (f.release ? '<div class="film-action-bar">' + btn("Open marketing campaign", "openCampaign", f.id, "gold") + "</div>" : "") +
      panel("Release & marketing", filmReleaseMetricsHtml(s, f, { money })) +
      (f.hold ? panel("On hold", filmControls()) : stageControls()) +
      firstRunBookingPanel(f) +
      panel("Credits", filmCreditsHtml(s, f, helpers)) +
      chase(f) +
      panel("Franchise & extras", filmFranchiseMetaHtml(f) || "<p>No franchise tags or extras on this title yet.</p>") +
      filmCancelAttachHtml(f) +
      industry.menu();
  } else if (tab === "creative") {
    body =
      panel("Credits", filmCreditsHtml(s, f, helpers)) +
      founderRolesFilmPanel(s, f, { panel, form, esc }) +
      staffProducersFilmPanel(s, f, { panel, form, esc }) +
      castingDeals(f) +
      filmSignedTermsHtml(f);
  } else if (tab === "production") {
    body =
      (f.stage === "Marketing"
        ? panel("Production status", "<p>Principal photography and post-production are complete. Marketing and release booking are on the Marketing and Distribution tabs.</p>")
        : "") +
      (f.stage === "Marketing"
        ? ""
        : ["Development", "Review", "Writing", "Casting", "Queued", "Filming", "Post", "Shelved"].includes(f.stage) || f.hold || (!f.event && f.left)
          ? panel("Current production work", stageControls() || "<p>No production actions right now.</p>")
          : stageControls()) +
      suite.project(f) +
      coProductionPanel(s, f, { panel, stats, form, field, select, btn, esc }) +
      shelveCompletedFilmPanel(f) +
      panel(
        "Production history",
        f.history.map((t) => '<div class="line">' + esc(t) + "</div>").join(""),
      );
  } else if (tab === "marketing") {
    body =
      audienceEditForm(f) +
      (f.stage === "Marketing" ? filmControls() : "") +
      (f.release ? '<div class="film-action-bar">' + btn("Open marketing campaign", "openCampaign", f.id, "gold") + "</div>" : "") +
      panel("Campaign metrics", filmReleaseMetricsHtml(s, f, { money })) +
      industry.publicity(f);
  } else if (tab === "distribution") {
    body =
      scheduleForm(f) +
      (() => {
        const booking = firstRunBookingPanel(f);
        if (booking) return booking;
        const assignment = filmEligibleForDistributionAssignment(s, f)
          ? panel("Distribution assignment", filmDistributionAssignmentHtml(s, f, { form, select, btn, esc }))
          : "";
        const nearbyWeek = filmNearbyWeek(f);
        return assignment + nearbyCompetitionHtml(s, f, nearbyWeek, helpers);
      })() +
      (f.stage === "Library" ? panel("Film licensing", controls(f)) : "") +
      reReleaseRunPanel(s, f, { panel, stats, table, esc, money, date }) +
      reReleasePanel(s, f, { panel, form, field, select, table, esc, money });
  } else {
    body =
      (f.release
        ? filmBoxOfficePanel(f)
        : panel("Release performance", filmReleaseMetricsHtml(s, f, { money }) + "<p>Box office weeks appear here after the film opens.</p>")) +
      filmSignedTermsHtml(f);
  }
  return (
    '<div class="film-detail">' +
    filmDetailHeaderHtml(s, f, helpers) +
    filmLabelControlsHtml(s, f, { form, select, esc, btn }, { claimOpen: claimReleaseFilmId === f.id }) +
    filmFinanceKpisHtml(f, { money }) +
    (f.event ? controls(f) : "") +
    filmDetailTabsHtml(tab, helpers) +
    '<div class="film-detail-body" role="tabpanel">' +
    body +
    "</div></div>"
  );
}
let licenses = {};
let financeOverviewSubTab = "balance";
let finReportPeriod = null;
let finReportCopied = false;
let calSelectedYear = null;
let filmDetailTab = "overview";
let claimReleaseFilmId = null;
let calFilters = { studio: "all", subsidiary: "all", genre: "all", franchise: "all", partner: "all", status: "all" };
let slateBuilder = null;
let slateModal = null;
let slateBuilderStudioKey = null;
function getSlateBuilder(event) {
  const studioKey = s ? (s.studio + ":" + (s.startYear || 0)) : "";
  const week = event?.week ?? s?.week ?? 0;
  if (!slateBuilder || slateBuilder.eventWeek !== week || slateBuilderStudioKey !== studioKey || (!slateBuilder.touched && slateBuilder.selectedKeys.length === 0)) {
    slateBuilder = createDefaultBuilderState(s, event);
    slateBuilderStudioKey = studioKey;
  }
  return slateBuilder;
}
function captureTvDrafts() {
  if (p4bState.tvSkipCapture) {
    p4bState.tvSkipCapture = false;
    return;
  }
  if (!app || typeof app.querySelectorAll !== "function") return;
  const forms = app.querySelectorAll("form[data-tv-draft]");
  if (!forms.length) return;
  if (!p4bState.tvDrafts || typeof p4bState.tvDrafts !== "object") p4bState.tvDrafts = {};
  for (const form of forms) {
    const key = form.getAttribute("data-tv-draft");
    if (!key) continue;
    const data = { ...(p4bState.tvDrafts[key] || {}) };
    const counterOnly = form.classList.contains("tv-counter-form");
    for (const el of form.elements) {
      if (!el.name) continue;
      if (counterOnly && el.name !== "counterFee") continue;
      if (el.type === "checkbox") data[el.name] = el.checked;
      else if (el.type === "radio") {
        if (el.checked) data[el.name] = el.value;
      } else data[el.name] = el.value;
    }
    p4bState.tvDrafts[key] = data;
    if (key.startsWith("link:") && form.closest("details")?.open) {
      p4bState.tvOpenLinkId = key.slice(5);
    }
  }
}

function render() {
  // Keep focus + caret in the Career Rankings name search across re-renders.
  const lbSearchActive =
    document.activeElement instanceof HTMLInputElement && document.activeElement.name === "careerLbQuery";
  const lbSearchCaret = lbSearchActive ? document.activeElement.selectionStart : null;
  const pwSearchActive =
    document.activeElement instanceof HTMLInputElement && document.activeElement.hasAttribute("data-pw-search");
  const pwSearchCaret = pwSearchActive ? document.activeElement.selectionStart : null;
  const studioFilmSearchActive =
    document.activeElement instanceof HTMLInputElement && document.activeElement.name === "studioFilmQuery";
  const studioFilmSearchCaret = studioFilmSearchActive ? document.activeElement.selectionStart : null;
  const ledgerSearchActive =
    document.activeElement instanceof HTMLInputElement && document.activeElement.name === "ledgerQuery";
  const ledgerSearchCaret = ledgerSearchActive ? document.activeElement.selectionStart : null;
  const personalLedgerSearchActive =
    document.activeElement instanceof HTMLInputElement && document.activeElement.name === "personalLedgerQuery";
  const personalLedgerSearchCaret = personalLedgerSearchActive ? document.activeElement.selectionStart : null;
  const marketSearchActive =
    document.activeElement instanceof HTMLInputElement && document.activeElement.name === "marketQuery";
  const marketSearchCaret = marketSearchActive ? document.activeElement.selectionStart : null;
  const reQtyActive =
    document.activeElement instanceof HTMLInputElement && document.activeElement.hasAttribute("data-re-qty-type");
  const reQtyType = reQtyActive ? document.activeElement.getAttribute("data-re-qty-type") : null;
  const reQtyCaret = reQtyActive ? document.activeElement.selectionStart : null;
  const tvLinksSearchActive =
    document.activeElement instanceof HTMLInputElement && document.activeElement.name === "tvLinksQuery";
  const tvLinksSearchCaret = tvLinksSearchActive ? document.activeElement.selectionStart : null;
  const savedScrollY = typeof window !== "undefined" ? window.scrollY : 0;
  captureTvDrafts();
  beginRenderCache();
  try {
    renderInner();
  } finally {
    endRenderCache();
  }
  if (typeof window !== "undefined" && savedScrollY > 0) {
    window.scrollTo(0, savedScrollY);
  }
  if (typeof window !== "undefined" && sandboxControlsScroll != null) {
    window.scrollTo(0, sandboxControlsScroll);
    sandboxControlsScroll = null;
  }
  if (tvLinksSearchActive) {
    const box = app.querySelector('input[name="tvLinksQuery"]');
    if (box) {
      box.focus();
      try {
        if (tvLinksSearchCaret != null) box.setSelectionRange(tvLinksSearchCaret, tvLinksSearchCaret);
      } catch {}
    }
  }
  if (typeof window !== "undefined" && pendingTalentScrollRestore != null) {
    window.scrollTo(0, pendingTalentScrollRestore);
    pendingTalentScrollRestore = null;
  }
  if (typeof window !== "undefined" && pendingSubsidiaryScrollRestore != null) {
    window.scrollTo(0, pendingSubsidiaryScrollRestore);
    pendingSubsidiaryScrollRestore = null;
  }
  if (lbSearchActive) {
    const box = app.querySelector('input[name="careerLbQuery"]');
    if (box) {
      box.focus();
      try {
        if (lbSearchCaret != null) box.setSelectionRange(lbSearchCaret, lbSearchCaret);
      } catch {}
    }
  }
  if (pwSearchActive) {
    const box = app.querySelector("[data-pw-search]");
    if (box) {
      box.focus();
      try {
        if (pwSearchCaret != null) box.setSelectionRange(pwSearchCaret, pwSearchCaret);
      } catch {}
    }
  }
  if (studioFilmSearchActive) {
    const box = app.querySelector('input[name="studioFilmQuery"]');
    if (box) {
      box.focus();
      try {
        if (studioFilmSearchCaret != null) box.setSelectionRange(studioFilmSearchCaret, studioFilmSearchCaret);
      } catch {}
    }
  }
  if (ledgerSearchActive) {
    const box = app.querySelector('input[name="ledgerQuery"]');
    if (box) {
      box.focus();
      try {
        if (ledgerSearchCaret != null) box.setSelectionRange(ledgerSearchCaret, ledgerSearchCaret);
      } catch {}
    }
  }
  if (personalLedgerSearchActive) {
    const box = app.querySelector('input[name="personalLedgerQuery"]');
    if (box) {
      box.focus();
      try {
        if (personalLedgerSearchCaret != null) box.setSelectionRange(personalLedgerSearchCaret, personalLedgerSearchCaret);
      } catch {}
    }
  }
  if (marketSearchActive) {
    const box = app.querySelector('input[name="marketQuery"]');
    if (box) {
      box.focus();
      try {
        if (marketSearchCaret != null) box.setSelectionRange(marketSearchCaret, marketSearchCaret);
      } catch {}
    }
  }
  if (reQtyActive && reQtyType) {
    const box = app.querySelector('input[data-re-qty-type="' + reQtyType + '"]');
    if (box) {
      box.focus();
      try {
        if (reQtyCaret != null) box.setSelectionRange(reQtyCaret, reQtyCaret);
      } catch {}
    }
  }
}

function renderInner() {
  if (!s || page === -1) {
    app.innerHTML = setup();
    if (sandboxSetup) applyPreset(app.querySelector("form"), 0);
    decorateInputs(app);
    return;
  }
  initDistribution(s);
  const f = s.films.find((x) => x.id === focus);
  const convention = conventionSeason(s).find(
    (x) => x.week === s.week && !x.done,
  );
  industry = screens(s, {
    filters,
    licenses,
    esc,
    btn,
    form,
    field,
    select,
    table,
    stats,
    panel,
    go,
    money,
    person,
    filmLink,
    getSlateBuilder,
    festSort: p4dState.festSort || "week",
    festDir: p4dState.festDir || "asc",
    festSubTab: p4dState.festSubTab || "",
    festAcqDetailId: p4dState.festAcqDetailId,
  });
  suite = office(s, {
    filters,
    btn,
    field,
    form,
    go,
    stats,
    select,
    table,
    panel,
    esc,
    money,
    filmLink,
  });
  const financeMenu = () =>
    '<div class="sub-tabs finance-tabs">' +
    [
      [8, "Overview"],
      [29, "Cap Table & Startup"],
      [31, "OpEx & Restructuring"],
      [35, "IP & Acquisitions"],
    ]
      .map(([i, label]) => btn(label, "page", i, i === page ? "selected" : ""))
      .join("") +
    "</div>";
  const executiveBridgePanel = () => {
    const ex = initExecSuite(s);
    const eff = execEfficiencyModifiers(s);
    const rows = EXEC_ROLE_IDS.map((roleId) => {
      const seat = ex.seats?.[roleId];
      const filled = seat && seat.status === "Active";
      const dept = EXEC_ROLE_TO_DEPARTMENT[roleId];
      const holder = !filled
        ? "<small>Vacant</small>"
        : esc(seat.name) +
          (seat.holderType === "player" ? " <small>(Founder)</small>" : "");
      const source = !filled
        ? "—"
        : seat.holderType === "player"
          ? "Founder · $0 salary"
          : seat.source === "department"
            ? "Department head · studio payroll"
            : "C-Suite hire · Operating Expenses";
      return [
        "<strong>" + esc(roleId) + "</strong>",
        dept ? esc(dept) : "—",
        holder,
        filled ? String(Math.round(seat.skill ?? 0)) : "—",
        filled ? (seat.deferredComp ? "Deferred" : money(seat.baseSalary || 0) + "/yr") : "—",
        filled ? (seat.equityPct || 0).toFixed(2) + "%" : "—",
        filled ? String(seat.satisfaction ?? "—") + "/100" : "—",
        source,
      ];
    });
    return panel(
      "Unified Executive Org Chart · President, C-Suite & Department Heads",
      '<div class="unified-president"><strong>' +
        esc(ex.seats.President?.name || s.producer) +
        "</strong><span>President, " +
        esc(s.studio) +
        "</span></div>" +
        "<p>Your studio's full leadership team, from the President through the C-Suite and department heads. Hire, replace, or step into any open seat, and set each executive's pay and equity below.</p>" +
        stats([
          ["Filled seats", EXEC_ROLE_IDS.filter((id) => ex.seats[id]).length + " / " + EXEC_ROLE_IDS.length],
          ["CFO finance/legal OpEx discount", "-" + Math.round(eff.financeOverheadDiscount * 100) + "%"],
          ["COO admin OpEx discount", "-" + Math.round(eff.adminOverheadDiscount * 100) + "%"],
          ["Head of Production efficiency", "+" + Math.round(eff.productionEfficiency * 100) + "%"],
          ["Head of Distribution efficiency", "+" + Math.round(eff.distributionEfficiency * 100) + "%"],
        ]) +
        table("Seat|Department|Holder|Skill|Base Salary|Equity|Satisfaction|Payroll source", rows) +
        subsidiaryLeadershipPanel(s, { panel, table, esc, money }),
    );
  };
  const views = [
    dashboard,
    () =>
      original
        ? newFilm()
        : panel("In development", actions() + slateList(slate())) +
          bulkProductionPanel(s, orderedSlate(), { panel, table, select, btn, esc }) +
          (s.films.some((x) => x.stage === "Shelved")
            ? panel(
                "Studio vault · shelved films",
                list(s.films.filter((x) => x.stage === "Shelved")),
              )
            : "") +
          "",
    market,
    talent,
    brands,
    () =>
      visualReleaseCalendarPanel(s, { panel, stats, btn, esc, form, field, select, table, filmLink }, calSelectedYear, calFilters) +
      longSlate() +
      industry.calendar() +
      panel("Release calendar", calendar()) +
      panel(
        "Rival productions",
        table(
          "Studio|Title|Talent",
          (s.rules?.noStudios ? [] : s.competition)
            .filter((x) => x.release > s.week)
            .map((x) => [
              esc(resolveBuyer(s, x.company)?.label ? studioDisplayNameAt(s, resolveBuyer(s, x.company).label, x.release) : "Rival studio"),
              chartFilmTitle(s, x, { filmLink, esc }),
              (x.crew || []).map(person).join(" · "),
            ]),
        ),
      ) +
      panel(
        "Audience demand · index",
        stats(genres.map((g, i) => [g, s.demand[i]])),
      ),
    box,
    () => libraryScreen().view() + autoLicensingPanel(s, { panel, table, btn, esc, money }),
    () => finance(),
    publication,
    () =>
      panel(
        "Local saves & .se-save backups",
        slots() +
          renderExportImportBar({ btn, esc, hasActiveGame: !!s, autoIndex: auto() }) +
          btn("New game", "newGame"),
      ) +
      renderCloudSavesPanel({
        panel,
        btn,
        esc,
        session: cloudClient.getSession(),
        cloudState,
        readLocal: read,
        hasActiveGame: !!s,
        autoIndex: auto(),
      }),
    () => industryEventsPanel(s, { panel, stats, table, esc }) + industry.views[0](),
    ...industry.views.slice(1),
    () =>
      boxUI().controls(
        { sandboxControlsTab },
        sandboxExpansionPanel(s, { panel, table, form, field, optField, select, esc }),
      ),
    () => {
      if (p4dState.industryHubTab !== "legacy" && !p4dState.selectedFilmId) p4dState.industryHubTab = "legacy";
      return industryArchivesHubPanel(s, p4dState, { panel, stats, table, select, btn, form, field, esc, money }, legacyPage);
    },
    contracts,
    suite.views[0],
    suite.views[1],
    suite.views[2],
    suite.views[3],
    () => personalCareerPanel(s, p4aState, { panel, stats, table, select, btn, form, field, esc, money, filmLink }),
    () => realEstatePanel(s, p4aState, { panel, stats, table, form, btn, field, select, esc, money }),
    () => ipPortfolioPanel(s, { panel, stats, table, btn, form, field, select, esc, money }, p4bState),
    () => televisionPanel(s, { panel, stats, table, btn, form, field, select, esc, money }, p4bState),
    () => capTableAndStartupPanel(s, { panel, stats, table, btn, form, field, select, esc, money }, p4dState),
    () => cSuiteExecutivesPanel(s, { panel, stats, table, btn, form, field, select, esc, money, filters }),
    () => opexAndRestructuringPanel(s, { panel, stats, table, btn, form, field, select, esc, money }, p4dState),
    () => industryArchivesHubPanel(s, p4dState, { panel, stats, table, select, btn, form, field, esc, money }, legacyPage),
    () =>
      managementHubPanel(s, p4dState, { panel, stats, table, select, btn, esc, money }),
    () =>
      panel(
        "Research & Development",
        "<p><strong>Novux</strong> is your studio's R&D arm. Invest in proprietary production, VFX, and theater technology to give your films and series a competitive edge, then license proven breakthroughs to rival studios and cinema chains. Moonshots are longer programs funded in tranches.</p>",
      ) + novuxPanel(s, { panel, stats, table, btn, form, field, select, esc, money }, p4aState),
    () => acquisitionsPanel(s, p4dState, { panel, stats, table, form, field, select, btn, esc, money }),
    () => suite.founderSettings(),
    () => corporateLifePanel(s, p4dState, { panel, stats, table, form, field, select, btn, esc, money }),
    () => distributionPanel(s, { panel, stats, table, form, field, select, btn, esc, money }),
  ];
  const bulletin = page !== 9 && edition(s, s.week).find((x) => x.breaking);
  const corporateTechMenu = () =>
    '<div class="sub-tabs finance-tabs corporate-tech-tabs">' +
    [[26, "Real Estate"], [34, "Research & Development"]]
      .map(([i, label]) => btn(label, "page", i, i === page ? "selected" : ""))
      .join("") +
    "</div>";
  const navActive = (i) =>
    i === page ||
    (i === 33 && ([23, 24, 37].includes(page))) ||
    (i === 8 && [29, 31, 35].includes(page)) ||
    (i === 32 && page === 19);
  const navItem = (i, label = pages[i]) =>
    btn(label, "page", i, navActive(i) ? "selected" : "");
  const navGroup = (title, items) =>
    `<details class="nav-group"${openNavGroup === title ? " open" : ""}><summary>${title}</summary>${items}</details>`;
  app.innerHTML = `<aside>${logo}<nav>${navItem(0)}${navGroup(
    "Studio",
    navItem(1) + navItem(2) + navItem(3) + navItem(20),
  )}${navGroup(
    "Entertainment",
    navItem(4) + navItem(28) + navItem(27) + navItem(21) + navItem(7),
  )}${navGroup(
    "Distribution",
    navItem(5) + navItem(6) + navItem(22) + navItem(38, "Distribution Deals"),
  )}${navGroup(
    "Corporate",
    navItem(33, "Company") + navItem(8) + navItem(26) + navItem(34),
  )}${navGroup(
    "Industry",
    navItem(9) + navItem(11) + navItem(32, "Film Database & Archives"),
  )}${navGroup("Founder", navItem(25) + navItem(36))}${navGroup(
    "Game",
    navItem(10) + (s.rules ? navItem(18) : ""),
  )}</nav><p>${esc(s.producer)}<br>President${formatFounderAge(s) ? " · Age " + formatFounderAge(s) : ""}</p></aside>
 <main class="desk"><header><strong>${s.rules ? btn("Sandbox Mode", "page", 18, "gold") : "<small>Career</small> "}${esc(s.studio)}</strong><span>${money(s.cash)} &nbsp; / &nbsp; ${date(s)}</span><div>${btn("+1 week", "advance", 1)}${btn("+4 weeks", "advance", 4)}${btn("Next event ▸", "advance", 104, "gold")}</div></header>
 <h2>${pages[page]}</h2>${[33, 23, 37, 24].includes(page) ? suite.menu(page) : page === 8 || page === 29 || page === 31 || page === 35 ? financeMenu() : page === 26 || page === 34 ? corporateTechMenu() : page === 0 && s.empire.reports.length && s.week % 52 < 4 ? go(24, "Annual meeting · review results") : ""}${(page >= 11 && page < 18) || page === 5 ? industry.menu() : ""}${convention && page !== 11 ? btn("Schedule Convention · " + convention.name, "chooseConvention", s.week, "gold") : ""}${s.ceremonies.some((x) => x.week === s.week && x.involved && !x.attended) ? go(12, "Ceremony tonight ★") : ""}${s.bankrupt ? panel("Bankrupt · studio closed", go(10)) : available(s) < 0 ? panel("Cash shortfall", go(8)) : ""}
 ${bulletin ? btn("Breaking · " + esc(bulletin.headline) + (bulletin.manual ? " †" : ""), "bulletin", bulletin.id, "link flash") : ""}
 ${slate()
   .filter((x) => x.event)
   .map((x) =>
     btn("⚠ " + esc(x.title) + " · Decision needed", "film", x.id, "gold"),
   )
   .join("")}
 ${f ? (p4dState.subsidiaryReturn ? btn("← Back to subsidiary", "closeSubsidiaryFilm") : page === 7 ? btn("← Film Library", "libraryBack") : go(1, "← Production slate")) + report(f) : views[page]() + (page === 17 ? autoLicensingPanel(s, { panel, table, btn, esc, money }) : "") + (page === 12 ? tvAwardsPanel(s, { panel, table, esc }) : "")}</main>${financialReportModal(s, finReportPeriod, { stats, table, btn, esc, money }, finReportCopied)}${slatePresentationModal(slateModal, { btn, esc })}`;
  app.querySelectorAll("form").forEach(preview);
  decorateInputs(app);
  applyIpMarketFilters();
  applyPersonalWealthFilters();
  applyFestivalMarketFilters();
  syncDistributionDealForms(app);
  positionDeptDemandPop();
}

function positionDeptDemandPop() {
  const pop = app.querySelector(".dept-demand-pop");
  const btn = app.querySelector('button[data-dept-why][aria-expanded="true"]');
  if (!pop || !btn) return;
  const cell = pop.closest(".dept-demand-cell");
  if (!cell) return;
  const btnRect = btn.getBoundingClientRect();
  const cellRect = cell.getBoundingClientRect();
  pop.style.left = btnRect.left - cellRect.left + "px";
  pop.style.top = btnRect.bottom - cellRect.top + 4 + "px";
  pop.style.right = "auto";
  pop.style.bottom = "auto";
  let popRect = pop.getBoundingClientRect();
  if (popRect.right > window.innerWidth - 8) {
    pop.style.left = "auto";
    pop.style.right = Math.max(0, cellRect.right - btnRect.right) + "px";
  }
  popRect = pop.getBoundingClientRect();
  if (popRect.left < 8) {
    pop.style.left = 8 - cellRect.left + "px";
    pop.style.right = "auto";
  }
  popRect = pop.getBoundingClientRect();
  if (popRect.bottom > window.innerHeight - 8) {
    pop.style.top = "auto";
    pop.style.bottom = cellRect.bottom - btnRect.top + 4 + "px";
  }
  popRect = pop.getBoundingClientRect();
  if (popRect.top < 8) {
    pop.style.top = 8 - cellRect.top + "px";
    pop.style.bottom = "auto";
  }
}
const data = (form) => {
  const fd = Object.fromEntries(new FormData(form));
  return {
    ...fd,
    id: form.dataset.id !== "" ? form.dataset.id : (fd.id ?? ""),
  };
};
function formatLockedDeal(p, m) {
  const { a, x, revision } = m;
  const scope =
    a.brand != null
      ? s.brands[a.brand].title + " agreement"
      : "Studio-wide agreement";
  const left = remaining(a);
  return (
    "<strong>" +
    esc(p.name) +
    " — " +
    esc(scope) +
    " (" +
    esc(a.status) +
    ")</strong>" +
    " · " +
    (revision
      ? "Revision under Film " + x.n + " of " + a.count + " ($0 additional fee)"
      : "Film " + x.n + " of " + a.count + " (" + left + " remaining)") +
    " · Locked salary " +
    money(revision ? 0 : x.price) +
    " · Performance " +
    money(a.bonus || 0) +
    " · Backend " +
    (a.backend || 0) +
    "% · " +
    (a.exclusive ? "Exclusive through " + date(s, a.end) : "Nonexclusive") +
    (a.priority ? " · Priority" : "") +
    " · Expires " +
    date(s, a.end)
  );
}
function setFieldsDisabled(form, names, disabled) {
  for (const name of names) {
    const el = form.elements[name];
    if (!el) continue;
    el.disabled = disabled;
    const label = el.closest("label");
    if (label) label.classList.toggle("is-locked", disabled);
  }
}
function syncContractForm(form, f) {
  const action = form.dataset.action;
  if (!["write", "shoot", "replaceDirector", "resolve"].includes(action))
    return;
  if (action === "resolve" && form.elements.choice?.value !== "replace") return;
  const btnEl = form.querySelector('button[type="submit"], button:not([type])');
  if (btnEl && !form.dataset.defaultLabel)
    form.dataset.defaultLabel = btnEl.textContent;
  // The status box switches class between .contract-lock and .contract-note, so
  // look for either; otherwise every keystroke prepended a fresh duplicate note.
  const boxes = [...form.querySelectorAll(".contract-lock, .contract-note")];
  for (const extra of boxes.slice(1)) extra.remove();
  let box = boxes[0];
  if (!box) {
    box = document.createElement("div");
    box.className = "contract-lock";
    form.prepend(box);
  }
  const offerFields = [
    "price",
    "bonus",
    "box",
    "backend",
    "exclusive",
    "sequel",
    "control",
    "multi",
  ];
  if (action === "write") {
    const p = s.people[+form.elements.writer?.value];
    const info = p ? inspectDeal(s, f, p, -1) : { match: null };
    if (info.match) {
      const { a, x, revision } = info.match;
      if (form.elements.price) {
        form.elements.price.value = revision ? 0 : x.price;
        updatePreview(form.elements.price);
      }
      setFieldsDisabled(form, offerFields, true);
      box.hidden = false;
      box.className = "contract-lock";
      box.innerHTML = formatLockedDeal(p, info.match);
      if (btnEl)
        btnEl.textContent = revision
          ? "Assign Contracted Revision — Film " + x.n + " of " + a.count
          : "Assign Contracted Writer — Film " +
            x.n +
            " of " +
            a.count +
            " (" +
            remaining(a) +
            " left)";
    } else {
      setFieldsDisabled(form, offerFields, false);
      if (info.deal && info.reason) {
        box.hidden = false;
        box.className = "contract-note";
        box.textContent =
          p.name +
          " has an active studio agreement not eligible here: " +
          info.reason;
      } else {
        box.hidden = true;
        box.textContent = "";
      }
      if (btnEl) btnEl.textContent = form.dataset.defaultLabel;
    }
    return;
  }
  if (action === "shoot") {
    const filled = [];
    const dirEl = form.elements.director;
    if (dirEl && dirEl.value !== "") {
      filled.push({
        slot: 0,
        label: "Director",
        p: dirEl.value === "PLAYER" ? null : s.people[+dirEl.value],
        role: "Director",
        characterId: null,
      });
    }
    const coEl = form.elements.coDirector;
    if (coEl && coEl.value !== "") {
      filled.push({
        slot: -2,
        label: "Co-Director",
        p: coEl.value === "PLAYER" ? null : s.people[+coEl.value],
        role: "Director",
        characterId: null,
      });
    }
    let actorIdx = 0;
    const slotRows = form.querySelectorAll(".cast-slot");
    if (slotRows.length) {
      for (const row of slotRows) {
        const slotNum = +row.dataset.slot;
        const aEl = form.elements["actor_" + slotNum];
        if (!aEl || aEl.value === "") continue;
        actorIdx++;
        const role = form.elements["role_" + slotNum]?.value || (actorIdx === 1 ? "Lead" : "Supporting");
        const cidVal = form.elements["characterId_" + slotNum]?.value;
        const characterId = cidVal ? +cidVal : null;
        const character = form.elements["character_" + slotNum]?.value ?? "";
        filled.push({
          slot: actorIdx,
          label: role + " #" + actorIdx,
          p: aEl.value === "PLAYER" ? null : s.people[+aEl.value],
          role,
          characterId,
          character,
        });
      }
    } else {
      for (const [slot, label, key] of [
        [1, "Lead", "lead"],
        [2, "Supporting", "support"],
      ]) {
        const el = form.elements[key];
        if (el && el.value !== "")
          filled.push({ slot, label, p: s.people[+el.value], role: label, characterId: null });
      }
    }
    const matched = [];
    const notes = [];
    const uncontracted = [];
    for (const item of filled) {
      const info = item.p
        ? inspectDeal(s, f, item.p, item.slot, {
            role: item.role,
            characterId: item.characterId,
            character: item.character,
          })
        : { match: null };
      if (info.match) matched.push({ label: item.label, p: item.p, ...info.match });
      else {
        uncontracted.push(item.label);
        if (info.deal && info.reason)
          notes.push(item.label + " (" + item.p.name + "): " + info.reason);
      }
    }
    const allLocked = filled.length > 0 && matched.length === filled.length;
    setFieldsDisabled(form, offerFields, allLocked);
    if (matched.length || notes.length) {
      box.hidden = false;
      box.className = matched.length ? "contract-lock" : "contract-note";
      box.innerHTML = [
        ...matched.map(
          (m) =>
            "<div>" + esc(m.label) + ": " + formatLockedDeal(m.p, m) + "</div>",
        ),
        ...(matched.length && uncontracted.length
          ? [
              "<div><em>Mixed cast: contracted terms above are locked; offer fields below apply only to " +
                esc(uncontracted.join(", ")) +
                ".</em></div>",
            ]
          : []),
        ...notes.map((n) => "<div>" + esc(n) + "</div>"),
      ].join("");
    } else {
      box.hidden = true;
      box.innerHTML = "";
    }
    if (btnEl) {
      if (matched.length === 0) btnEl.textContent = form.dataset.defaultLabel;
      else if (matched.length === 1)
        btnEl.textContent =
          "Authorize Filming — Assign Contracted " +
          matched[0].label +
          " (Film " +
          matched[0].x.n +
          " of " +
          matched[0].a.count +
          ")";
      else
        btnEl.textContent =
          "Authorize Filming — Utilize " +
          matched.length +
          " Contracted Appearances";
    }
    return;
  }
  if (
    action === "replaceDirector" ||
    action === "replaceActor" ||
    action === "resolve"
  ) {
    const isDir = action === "replaceDirector";
    const p =
      s.people[
        +(isDir ? form.elements.director?.value : form.elements.actor?.value)
      ];
    const slotEl = form.elements.slot;
    const slotNum = isDir ? 0 : Math.max(1, +(slotEl?.value || 1));
    const slotMeta = !isDir && f ? f.castMeta?.[slotNum - 1] : null;
    const info = p
      ? inspectDeal(s, f, p, slotNum, {
          role: slotMeta?.role,
          characterId: slotMeta?.characterId,
          character: slotMeta?.character,
        })
      : { match: null };
    if (info.match) {
      const { a, x } = info.match;
      setFieldsDisabled(form, offerFields, true);
      box.hidden = false;
      box.className = "contract-lock";
      box.innerHTML = formatLockedDeal(p, info.match);
      if (btnEl)
        btnEl.textContent = isDir
          ? "Assign Contracted Director — Film " +
            x.n +
            " of " +
            a.count +
            " (" +
            remaining(a) +
            " left)"
          : "Assign Contracted Actor — Film " +
            x.n +
            " of " +
            a.count +
            (s.rules?.noDelay ? "" : " · +2 weeks");
    } else {
      setFieldsDisabled(form, offerFields, false);
      if (info.deal && info.reason) {
        box.hidden = false;
        box.className = "contract-note";
        box.textContent =
          p.name +
          " has an active studio agreement not eligible here: " +
          info.reason;
      } else {
        box.hidden = true;
        box.textContent = "";
      }
      if (btnEl) btnEl.textContent = form.dataset.defaultLabel;
    }
  }
}
function preview(form) {
  if (!s) return;
  const f = s.films.find((x) => x.id === focus);
  syncContractForm(form, f);
  const out = form.querySelector("output");
  if (!out) return;
  const d = data(form);
  try {
    if (form.classList.contains("con-editor")) {
      const { cost, rows, acts, issues } = conventionQuote(s, +d.eventWeek, d);
      const live = form.dataset.action === "present";
      if (cost && !s.rules?.unlimited && cost > available(s))
        issues.push("Insufficient free cash.");
      form.querySelector("button").disabled = live && issues.length > 0;
      out.textContent = [
        rows.length +
          " projects · " +
          acts.length +
          " activities · Total " +
          money(cost),
        rows.map((r) => r.title).join(" · "),
        ...issues,
      ]
        .filter(Boolean)
        .join("\n");
      return;
    }
    if (form.dataset.action === "market" || form.dataset.action === "planDate") {
      const nearby = app.querySelector("[data-film-nearby]");
      const waitVal = form.elements.wait?.value ?? form.elements.targetWait?.value;
      if (nearby && f && waitVal != null && waitVal !== "") {
        nearby.outerHTML = nearbyCompetitionHtml(s, f, future(s, waitVal), filmDetailHelpers());
      }
    }
    if (form.dataset.action === "market" && f) {
      const assignment = firstRunAssignmentLines(s, f, d.agreementId ?? "", {
        ads: d.ads,
        strategy: d.strategy,
      });
      const selected = form.closest("section")?.querySelector(".film-booking-selected")
        || app.querySelector(".film-booking-selected");
      if (selected) {
        selected.innerHTML =
          "This booking: <strong>" + esc(assignment.selected) + "</strong>";
      }
    }
    if (form.dataset.action === "planDate") {
      out.innerText = [d.targetWait, d.compare]
        .map((wait) => {
          const week = future(s, wait),
            film = { ...f, theme: d.theme },
            x = windowInfo(s, film, week),
            [low, high] = openingRange(s, film, week);
          return [
            date(s, week),
            Math.round(x.season * 100) + "% seasonal demand",
            x.event,
            x.direct + " overlapping releases",
            x.titles.join(", "),
            Math.round((1 - 1 / x.penalty) * 100) + "% competition reduction",
            f.stage,
            !f.release && +wait <= Math.max(f.left || 0, 4)
              ? "Completion at risk"
              : "",
            x.close ? "Franchise overlap" : "",
            f.ads != null ? "Campaign booked" : "Marketing pending",
            money(low) +
              "–" +
              money(high) +
              (f.strategy === "Streaming" ? " sale" : " opening"),
            x.score >= 1
              ? "Favorable"
              : x.penalty > 1.2
                ? "Competitive"
                : "Soft",
          ]
            .filter(Boolean)
            .join(" · ");
        })
        .join("\n\n");
      return;
    }
    if (form.dataset.action === "proposeDeal") {
      const count = Math.max(1, Math.min(500, Math.trunc(+d.count || 1)));
      const options = Math.max(0, Math.min(500, Math.trunc(+d.options || 0)));
      const base = Math.max(1, Math.trunc(+d.base || 1));
      const raise = Math.max(0, Math.min(100, +d.raise || 0));
      const signing = Math.max(0, Math.trunc(+d.signing || 0));
      const rows = salarySchedule({ base, raise, count, slots: [] }, count);
      const guaranteed = rows.reduce((acc, r) => acc + r.salary, 0);
      const shown =
        rows.length <= 12
          ? rows.map((r) => "Film " + r.n + ": " + money(r.salary)).join(" · ")
          : rows
              .slice(0, 6)
              .map((r) => "Film " + r.n + ": " + money(r.salary))
              .join(" · ") +
            " · … · Film " +
            rows.at(-1).n +
            ": " +
            money(rows.at(-1).salary);
      out.textContent =
        "Compounded schedule (" +
        raise +
        "% / film): " +
        shown +
        " | Total guaranteed: " +
        money(guaranteed) +
        (signing ? " + signing " + money(signing) : "") +
        (options
          ? " | Next option (Film " +
            (count + 1) +
            "): " +
            money(salary({ base, raise, count, slots: [] }, count + 1))
          : "");
      return;
    }
    if (form.dataset.action === "licenseIpDeal") {
      out.textContent = ipLicenseDealPreviewText(s, d, money);
      return;
    }
    if (form.dataset.action === "shoot") {
      const dirVal = form.elements.director?.value;
      const coSel = form.elements.coDirector;
      if (coSel) {
        for (const opt of coSel.options) {
          if (!opt.value) continue;
          opt.hidden = String(opt.value) === String(dirVal);
          opt.disabled = String(opt.value) === String(dirVal);
        }
        if (coSel.value && String(coSel.value) === String(dirVal)) coSel.value = "";
      }
      const q = quote(s, d);
      out.textContent =
        "Shoot & fees " +
        money(q.total) +
        " · Total to date including shoot " +
        money(q.total + f.cost);
    } else {
      out.textContent = firstRunBookingPreview(s, f, d, { money, date }).text;
    }
  } catch (e) {
    out.textContent = e.message;
  }
}
function navigate(i) {
  licenses = {};
  directory = newDirectory();
  filters = {};
  paper = {};
  page = i;
  focus = detail = undefined;
  p4dState.selectedFilmId = null;
  if (i !== 35) p4dState.maDiligenceTarget = null;
  if (i !== 35) {
    clearSubsidiaryDetail();
    p4dState.subsidiaryReturn = null;
  } else {
    clearSubsidiaryDetail();
  }
  if (i !== 21) p4dState.festAcqDetailId = null;
  if (i === 24) resetAnnualReportView();
  original = false;
  window.scrollTo(0, 0);
}
let lastAutosave;
let pending = Promise.resolve();
const IP_MARKET_ACTIONS = new Set(["secure", "bargain", "upgradeRights", "sellBrand", "directIP"]);
function dispatch(a, d) {
  pending = pending.then(() => handle(a, d));
}
async function handle(a, d) {
  let saveFailed = false;
  try {
    const id = +d.id;
    switch (a) {
      case "chooseConvention":
        if (page !== 11) navigate(11);
        filters.eventWeek = id;
        break;
      case "conHistory":
        filters.conHistory = id;
        break;
      case "slateApplyPreset": {
        const st = getSlateBuilder(conventionSeason(s).find((x) => x.week === filters.eventWeek) ?? conventionSeason(s)[0]);
        const added = applyPresetToBuilder(s, st, st.presetGroup);
        st.presetGroup = "";
        notify(added ? "Added " + added + " title" + (added === 1 ? "" : "s") + " to slate" : "No new non-secret titles in that group");
        break;
      }
      case "slateAddTeaser": {
        const st = getSlateBuilder(conventionSeason(s).find((x) => x.week === filters.eventWeek) ?? conventionSeason(s)[0]);
        const t = addTeaserToBuilder(st);
        notify("Added teaser: " + t.title);
        break;
      }
      case "slateMoveUp": {
        const st = getSlateBuilder(conventionSeason(s).find((x) => x.week === filters.eventWeek) ?? conventionSeason(s)[0]);
        const idx = +d.id;
        if (idx > 0 && idx < st.selectedKeys.length) {
          [st.selectedKeys[idx - 1], st.selectedKeys[idx]] = [st.selectedKeys[idx], st.selectedKeys[idx - 1]];
        }
        break;
      }
      case "slateMoveDown": {
        const st = getSlateBuilder(conventionSeason(s).find((x) => x.week === filters.eventWeek) ?? conventionSeason(s)[0]);
        const idx = +d.id;
        if (idx >= 0 && idx + 1 < st.selectedKeys.length) {
          [st.selectedKeys[idx + 1], st.selectedKeys[idx]] = [st.selectedKeys[idx], st.selectedKeys[idx + 1]];
        }
        break;
      }
      case "slateToggleEvent": {
        const st = getSlateBuilder(conventionSeason(s).find((x) => x.week === filters.eventWeek) ?? conventionSeason(s)[0]);
        const key = String(d.id || "");
        const cur = st.overrides[key];
        const next = !(cur?.isFinale || cur?.isCrossover);
        st.overrides[key] = { isFinale: next, isCrossover: next };
        break;
      }
      case "slateRemoveItem": {
        const st = getSlateBuilder(conventionSeason(s).find((x) => x.week === filters.eventWeek) ?? conventionSeason(s)[0]);
        const key = String(d.id || "");
        st.touched = true;
        st.selectedKeys = st.selectedKeys.filter((k) => k !== key);
        break;
      }
      case "slateOpenPreview": {
        const st = getSlateBuilder(conventionSeason(s).find((x) => x.week === filters.eventWeek) ?? conventionSeason(s)[0]);
        const spec = buildActiveSpecFromState(s, st);
        slateModal = { mode: "preview", spec, revealCount: 0, reception: null };
        break;
      }
      case "slateSaveDraft": {
        const st = getSlateBuilder(conventionSeason(s).find((x) => x.week === filters.eventWeek) ?? conventionSeason(s)[0]);
        const spec = buildActiveSpecFromState(s, st);
        s = command(s, "saveSlateDraft", { eventWeek: st.eventWeek, spec });
        try { lastAutosave = await persist(auto(), s, lastAutosave); } catch { saveFailed = true; }
        notify("Visual slate draft saved");
        break;
      }
      case "slatePublish": {
        const st = getSlateBuilder(conventionSeason(s).find((x) => x.week === filters.eventWeek) ?? conventionSeason(s)[0]);
        const spec = buildActiveSpecFromState(s, st);
        s = command(s, "publishSlate", { eventWeek: st.eventWeek, spec });
        try { lastAutosave = await persist(auto(), s, lastAutosave); } catch { saveFailed = true; }
        initSlatePresentations(s);
        const snap = s.slatePresentations.at(-1);
        if (snap) {
          slateModal = { mode: "published", spec: snap.spec, revealCount: snap.spec.items.length, reception: snap.reception };
        }
        notify("Official visual slate presentation published & archived");
        break;
      }
      case "slateReplayArchive": {
        initSlatePresentations(s);
        const snap = s.slatePresentations.find((x) => x.id === d.id);
        if (snap) {
          slateModal = { mode: "archive", spec: snap.spec, revealCount: 0, reception: snap.reception };
        }
        break;
      }
      case "slateModalNext":
        if (slateModal && slateModal.revealCount < slateModal.spec.items.length) {
          slateModal.revealCount++;
        }
        break;
      case "slateModalAll":
        if (slateModal) slateModal.revealCount = slateModal.spec.items.length;
        break;
      case "slateModalRestart":
        if (slateModal) slateModal.revealCount = 0;
        break;
      case "slateModalClose":
        slateModal = null;
        break;
      case "slateExportSvg": {
        const st = getSlateBuilder(conventionSeason(s).find((x) => x.week === filters.eventWeek) ?? conventionSeason(s)[0]);
        const spec = buildActiveSpecFromState(s, st);
        const r = renderSlateSvg(spec);
        exportSlateSvgFile(r.svg, slugFilename(spec.title, "svg"));
        notify("Exported standalone SVG");
        break;
      }
      case "slateExportPng": {
        const st = getSlateBuilder(conventionSeason(s).find((x) => x.week === filters.eventWeek) ?? conventionSeason(s)[0]);
        const spec = buildActiveSpecFromState(s, st);
        const r = renderSlateSvg(spec);
        await exportSlatePngFile(r.svg, r.width, r.height, slugFilename(spec.title, "png"), 2);
        notify("Exported 2× PNG graphic");
        break;
      }
      case "slateModalExportSvg":
        if (slateModal) {
          const r = renderSlateSvg(slateModal.spec);
          exportSlateSvgFile(r.svg, slugFilename(slateModal.spec.title, "svg"));
          notify("Exported standalone SVG");
        }
        break;
      case "slateModalExportPng":
        if (slateModal) {
          const r = renderSlateSvg(slateModal.spec);
          await exportSlatePngFile(r.svg, r.width, r.height, slugFilename(slateModal.spec.title, "png"), 2);
          notify("Exported 2× PNG graphic");
        }
        break;
      case "slateArchiveExportSvg": {
        initSlatePresentations(s);
        const snap = s.slatePresentations.find((x) => x.id === d.id);
        if (snap) {
          const r = renderSlateSvg(snap.spec);
          exportSlateSvgFile(r.svg, slugFilename(snap.title, "svg"));
          notify("Exported archived SVG");
        }
        break;
      }
      case "slateArchiveExportPng": {
        initSlatePresentations(s);
        const snap = s.slatePresentations.find((x) => x.id === d.id);
        if (snap) {
          const r = renderSlateSvg(snap.spec);
          await exportSlatePngFile(r.svg, r.width, r.height, slugFilename(snap.title, "png"), 2);
          notify("Exported archived 2× PNG");
        }
        break;
      }
      case "openCampaign":
        navigate(13);
        filters.campaign = id;
        break;
      case "pickCampaign":
        filters.campaign = id;
        break;
      case "resetCampaign":
        filters = {};
        break;
      case "bulletin":
        navigate(9);
        paper.id = id;
        break;
      case "journalWeek":
        paper = { week: id, category: paper.category };
        window.scrollTo(0, 0);
        break;
      case "journalOffset":
        paper.offset = id;
        window.scrollTo(0, 0);
        break;
      case "journalArchive":
        paper = { archive: true, category: paper.category };
        break;
      case "journalRead":
        paper.id = id;
        paper.key = null;
        window.scrollTo(0, 0);
        break;
      case "journalProfile":
        paper.key = d.id;
        paper.id = null;
        break;
      case "licenseSearch":
        licenses = { view: d.view, query: d.query };
        break;
      case "department":
        if (page !== 23) navigate(23);
        filters.department = d.id;
        filters.renegRole = Object.entries(EXEC_ROLE_TO_DEPARTMENT).find(([, dept]) => dept === d.id)?.[0] || d.id;
        filters.index = 0;
        // Org-chart subsidiary seats keep the Org Chart inspector; table Select Candidate / Inspect opens Subsidiary Leadership with the inspector inline.
        if (isSubsidiarySeatRole(d.id)) {
          filters.executivesSubTab = d.orgSeat === "subsidiary" ? "org" : "subsidiary";
        } else {
          filters.executivesSubTab = "org";
        }
        break;
      case "executivesSubTab": {
        const allowed = ["org", "subsidiary", "roster", "comp", "sandbox"];
        filters.executivesSubTab = allowed.includes(d.id) ? d.id : "org";
        break;
      }
      case "execPage":
        filters.index = id;
        break;
      case "licensePage":
        licenses.offset = id;
        break;
      case "ledgerPage":
        ledgerView.page = id;
        filters.ledgerPage = id;
        financeOverviewSubTab = "ledger";
        break;
      case "ledgerSort": {
        const key = String(d.id || "date");
        if (ledgerView.sort === key) ledgerView.dir = ledgerView.dir === "asc" ? "desc" : "asc";
        else {
          ledgerView.sort = key;
          ledgerView.dir = key === "date" || key === "amount" ? "desc" : "asc";
        }
        ledgerView.page = 1;
        financeOverviewSubTab = "ledger";
        break;
      }
      case "marketSort": {
        const key = String(d.id || "annualGross");
        if (p4dState.marketSort === key) p4dState.marketDir = p4dState.marketDir === "asc" ? "desc" : "asc";
        else {
          p4dState.marketSort = key;
          p4dState.marketDir = key === "rank" || key === "studio" ? "asc" : "desc";
        }
        p4dState.execSubView = "market";
        break;
      }
      case "ledgerPeriod":
        ledgerView.period = ["quarter", "year", "lastYear", "all"].includes(d.id) ? d.id : "all";
        ledgerView.year = "";
        ledgerView.quarter = "";
        ledgerView.page = 1;
        financeOverviewSubTab = "ledger";
        break;
      case "ledgerClear":
        ledgerView = {
          page: 1,
          query: "",
          category: "all",
          project: "all",
          flow: "all",
          period: "all",
          year: "",
          quarter: "",
          sort: ledgerView.sort,
          dir: ledgerView.dir,
          group: ledgerView.group,
        };
        financeOverviewSubTab = "ledger";
        break;
      case "financeOverviewTab":
        financeOverviewSubTab = normalizeFinanceOverviewSubTab(d.id);
        break;
      case "openFinReport":
        finReportPeriod = d.id || "Quarterly";
        finReportCopied = false;
        break;
      case "closeFinReport":
        finReportPeriod = null;
        finReportCopied = false;
        break;
      case "copyFinReport": {
        const rep = generateFinancialReport(s, d.id || finReportPeriod || "Quarterly");
        const txt = formatFinancialReportText(rep);
        try {
          if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(txt);
        } catch {}
        finReportCopied = true;
        notify("Financial report copied");
        break;
      }
      case "annualReportYear":
        setAnnualReportYear(d.id === "" || d.id == null ? null : d.id);
        window.scrollTo(0, 0);
        break;
      case "annualReportTab":
        setAnnualReportTab(d.id || "scorecard");
        break;
      case "copyAnnualReport": {
        const txt = formatClosedAnnualReportText(s, d.id, money);
        try {
          if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(txt);
        } catch {}
        setAnnualReportCopied(true);
        notify("Annual report copied");
        break;
      }
      case "printFinReport":
        try {
          window.print();
        } catch {}
        break;
      case "mgmtCalPage":
        p4dState.calPage = Math.max(1, +d.id || 1);
        render();
        return;
      case "mgmtProdPage":
        p4dState.prodPage = Math.max(1, +d.id || 1);
        render();
        return;
      case "festCircuitSort": {
        const next = nextFestCircuitSort(p4dState.festSort || "week", p4dState.festDir || "asc", String(d.id || "week"));
        p4dState.festSort = next.sortBy;
        p4dState.festDir = next.sortDir;
        render();
        return;
      }
      case "slateSort": {
        slateView = nextSlateSort(slateView, String(d.id || "default"));
        render();
        return;
      }
      case "festSubTab":
        p4dState.festSubTab = ["circuit", "market", "auction"].includes(d.id) ? d.id : "circuit";
        p4dState.festAcqDetailId = null;
        render();
        return;
      case "festAcqOpen":
        p4dState.festSubTab = "market";
        p4dState.festAcqDetailId = d.id != null && d.id !== "" ? Number(d.id) : null;
        render();
        window.scrollTo(0, 0);
        return;
      case "festAcqClose":
        p4dState.festAcqDetailId = null;
        p4dState.festSubTab = "market";
        render();
        window.scrollTo(0, 0);
        return;
      case "calYear":
        calSelectedYear = +d.id;
        break;
      case "studioView":
        p3bState.studioView = d.id === "parents" ? "parents" : "studios";
        break;
      case "inspectStudio":
        p3bState.selectedStudio = d.id || null;
        p3bState.studioTab = "overview";
        p3bState.studioFilmType = "All";
        p3bState.studioFilmQuery = "";
        p3bState.studioFilmSort = "gross";
        p3bState.studioFilmPage = 1;
        break;
      case "studioProfileTab":
        p3bState.studioTab = d.id || "overview";
        break;
      case "studioFilmPage":
        p3bState.studioFilmPage = Math.max(1, +d.id || 1);
        break;
      case "inspectProducer":
        if (d.id) {
          if (page !== 3) navigate(3);
          if (detail == null && (p3bState.selectedProducer == null || p3bState.selectedProducer === "")) {
            rememberTalentListView();
          }
          talentProfileReturn = "leaderboard";
          p4aState.talentPageTab = "leaderboard";
          detail = undefined;
          window.scrollTo(0, 0);
        } else {
          pendingTalentScrollRestore = talentListScrollY;
        }
        p3bState.selectedProducer = d.id || null;
        break;
      case "roadmapView":
        filters.roadmapView = d.view || d.id || "timeline";
        break;
      case "roadmapScope":
        filters.roadmapScope = d.scope || "all";
        break;
      case "journalBack":
        paper.id = paper.key = null;
        break;
      case "journalTalent":
        navigate(3);
        rememberTalentListView();
        talentProfileReturn = "roster";
        detail = id;
        p4aState.talentTab = "overview";
        break;
      case "preset":
        managePreset(d.id, app.querySelector("form"));
        return;
      case "mode":
        sandboxSetup = !!id;
        break;
      case "convert": {
        if (
          !confirm(
            "Create a Sandbox copy and replace only the Sandbox autosave?",
          )
        )
          return;
        const copy = convert(await load(id));
        cloudAutoSync.reset({ keepLastSuccess: true });
        lastAutosave = await persist(4, copy);
        s = copy;
        noteCloudAutosave(4);
        navigate(0);
        break;
      }
      case "newGame":
        sandboxSetup = false;
        navigate(-1);
        break;
      case "page":
        if (id === 10) {
          await refreshSlots();
          if (cloudClient.isSignedIn() && !cloudState.loaded) refreshCloudSaves({ silent: true });
        }
        navigate(id);
        break;
      case "negotiate":
        navigate(20);
        detail = id;
        break;
      case "talentOffset":
        directory.offset = Math.max(0, id);
        detail = undefined;
        window.scrollTo(0, 0);
        break;
      case "talentPageTab":
        p4aState.talentPageTab = d.id === "leaderboard" ? "leaderboard" : "roster";
        p3bState.selectedProducer = null;
        detail = undefined;
        break;
      case "talentSort": {
        const next = nextTalentSort(directory, d.id);
        directory.talentOrder = next.talentOrder;
        directory.talentDir = next.talentDir;
        directory.offset = 0;
        break;
      }
      case "person":
      case "openPerson":
        if (page !== 3) navigate(3);
        if (detail == null && (p3bState.selectedProducer == null || p3bState.selectedProducer === "")) {
          rememberTalentListView();
        }
        p3bState.selectedProducer = null;
        detail = id;
        p4aState.talentTab = "overview";
        window.scrollTo(0, 0);
        break;
      case "closePerson":
        detail = undefined;
        p3bState.selectedProducer = null;
        if (talentProfileReturn === "leaderboard") p4aState.talentPageTab = "leaderboard";
        pendingTalentScrollRestore = talentListScrollY;
        break;
      case "talentProfileTab":
        p4aState.talentTab = d.id || "overview";
        break;
      case "industryHubTab":
        p4dState.industryHubTab = d.id || "filmDb";
        p4dState.selectedFilmId = null;
        if (page === 19 && p4dState.industryHubTab !== "legacy") page = 32;
        window.scrollTo(0, 0);
        break;
      case "rankingsSub":
        p4dState.rankingsSub = d.id || "top250";
        window.scrollTo(0, 0);
        break;
      case "openFilmDb":
        p4dState.filmDbReturn = {
          page,
          detail,
          focus,
          industryHubTab: p4dState.industryHubTab,
          subsidiaryDetailId: p4dState.subsidiaryDetailId,
          subsidiaryDetailTab: p4dState.subsidiaryDetailTab,
          subsidiaryFilmOffset: p4dState.subsidiaryFilmOffset,
          subsidiaryShowId: p4dState.subsidiaryShowId,
          acquisitionsSubTab: p4dState.acquisitionsSubTab,
          scrollY: typeof window !== "undefined" ? window.scrollY : 0,
        };
        p4dState.selectedFilmId = d.id;
        page = 32;
        focus = undefined;
        detail = undefined;
        window.scrollTo(0, 0);
        break;
      case "closeFilmDb": {
        p4dState.selectedFilmId = null;
        const ret = p4dState.filmDbReturn;
        p4dState.filmDbReturn = null;
        if (ret) {
          page = ret.page;
          detail = ret.detail;
          focus = ret.focus;
          if (ret.industryHubTab) p4dState.industryHubTab = ret.industryHubTab;
          if (ret.subsidiaryDetailId != null && ret.subsidiaryDetailId !== "") {
            p4dState.acquisitionsSubTab = ret.acquisitionsSubTab || "owned";
            p4dState.subsidiaryDetailId = ret.subsidiaryDetailId;
            p4dState.subsidiaryDetailTab = ret.subsidiaryDetailTab || "overview";
            p4dState.subsidiaryFilmOffset = ret.subsidiaryFilmOffset || 0;
            p4dState.subsidiaryShowId = ret.subsidiaryShowId || null;
            pendingSubsidiaryScrollRestore = ret.scrollY || 0;
          }
        }
        window.scrollTo(0, 0);
        break;
      }
      case "careerSubTab":
        p4aState.careerSubTab = d.id || "overview";
        p4aState.careerFilmCopied = false;
        break;
      case "careerInnerTab": {
        const raw = String(d.id || "");
        const splitAt = raw.indexOf(":");
        const top = splitAt >= 0 ? raw.slice(0, splitAt) : p4aState.careerSubTab || "overview";
        const inner = splitAt >= 0 ? raw.slice(splitAt + 1) : raw;
        p4aState.careerInnerTabs = { ...(p4aState.careerInnerTabs || {}), [top]: inner };
        break;
      }
      case "wealthSubTab":
        p4aState.wealthSubTab = ["summary", "compensation", "credit", "ledger", "credited"].includes(d.id) ? d.id : "summary";
        break;
      case "creditSubTab":
        p4aState.creditSubTab = ["overview", "borrow", "loans", "fund"].includes(d.id) ? d.id : "overview";
        p4aState.wealthSubTab = "credit";
        break;
      case "personalLedgerPage":
        p4aState.personalLedgerPage = Math.max(1, Number(d.id) || 1);
        p4aState.wealthSubTab = "ledger";
        break;
      case "personalLedgerSort": {
        const key = String(d.id || "date");
        if (p4aState.personalLedgerSort === key) p4aState.personalLedgerDir = p4aState.personalLedgerDir === "asc" ? "desc" : "asc";
        else {
          p4aState.personalLedgerSort = ["date", "description", "category", "amount"].includes(key) ? key : "date";
          p4aState.personalLedgerDir = key === "date" || key === "amount" ? "desc" : "asc";
        }
        p4aState.personalLedgerPage = 1;
        p4aState.wealthSubTab = "ledger";
        break;
      }
      case "personalLedgerClear":
        p4aState.personalLedgerQuery = "";
        p4aState.personalLedgerCategory = "all";
        p4aState.personalLedgerYear = "all";
        p4aState.personalLedgerPage = 1;
        p4aState.wealthSubTab = "ledger";
        break;
      case "ipSubTab":
        p4bState.ipSubTab = d.id || "portfolio";
        if (p4bState.ipSubTab !== "license") p4bState.ipLicenseIpId = "";
        break;
      case "ipContractsTab":
        p4bState.ipContractsTab = ["active", "adaptations", "activity"].includes(d.id) ? d.id : "active";
        p4bState.ipSubTab = "contracts";
        break;
      case "ipContractsPage": {
        const raw = String(d.id || "");
        const [tab, pageRaw] = raw.split(":");
        const page = Math.max(1, Math.trunc(+pageRaw || 1) || 1);
        if (!p4bState.ipContractsPage || typeof p4bState.ipContractsPage !== "object") {
          p4bState.ipContractsPage = { active: 1, adaptations: 1, activity: 1 };
        }
        if (["active", "adaptations", "activity"].includes(tab)) p4bState.ipContractsPage[tab] = page;
        p4bState.ipSubTab = "contracts";
        break;
      }
      case "tvSubTab":
        p4bState.tvSubTab = ["shows", "greenlight", "earnings", "timeline", "links", "awards"].includes(d.id)
          ? d.id
          : "shows";
        break;
      case "tvLinksPage":
        p4bState.tvLinksPage = Math.max(1, Math.trunc(+d.id || 1) || 1);
        p4bState.tvSubTab = "links";
        break;
      case "sandboxControlsTab":
        sandboxControlsTab = SANDBOX_CONTROLS_TABS.some(([id]) => id === d.id) ? d.id : "controls";
        sandboxControlsScroll = 0;
        break;
      case "tvShowsTab":
        p4bState.tvShowsTab = d.id === "cancelled" ? "cancelled" : "active";
        p4bState.tvSubTab = "shows";
        p4bState.tvEditSeriesId = "";
        break;
      case "openTvEdit":
        p4bState.tvEditSeriesId = d.id || d.seriesId || "";
        p4bState.tvSubTab = "shows";
        p4bState.tvRenewal = null;
        break;
      case "closeTvEdit":
        p4bState.tvEditSeriesId = "";
        break;
      case "tvEarningsShowAll":
        p4bState.tvEarningsShowAll = d.id === "1" || d.id === "true";
        p4bState.tvSubTab = "earnings";
        break;
      case "tvEarningsToggle": {
        const id = String(d.id || "");
        const open = Array.isArray(p4bState.tvEarningsOpen) ? p4bState.tvEarningsOpen.map(String) : [];
        p4bState.tvEarningsOpen = open.includes(id) ? open.filter((x) => x !== id) : open.concat(id);
        p4bState.tvSubTab = "earnings";
        break;
      }
      case "openTvRenewal":
        p4bState.tvRenewal = d.id || d.seriesId || "";
        p4bState.tvSubTab = "shows";
        p4bState.tvDrafts = p4bState.tvDrafts || {};
        p4bState.tvDrafts.renewal = { seriesId: p4bState.tvRenewal };
        s = command(s, "beginTvRenewal", { seriesId: p4bState.tvRenewal });
        break;
      case "closeTvRenewal":
        p4bState.tvRenewal = null;
        break;
      case "focusTvRelease":
        p4bState.tvSubTab = "shows";
        p4bState.tvFocusRelease = d.id || "";
        p4bState.tvRenewal = null;
        break;
      case "tvEarningsPeriod":
        p4bState.tvEarningsPeriod = ["quarter", "year", "all"].includes(d.id) ? d.id : "quarter";
        p4bState.tvSubTab = "earnings";
        break;
      case "shopTvRenewal": {
        captureTvDrafts();
        const raw = String(d.id || "");
        const [seriesId, partner] = raw.split("|");
        p4bState.tvRenewal = seriesId;
        p4bState.tvDrafts = p4bState.tvDrafts || {};
        p4bState.tvDrafts.renewal = { ...(p4bState.tvDrafts.renewal || {}), seriesId, partner, offerMode: "shop" };
        p4bState.tvSkipCapture = true;
        break;
      }
      case "licenseIpPrefill":
        p4bState.ipSubTab = "license";
        p4bState.ipLicenseIpId = d.id || "";
        break;
      case "realEstateSubTab":
        p4aState.realEstateSubTab = ["portfolio", "acquire", "leasing", "crews"].includes(d.id)
          ? d.id
          : "portfolio";
        p4aState.realEstatePendingSell = null;
        p4aState.realEstateRenameId = null;
        break;
      case "setRealEstateQty": {
        const type = String(d.id || "");
        const qty = Math.max(1, Math.min(25, Math.trunc(Number(d.qty) || 1)));
        p4aState.realEstateQty = { ...(p4aState.realEstateQty || {}), [type]: qty };
        break;
      }
      case "setRealEstateView":
        p4aState.realEstateView = d.id === "group" ? "group" : "list";
        break;
      case "promptRenameRealEstate":
        p4aState.realEstateRenameId = d.id != null && d.id !== "" ? d.id : null;
        p4aState.realEstatePendingSell = null;
        break;
      case "cancelRenameRealEstate":
        p4aState.realEstateRenameId = null;
        break;
      case "promptSellRealEstate":
        p4aState.realEstatePendingSell = d.id != null && d.id !== "" ? d.id : null;
        p4aState.realEstateRenameId = null;
        break;
      case "cancelSellRealEstate":
        p4aState.realEstatePendingSell = null;
        break;
      case "confirmSellRealEstate":
        p4aState.realEstatePendingSell = null;
        s = command(s, "sellRealEstate", { id: d.id });
        try {
          lastAutosave = await persist(auto(), s, lastAutosave);
        } catch {
          saveFailed = true;
        }
        break;
      case "retroFilter":
        p4aState.retroFilter = d.id || "all";
        break;
      case "retroOrder":
        p4aState.retroOrder = d.id === "newest" ? "newest" : "oldest";
        break;
      case "retroCopy": {
        const txt = retrospectiveText(s, { order: p4aState.retroOrder, filter: p4aState.retroFilter });
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(txt).then(
            () => notify("Biography copied to clipboard"),
            () => { if (!copyTextFallback(txt)) notify("Could not copy automatically. Use Download .txt instead."); },
          );
        } else if (!copyTextFallback(txt)) notify("Clipboard unavailable. Use Download .txt instead.");
        break;
      }
      case "retroTxt": {
        const txt = retrospectiveText(s, { order: p4aState.retroOrder, filter: p4aState.retroFilter });
        downloadBlob(new Blob([txt], { type: "text/plain;charset=utf-8" }), biographyFilename(s, "txt"));
        notify("Biography downloaded");
        break;
      }
      case "retroPdf": {
        try {
          const bytes = buildBiographyPdf(s, { order: p4aState.retroOrder, filter: p4aState.retroFilter });
          downloadBlob(new Blob([bytes], { type: "application/pdf" }), biographyFilename(s, "pdf"));
          notify("PDF biography downloaded");
        } catch (err) {
          console.error(err);
          notify("Could not create the PDF biography");
        }
        break;
      }
      case "careerLbPage":
        p4aState.careerLbPage = Math.max(1, Number(id) || 1);
        break;
      case "careerLbJump": {
        // Clear any name search and land on the page holding the player's row.
        p4aState.careerLbQuery = "";
        const full = careerLeaderboard(s, p4aState.careerLbRole || "All", p4aState.careerLbSort || "totalGross");
        const me = full.find((r) => r.isPlayer);
        p4aState.careerLbPage = me ? Math.floor((me.rank - 1) / 50) + 1 : 1;
        break;
      }
      case "careerFilmPage":
        p4aState.careerFilmOffset = Math.max(0, Number(id) || 0);
        p4aState.careerFilmCopied = false;
        break;
      case "careerFilmViewAll":
        p4aState.careerFilmViewAll = d.id === "1" || d.id === "true" || d.id === true;
        p4aState.careerFilmOffset = 0;
        p4aState.careerFilmCopied = false;
        break;
      case "copyCareerFilmography": {
        const entries = filteredPersonalFilmography(s, p4aState);
        const txt = formatPersonalFilmographyText(entries, {
          founderName: s.producer || "Studio Founder",
        });
        let ok = false;
        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(txt);
            ok = true;
          }
        } catch {}
        if (!ok) ok = copyTextFallback(txt, "");
        p4aState.careerFilmCopied = ok;
        if (ok) notify("Filmography copied to clipboard");
        else notify("Could not copy automatically");
        render();
        if (ok) {
          setTimeout(() => {
            if (p4aState.careerFilmCopied) {
              p4aState.careerFilmCopied = false;
              render();
            }
          }, 2000);
        }
        return;
      }
      case "libraryBack":
        focus = undefined;
        window.scrollTo(0, 0);
        break;
      case "libraryReset":
        filters = { compare: filters.compare };
        break;
      case "libraryPage":
        filters.offset = id;
        window.scrollTo(0, 0);
        break;
      case "compareFilm": {
        const chosen = filters.compare || [];
        filters.compare = chosen.includes(id)
          ? chosen.filter((x) => x !== id)
          : [...chosen, id].slice(-2);
        if (filters.compare.length === 2) window.scrollTo(0, 0);
        break;
      }
      case "libraryOffers":
        navigate(17);
        licenses.query = s.films.find((f) => f.id === id).title;
        break;
      case "film": {
        const fromSubsidiary = p4dState.subsidiaryDetailId != null && p4dState.subsidiaryDetailId !== "";
        if (fromSubsidiary) rememberSubsidiaryReturn();
        const savedReturn = p4dState.subsidiaryReturn;
        if (page !== 7) navigate(1);
        else window.scrollTo(0, 0);
        if (savedReturn) p4dState.subsidiaryReturn = savedReturn;
        focus = id;
        filmDetailTab = "overview";
        claimReleaseFilmId = null;
        break;
      }
      case "closeSubsidiaryFilm": {
        const ret = p4dState.subsidiaryReturn;
        focus = undefined;
        if (!restoreSubsidiaryReturn(ret)) {
          page = 35;
          p4dState.acquisitionsSubTab = "owned";
        }
        break;
      }
      case "openClaimRelease":
        claimReleaseFilmId = id;
        render();
        return;
      case "cancelClaimRelease":
        claimReleaseFilmId = null;
        render();
        return;
      case "original":
        navigate(1);
        original = true;
        break;
      case "delete":
        if (confirm("Delete this save permanently?")) {
          await remove(id);
          remember(id, null);
          if (id === auto()) lastAutosave = null;
        }
        break;
      case "save":
        if (!read(id) || confirm("Replace this save?")) {
          await persist(id, s);
          notify("Game saved");
          if (cloudClient.isSignedIn() && cloudState.autoSync) {
            void uploadLocalSlotToCloud(id, { silent: true });
          }
        }
        break;
      case "exportSave": {
        const target = await load(id);
        if (!target) throw Error("No save in that slot to export.");
        const fileText = serializeSaveFile(target, id);
        triggerDownloadFile(suggestedSaveFilename(target), fileText);
        notify("Exported " + suggestedSaveFilename(target));
        return;
      }
      case "triggerImportSave": {
        const input = app.querySelector("[data-import-file]");
        if (input) {
          input.value = "";
          input.click();
        }
        return;
      }
      case "cloudAuthTab":
        cloudState.authTab = d.id === "register" ? "register" : "login";
        cloudState.error = "";
        cloudState.status = "";
        break;
      case "cloudRegister":
      case "cloudLogin": {
        cloudState.busy = true;
        cloudState.error = "";
        cloudState.status = "";
        render();
        try {
          if (a === "cloudRegister") {
            await cloudClient.register(d.username, d.password);
            cloudState.status = "Account created and signed in.";
          } else {
            await cloudClient.login(d.username, d.password);
            cloudState.status = "Signed in to Cloud Saves.";
          }
          notify(cloudState.status);
          const list = await cloudClient.listCloudSaves();
          cloudState.slots = list?.slots || [];
          cloudState.loaded = true;
        } catch (err) {
          cloudState.error = err?.message || "Authentication failed.";
        } finally {
          cloudState.busy = false;
        }
        break;
      }
      case "cloudLogout":
        cloudAutoSync.reset();
        await cloudClient.logout();
        cloudState.authTab = "login";
        cloudState.slots = [];
        cloudState.loaded = false;
        cloudState.conflict = null;
        cloudState.error = "";
        cloudState.status = "Signed out. Local saves remain on this device.";
        notify("Signed out of Cloud Saves");
        break;
      case "cloudRefresh":
        await refreshCloudSaves();
        return;
      case "cloudToggleAutoSync":
        cloudState.autoSync = !cloudState.autoSync;
        cloudClient.setAutoSync(cloudState.autoSync);
        notify(cloudState.autoSync ? "Cloud auto-sync enabled (manual saves + background autosaves)" : "Cloud auto-sync turned off");
        if (!cloudState.autoSync) cloudAutoSync.reset({ keepLastSuccess: true });
        else if (s && cloudClient.isSignedIn()) cloudAutoSync.noteLocalAutosave({ slotIndex: auto(), week: s.week });
        break;
      case "cloudUploadSlot":
        await uploadLocalSlotToCloud(id);
        return;
      case "cloudDownloadSlot":
        await downloadCloudSlotToLocal(id);
        return;
      case "cloudDeleteSlot": {
        const slotId = slotIdForIndex(id);
        if (!slotId) return;
        if (!confirm("Delete this Cloud Save permanently? Your local save will stay intact.")) return;
        cloudState.busy = true;
        cloudState.error = "";
        render();
        try {
          await cloudClient.deleteCloudSave(slotId);
          cloudState.slots = cloudState.slots.filter((x) => x.slot !== slotId);
          cloudState.status = "Deleted Cloud Save.";
          notify("Cloud Save deleted");
        } catch (err) {
          cloudState.error = err?.message || "Failed to delete Cloud Save.";
        } finally {
          cloudState.busy = false;
        }
        break;
      }
      case "cloudResolveConflict": {
        const c = cloudState.conflict;
        if (!c) return;
        if (d.id === "cancel") {
          cloudState.conflict = null;
          // Leave background autosync paused for this slot: retrying would only
          // hit the same 409. A manual Upload / Sync resumes it.
          break;
        }
        if (d.id === "keepLocal") {
          await uploadLocalSlotToCloud(c.slotIndex, { force: true });
          if (!cloudState.conflict) cloudAutoSync.resume();
          return;
        }
        if (d.id === "loadCloud") {
          if (c.downloadedPayload) {
            const { state: imported, version } = await writeRawSlot(c.slotIndex, c.downloadedPayload);
            remember(c.slotIndex, imported);
            if (c.cloud) cloudClient.setSyncRecord(c.slotId, c.cloud);
            cloudState.conflict = null;
            s = imported;
            lastAutosave = c.slotIndex === auto() ? version : undefined;
            cloudAutoSync.reset();
            notify(`Loaded ${imported.studio} from Cloud Saves.`);
            navigate(0);
            return;
          }
          await downloadCloudSlotToLocal(c.slotIndex, { force: true });
          return;
        }
        break;
      }
      case "cloudDeleteAccount":
        if (
          !confirm(
            "Permanently delete your Cloud Saves account and ALL cloud save files? This cannot be undone. Local browser saves on this device will NOT be deleted.",
          )
        )
          return;
        cloudState.busy = true;
        cloudState.error = "";
        render();
        try {
          await cloudClient.deleteAccount();
          cloudState.slots = [];
          cloudState.loaded = false;
          cloudState.conflict = null;
          cloudAutoSync.reset();
        cloudState.status = "Cloud account and all cloud saves deleted.";
          notify("Cloud account deleted");
        } catch (err) {
          cloudState.error = err?.message || "Failed to delete cloud account.";
        } finally {
          cloudState.busy = false;
        }
        break;
      default:
        if (a === "load") {
          if (
            (s || (id % 4 && read(id >= 4 ? 4 : 0))) &&
            !confirm("Load this game and replace autosave?")
          )
            return;
          const { state: loaded, version } = await snapshot(id);
          if (!loaded) throw Error("Save no longer available");
          s = loaded;
          setWindowsPage(1);
          setWindowsResult("");
          lastAutosave = id === auto() ? version : undefined;
          cloudAutoSync.reset({ keepLastSuccess: true });
          navigate(0);
        } else if (a === "new") {
          if (
            read(d.mode === "Sandbox" ? 4 : 0) &&
            !confirm("Replace the autosave? Manual saves will remain.")
          )
            return;
          if (d.mode === "Sandbox")
            d.preset =
              app.querySelector("[name=scenario]").selectedOptions[0].text;
          s = create(d);
          lastAutosave = undefined;
          cloudAutoSync.reset({ keepLastSuccess: true });
          scheduleRivals(s);
          navigate(0);
        } else {
          if (
            a === "deletePlan" &&
            !confirm(
              "Remove this entry and its character plans? Productions and financial history stay intact. Dropping an open public commitment hurts trust.",
            )
          )
            return;
          if (
            a === "cancel" &&
            !confirm("Cancel this project? Money spent will be lost.")
          )
            return;
          if (
            a === "deleteBrand" &&
            !confirm("Delete this unused franchise? It disappears from lists and dropdowns. Array positions stay fixed, and any owned IP rights stay yours.")
          )
            return;
          if (["pay", "cut", "delay"].includes(a)) {
            d.choice = a;
            a = "resolve";
          }
          if (
            [
              "sbSkip",
              "sbFilm",
              "sbCanon",
              "sbBallot",
              "sbOutcome",
              "sbMoney",
              "sbBenchmark",
              "sbTalent",
              "sbCharacter",
              "sbStudio",
            ].includes(a) &&
            !confirm("Apply this Sandbox change to the current game?")
          )
            return;
          if (a === "planDate") d.wait = d.targetWait;
          if (
            ["sellBrand", "endSeries", "dismiss"].includes(a) &&
            !confirm("Confirm this decision?")
          )
            return;
          if (a === "acquisitionsTab") {
            p4dState.acquisitionsSubTab = d.id || "publishers";
            p4dState.maDiligenceTarget = null;
            clearSubsidiaryDetail();
            render();
            return;
          }
          if (a === "openSubsidiary") {
            rememberSubsidiaryListView();
            initExecSuite(s);
            p4dState.acquisitionsSubTab = "owned";
            p4dState.subsidiaryDetailId = d.id;
            p4dState.subsidiaryDetailTab = "overview";
            p4dState.subsidiaryFilmOffset = 0;
            p4dState.subsidiaryFoldConfirm = false;
            p4dState.subsidiaryShowId = null;
            p4dState.subsidiaryRenameId = null;
            p4dState.subsidiaryRenameError = "";
            p4dState.subsidiaryRenameDraft = "";
            p4dState.subsidiaryMergeOpen = false;
            p4dState.subsidiaryMergeError = "";
            p4dState.subsidiaryMergeDraft = null;
            window.scrollTo(0, 0);
            render();
            return;
          }
          if (a === "closeSubsidiary") {
            clearSubsidiaryDetail();
            p4dState.acquisitionsSubTab = "owned";
            pendingSubsidiaryScrollRestore = subsidiaryListScrollY;
            render();
            return;
          }
          if (a === "subsidiaryPageTab") {
            p4dState.subsidiaryDetailTab = d.id || "overview";
            p4dState.subsidiaryFilmOffset = 0;
            p4dState.subsidiaryShowId = null;
            p4dState.subsidiaryFoldConfirm = false;
            p4dState.subsidiaryMergeOpen = false;
            render();
            return;
          }
          if (a === "subsidiaryFilmPage") {
            p4dState.subsidiaryFilmOffset = Math.max(0, Number(d.id) || 0);
            render();
            return;
          }
          if (a === "promptRenameBrand") {
            franchiseRename.id = d.id != null && d.id !== "" ? d.id : null;
            franchiseRename.error = "";
            franchiseRename.draft = "";
            render();
            const input = app.querySelector(".franchise-rename-form input[name=name]");
            if (input) {
              input.focus();
              input.select();
            }
            return;
          }
          if (a === "cancelRenameBrand") {
            franchiseRename.id = null;
            franchiseRename.error = "";
            franchiseRename.draft = "";
            render();
            return;
          }
          if (a === "promptRenameSubsidiary") {
            p4dState.subsidiaryRenameId = d.id != null && d.id !== "" ? d.id : null;
            p4dState.subsidiaryRenameError = "";
            p4dState.subsidiaryRenameDraft = "";
            p4dState.subsidiaryFoldConfirm = false;
            render();
            const input = app.querySelector(".sub-rename-form input[name=name]");
            if (input) {
              input.focus();
              input.select();
            }
            return;
          }
          if (a === "cancelRenameSubsidiary") {
            p4dState.subsidiaryRenameId = null;
            p4dState.subsidiaryRenameError = "";
            p4dState.subsidiaryRenameDraft = "";
            render();
            return;
          }
          if (a === "requestFoldSubsidiary") {
            p4dState.subsidiaryFoldConfirm = true;
            p4dState.subsidiaryRenameId = null;
            p4dState.subsidiaryRenameError = "";
            p4dState.subsidiaryRenameDraft = "";
            render();
            return;
          }
          if (a === "cancelFoldSubsidiary") {
            p4dState.subsidiaryFoldConfirm = false;
            render();
            return;
          }
          if (a === "requestMergeSubsidiary") {
            p4dState.subsidiaryMergeOpen = true;
            p4dState.subsidiaryMergeError = "";
            p4dState.subsidiaryMergeDraft = null;
            p4dState.subsidiaryFoldConfirm = false;
            p4dState.subsidiaryRenameId = null;
            render();
            return;
          }
          if (a === "cancelMergeSubsidiary") {
            p4dState.subsidiaryMergeOpen = false;
            p4dState.subsidiaryMergeError = "";
            p4dState.subsidiaryMergeDraft = null;
            render();
            return;
          }
          if (a === "openSubsidiaryShow") {
            p4dState.subsidiaryShowId = d.id;
            window.scrollTo(0, 0);
            render();
            return;
          }
          if (a === "closeSubsidiaryShow") {
            p4dState.subsidiaryShowId = null;
            p4dState.subsidiaryDetailTab = "tv";
            render();
            return;
          }
          if (a === "confirmFoldSubsidiary") {
            d = { ...d, subsidiaryId: d.subsidiaryId ?? d.id };
            a = "foldSubsidiary";
          }
          if (a === "windowBulk") {
            const view = getWindowsView();
            d = { exclusive: d.exclusive, query: view.query, status: view.status };
          }
          if (a === "streamingTab") {
            setStreamingTab(d.id || "overview");
            render();
            return;
          }
          if (a === "novuxTab") {
            p4aState.novuxTab = ["rd", "moonshots", "licensing", "history"].includes(d.id) ? d.id : "rd";
            if (p4aState.novuxTab !== "moonshots") p4aState.moonshotFocus = "";
            render();
            return;
          }
          if (a === "moonshotFocus") {
            p4aState.novuxTab = "moonshots";
            p4aState.moonshotFocus = d.id || "";
            render();
            return;
          }
          if (a === "moonshotGroup") {
            p4aState.novuxTab = "moonshots";
            p4aState.moonshotGroup = ["all", "research", "buildings"].includes(d.id) ? d.id : "all";
            p4aState.moonshotFocus = "";
            render();
            return;
          }
          if (a === "moonshotStatus") {
            p4aState.novuxTab = "moonshots";
            p4aState.moonshotStatus = ["all", "available", "progress", "locked", "complete"].includes(d.id)
              ? d.id
              : "all";
            p4aState.moonshotFocus = "";
            render();
            return;
          }
          if (a === "openMaDiligence") {
            const raw = String(d.id || "");
            const [kind, val] = raw.split(":");
            if (kind === "studio") {
              p4dState.maDiligenceTarget = { kind: "studio", companyIndex: +val };
              p4dState.acquisitionsSubTab = "studios";
            } else if (kind === "publisher") {
              p4dState.maDiligenceTarget = { kind: "publisher", catalogId: val };
              p4dState.acquisitionsSubTab = "publishers";
            }
            window.scrollTo(0, 0);
            render();
            return;
          }
          if (a === "closeMaDiligence") {
            p4dState.maDiligenceTarget = null;
            window.scrollTo(0, 0);
            render();
            return;
          }
          if (a === "acquireIpCatalog") {
            const raw = String(d.id || "");
            if (raw.includes("|")) {
              const [cid, cPct, dPct, ePct] = raw.split("|");
              d = { ...d, catalogId: cid, financing: { cashPct: +cPct, debtPct: +dPct, equityPct: +ePct } };
            } else {
              d = { ...d, catalogId: raw };
            }
          }
          if (a === "acquireRivalStudio") {
            const raw = String(d.id || "");
            if (raw.includes("|")) {
              const [idxStr, cPct, dPct, ePct] = raw.split("|");
              d = { ...d, companyIndex: +idxStr, financing: { cashPct: +cPct, debtPct: +dPct, equityPct: +ePct } };
            } else {
              d = { ...d, companyIndex: +raw };
            }
          }
          if (a === "raiseInvestment") d = { ...d, roundId: d.id };
          if (["buyRealEstate", "constructRealEstate", "leaseRealEstate"].includes(a)) {
            const raw = String(d.id || "");
            const [typePart, qtyPart] = raw.includes("|") ? raw.split("|") : [raw, d.qty || "1"];
            d = { ...d, type: typePart, qty: Math.max(1, Math.min(25, Math.trunc(Number(qtyPart) || 1))) };
          }
          if (a === "sellRealEstate") {
            // Direct sell only via confirmSellRealEstate; ignore accidental direct sells.
            p4aState.realEstatePendingSell = d.id != null && d.id !== "" ? d.id : null;
            render();
            return;
          }
          if (a === "toggleLeaseExcess") d = { ...d, enabled: d.id };
          if (a === "upgradeAllRealEstate") d = { ...d, mode: d.id === "max" ? "max" : "step" };
          if (a === "toggleAutoUpgradeRealEstate") d = { ...d, enabled: d.id };
          if (a === "renameRealEstate") p4aState.realEstateRenameId = null;
          if (a === "renameSubsidiary") {
            d = { ...d, subsidiaryId: d.subsidiaryId ?? d.id, name: d.name ?? d.newName };
            p4dState.subsidiaryRenameDraft = d.name ?? "";
          }
          if (a === "mergeSubsidiary") {
            d = { ...d, subsidiaryId: d.subsidiaryId ?? d.id };
            p4dState.subsidiaryMergeDraft = { targetId: d.targetId ?? "", name: d.name ?? "", keepPresident: d.keepPresident ?? "" };
          }
          if (a === "renameBrand") {
            d = { ...d, brand: d.brand ?? d.id, name: d.name ?? d.title };
            franchiseRename.draft = d.name ?? "";
          }
          if (a === "startNovuxResearch") d = { ...d, techId: d.id };
          if (["startMoonshotResearch", "fundMoonshotTranche", "pauseMoonshotResearch", "resumeMoonshotResearch"].includes(a)) {
            d = { ...d, techId: d.id };
          }
          if (a === "setNovuxAutoLicensing") d = { ...d, enabled: d.id === "1" || d.id === "true" };
          if (["renewTvSeries", "cancelTvSeries", "reviveTvSeries", "syndicateTvSeries", "releaseTvSeason", "setTvAutoRelease", "counterTvRenewal", "updateTvReleaseSettings"].includes(a)) {
            d = { ...d, seriesId: d.seriesId || d.id };
          }
          if (a === "setTvAutoRelease") {
            const show = (s.television?.series || []).find((x) => String(x.id) === String(d.seriesId || d.id));
            d = { ...d, enabled: !(show && show.autoRelease) };
          }
          if (a === "setAutoLicenseDefault") d = { ...d, enabled: d.id === "1" || d.id === "true" };
          if (a === "setFilmAutoLicense" && typeof d.id === "string" && d.id.includes(":")) {
            const [fid, en] = d.id.split(":");
            d = { ...d, id: +fid, enabled: en === "1" || en === "true" };
          }
          if (a === "execSubView") {
            p4dState.execSubView = d.id || "overview";
            p4dState.execCopied = false;
            render();
            return;
          }
          if (a === "copyExecSummary") {
            const txt = formatExecutiveSummaryText(s, { period: p4dState.execPeriod, scope: p4dState.execScope });
            if (navigator.clipboard?.writeText) {
              navigator.clipboard.writeText(txt).catch(() => {});
            }
            p4dState.execCopied = true;
            notify("Executive summary copied to clipboard");
            render();
            return;
          }
          if (a === "printExecSummary") {
            if (typeof window !== "undefined" && typeof window.print === "function") {
              window.print();
            }
            return;
          }
          if (a === "opexSubTab") {
            p4dState.opexSubTab = resolveOpexSubTab(d.id);
            render();
            return;
          }
          if (a === "capTableTab") {
            p4dState.capTableTab = d.id || "cap";
            render();
            return;
          }
          if (a === "ipoSubTab") {
            p4dState.ipoSubTab = ["overview", "investors", "earnings", "reactions", "split", "actions"].includes(d.id) ? d.id : "overview";
            p4dState.splitConfirm = false;
            render();
            return;
          }
          if (a === "ipoReview") {
            const form = app.querySelector('form[data-action="launchIPO"]');
            if (form) {
              p4dState.ipoTicker = form.elements.ticker?.value || "";
              p4dState.ipoFloatPct = Number(form.elements.floatPct?.value) || 20;
              p4dState.ipoTargetLow = form.elements.targetPriceLow?.value || "";
              p4dState.ipoTargetHigh = form.elements.targetPriceHigh?.value || "";
            }
            p4dState.ipoConfirm = true;
            render();
            return;
          }
          if (a === "ipoCancelConfirm") {
            p4dState.ipoConfirm = false;
            render();
            return;
          }
          if (a === "ipoSuggestRange") {
            p4dState.ipoTargetLow = "18";
            p4dState.ipoTargetHigh = "28";
            p4dState.ipoConfirm = false;
            render();
            return;
          }
          if (a === "splitReview") {
            p4dState.splitConfirm = true;
            render();
            return;
          }
          if (a === "splitCancelConfirm") {
            p4dState.splitConfirm = false;
            render();
            return;
          }
          if (a === "saleReview") {
            const card = app.querySelector(".founder-sale-card");
            if (card) {
              p4dState.saleMode = card.querySelector('[name="saleMode"]')?.value === "shares" ? "shares" : "pct";
              p4dState.salePct = card.querySelector('[name="salePct"]')?.value || 5;
              p4dState.saleShares = card.querySelector('[name="saleShares"]')?.value || "";
            }
            p4dState.saleConfirm = true;
            render();
            return;
          }
          if (a === "saleCancelConfirm") {
            p4dState.saleConfirm = false;
            render();
            return;
          }
          if (a === "placementReview") {
            const card = app.querySelector(".placement-card");
            if (card) {
              p4dState.placementPct = card.querySelector('[name="placementPct"]')?.value || 5;
              p4dState.placementPartner = card.querySelector('[name="placementPartner"]')?.value || "";
            }
            p4dState.placementConfirm = true;
            render();
            return;
          }
          if (a === "placementCancelConfirm") {
            p4dState.placementConfirm = false;
            render();
            return;
          }
          if (a === "dismissCapTableAlert") {
            p4dState.capTableDismissedAlert = d.id || "";
            render();
            return;
          }
          if (a === "corpLifeTab") {
            p4dState.corpLifeTab = d.id || "culture";
            if (p4dState.corpLifeTab === "culture") p4dState.corpLifeCultureTab = "profile";
            render();
            return;
          }
          if (a === "corpLifeCultureTab") {
            p4dState.corpLifeCultureTab = d.id || "profile";
            render();
            return;
          }
          if (a === "distTab") {
            setDistributionTab(d.id || "overview");
            render();
            return;
          }
          if (a === "distAgreement") {
            setSelectedAgreement(d.id);
            render();
            if (typeof window !== "undefined") window.scrollTo(0, 0);
            return;
          }
          if (a === "distAgreementBack") {
            setSelectedAgreement(null);
            render();
            return;
          }
          if (a === "distBookingPage") {
            setAgreementBookingPage(d.id);
            render();
            return;
          }
          if (a === "distSelfBookingPage") {
            setSelfBookingPage(d.id);
            render();
            return;
          }
          if (a === "filmDetailTab") {
            filmDetailTab = normalizeFilmDetailTab(d.id);
            render();
            return;
          }
          if (a === "corpLifeScale") {
            p4dState.corpLifeScale = d.id || "standard";
            render();
            return;
          }
          if (a === "corpLifeHistPage") {
            p4dState.corpLifeHistPage = Math.max(1, Number(d.id) || 1);
            render();
            return;
          }
          if (a === "configureSandboxCorporateLife" && d.id !== "" && d.id != null && d.enabled === undefined) {
            d = { ...d, enabled: d.id === "1" || d.id === "true" };
          }
          if (a === "terminateExecutive" && !d.role) d = { ...d, role: d.id };
          if (a === "refreshExecutiveCandidates" && !d.role) d = { ...d, role: d.id };
          if (a === "renegotiateExecutive" && d.role) filters.renegRole = d.role;
          s = command(s, a, d);
          if (a === "windowBulk") {
            const message = s.news[0]?.text || "";
            setWindowsResult(message);
            notify(message);
          }
          if (a === "createTvSeries") {
            if (p4bState.tvDrafts) delete p4bState.tvDrafts.greenlight;
            p4bState.tvSubTab = "shows";
            p4bState.tvSkipCapture = true;
          }
          if (a === "renewTvSeries") {
            p4bState.tvRenewal = null;
            if (p4bState.tvDrafts) delete p4bState.tvDrafts.renewal;
            p4bState.tvSkipCapture = true;
          }
          if (a === "cancelTvSeries") {
            p4bState.tvShowsTab = "cancelled";
            p4bState.tvEditSeriesId = "";
          }
          if (a === "reviveTvSeries") {
            p4bState.tvShowsTab = "active";
            p4bState.tvSubTab = "shows";
            p4bState.tvEditSeriesId = "";
          }
          if (a === "updateTvReleaseSettings" && p4bState.tvDrafts) {
            delete p4bState.tvDrafts["edit:" + (d.seriesId || d.id)];
            p4bState.tvSkipCapture = true;
          }
          if (a === "indieAuctionAccept" || a === "indieAuctionDecline") p4dState.festSubTab = "auction";
          if (a === "acquire") {
            p4dState.festSubTab = "market";
            p4dState.festAcqDetailId = null;
          }
          if (a === "submit") p4dState.festSubTab = "circuit";
          if (a === "distNegotiate") {
            setDistributionTab("overview");
            notify("Distribution agreement signed");
          }
          if (a === "distRenew" || a === "distActivateOption" || a === "distExerciseOption") {
            if (a === "distRenew" && s.distribution?.pendingRenewal) setDistributionTab("negotiate");
            notify(s.distribution?.lastFeedback || (a === "distRenew" ? "Distribution agreement renewal processed" : "Distribution option updated"));
          }
          if (a === "applyForFinancing" && s.startup?.lastOutcome) {
            const out = s.startup.lastOutcome;
            p4dState.capTableDismissedAlert = "";
            notify(
              out.approved
                ? "Accepted by " + out.name + "! +" + money(out.amount) + (out.dilutive ? " (" + out.equityPct + "% equity)" : " (non-dilutive)")
                : out.name + " declined — cooldown until Week " + out.cooldownUntil,
            );
          }
          if (a === "launchIPO") {
            p4dState.ipoConfirm = false;
            p4dState.ipoSubTab = "overview";
          }
          if (a === "executeStockSplit") {
            p4dState.splitConfirm = false;
            p4dState.ipoSubTab = "overview";
            notify("Stock split completed");
          }
          if (a === "executePrivatePlacement") {
            p4dState.placementConfirm = false;
          }
          if (a === "raiseFundingRound" && s.ownership?.lastRoundOutcome) {
            const rnd = s.ownership.lastRoundOutcome;
            p4dState.capTableDismissedAlert = "";
            notify(
              "Closed " + (rnd.roundName || rnd.round || rnd.name || "Funding Round") + " — +" + money(rnd.amount) + " from " + (rnd.investorName || rnd.investor || "investor") + " (" + Number(rnd.equityPct).toFixed(2) + "% equity)",
            );
          }
          if (a === "advance") {
            paper = {};
            if (page === 11) delete filters.eventWeek;
          }
          if (a === "present") filters.conHistory = 0;
          if (a === "saveConvention") notify("Convention draft updated");
          if (a === "renameStudio") notify("Studio renamed to " + s.studio);
          if (a === "renameSubsidiary") {
            p4dState.subsidiaryRenameId = null;
            p4dState.subsidiaryRenameError = "";
            p4dState.subsidiaryRenameDraft = "";
            const renamed = (s.corporate?.subsidiaries || []).find((sub) => String(sub.id) === String(d.subsidiaryId ?? d.id));
            notify("Subsidiary renamed to " + (renamed?.name || d.name || ""));
          }
          if (a === "renameBrand") {
            franchiseRename.id = null;
            franchiseRename.error = "";
            franchiseRename.draft = "";
            const renamed = s.brands?.[+(d.brand ?? d.id)];
            notify("Franchise renamed to " + (renamed?.title || d.name || ""));
          }
          if (a === "claimFilmRelease" || a === "assignFilmSubsidiary") claimReleaseFilmId = null;
          if (a === "mergeSubsidiary") {
            const survivorId = d.targetId;
            p4dState.subsidiaryMergeOpen = false;
            p4dState.subsidiaryMergeError = "";
            p4dState.subsidiaryMergeDraft = null;
            p4dState.subsidiaryDetailId = survivorId;
            p4dState.subsidiaryDetailTab = "overview";
            p4dState.subsidiaryFilmOffset = 0;
            const survivor = (s.corporate?.subsidiaries || []).find((sub) => String(sub.id) === String(survivorId));
            notify("Merged into " + (survivor?.name || "subsidiary"));
          }
          if (a === "foldSubsidiary") {
            clearSubsidiaryDetail();
            p4dState.acquisitionsSubTab = "owned";
            pendingSubsidiaryScrollRestore = subsidiaryListScrollY;
          }
          if (a === "renegotiateExecutive") notify("Compensation package updated");
          if (a.startsWith("sb")) notify("Sandbox updated");
          if (["buy", "create", "acquire", "renew"].includes(a)) {
            navigate(1);
            focus = s.films.at(-1).id;
          }
          if (a === "advance" && s.films.some((f) => f.event)) {
            navigate(1);
            focus = s.films.find((f) => f.event).id;
          }
        }
        try {
          // IP Marketplace purchases redraw straight away; store this autosave
          // without the slow LZW pass so late-game saves don't stall the result.
          lastAutosave = await persist(auto(), s, lastAutosave, !IP_MARKET_ACTIONS.has(a));
        } catch (error) {
          saveFailed = true;
          notify(
            error instanceof SaveConflict
              ? error.message
              : "Autosave failed. Free browser storage before closing.",
          );
        }
    }
    if (
      [
        "spot",
        "plan",
        "part",
        "character",
        "canon",
        "link",
        "press",
        "submit",
        "consider",
        "accept",
        "reject",
        "counter",
        "announce",
        "revisePlan",
        "present",
        "partner",
      ].includes(a) &&
      !saveFailed
    )
      notify(
        {
          counter: "Negotiation resolved. Check the offer or news.",
          submit: "Festival submission sent",
          consider: "Awards entry submitted",
          spot: "Campaign activity booked",
          accept: "License signed",
          reject: "Offer declined",
          present: "Presentation complete",
        }[a] || "Changes saved",
      );
    const expanded = [...app.querySelectorAll("details[open]")].map(
      (x) => x.querySelector("summary").textContent,
    );
    render();
    if (a === "execPage")
      app.querySelector(".exec-tools")?.scrollIntoView({ block: "start" });
    if (a === "negotiate")
      app
        .querySelector("form[data-action=proposeDeal]")
        .closest("details").open = true;
    if (!["page", "film", "load", "new"].includes(a))
      for (const x of app.querySelectorAll("details"))
        if (expanded.includes(x.querySelector("summary").textContent))
          x.open = true;
    if (a === "original" && d.id !== "") {
      app.querySelector("[name=brand]").value = d.id;
      app.querySelector("[name=kind]").value = s.empire.ips.some(
        (x) => x.brand === +d.id,
      )
        ? "Original"
        : "Sequel";
    }
  } catch (e) {
    if (a === "renameSubsidiary") {
      p4dState.subsidiaryRenameId = d.subsidiaryId ?? d.id ?? p4dState.subsidiaryDetailId;
      p4dState.subsidiaryRenameError = e.message;
      p4dState.subsidiaryRenameDraft = d.name ?? d.newName ?? "";
      render();
      const input = app.querySelector(".sub-rename-form input[name=name]");
      if (input) input.focus();
      return;
    }
    if (a === "mergeSubsidiary") {
      p4dState.subsidiaryMergeOpen = true;
      p4dState.subsidiaryMergeError = e.message;
      render();
      return;
    }
    if (a === "renameBrand") {
      franchiseRename.id = d.brand ?? d.id ?? franchiseRename.id;
      franchiseRename.error = e.message;
      franchiseRename.draft = d.name ?? d.title ?? "";
      render();
      const input = app.querySelector(".franchise-rename-form input[name=name]");
      if (input) input.focus();
      return;
    }
    notify(e.message);
  }
}
function renumberCastSlots(form) {
  const container = form.querySelector(".cast-slots");
  if (!container) return;
  const rows = [...container.querySelectorAll(".cast-slot")];
  rows.forEach((row, idx) => {
    const n = idx + 1;
    row.dataset.slot = String(n);
    const aSel = row.querySelector('select[name^="actor_"]');
    if (aSel) {
      aSel.name = "actor_" + n;
      const lbl = aSel.closest("label");
      if (lbl?.firstChild?.nodeType === 3) lbl.firstChild.nodeValue = "Actor " + n;
    }
    const rSel = row.querySelector('select[name^="role_"]');
    if (rSel) rSel.name = "role_" + n;
    const cInp = row.querySelector('input[name^="character_"]');
    if (cInp) cInp.name = "character_" + n;
    const cidSel = row.querySelector('select[name^="characterId_"]');
    if (cidSel) cidSel.name = "characterId_" + n;
    const rem = row.querySelector(".cast-remove");
    if (rem) rem.disabled = rows.length <= 1;
  });
  const countEl = form.querySelector(".cast-count");
  if (countEl) countEl.textContent = "Cast slots: " + rows.length + " / " + MAX_CAST;
  const addBtn = form.querySelector('button[data-action="addCastSlot"]');
  if (addBtn) addBtn.disabled = rows.length >= MAX_CAST;
}
app.addEventListener(
  "toggle",
  (e) => {
    const d = e.target;
    if (!(d instanceof HTMLDetailsElement) || !d.classList.contains("nav-group"))
      return;
    if (!d.isConnected) return;
    const title = d.querySelector("summary")?.textContent;
    if (d.open) {
      openNavGroup = title;
      // Accordion: opening one group collapses every other group.
      for (const other of app.querySelectorAll("details.nav-group")) {
        if (other !== d && other.open) other.open = false;
      }
    } else if (openNavGroup === title) {
      openNavGroup = null;
    }
  },
  true,
);
function updateDeptRowPreview(row) {
  if (!row) return;
  const deptId = row.dataset.deptRow;
  const hcInp = row.querySelector("[data-dept-headcount]");
  const modelSel = row.querySelector("[data-dept-model]");
  const arrSel = row.querySelector("[data-dept-arrangement]");
  const box = row.querySelector("[data-dept-preview]");
  if (!hcInp || !modelSel || !arrSel || !box) return;
  const rawHc = Math.max(0, Math.min(MAX_DEPT_HEADCOUNT, Math.round(Number(hcInp.value) || 0)));
  const preview = previewDepartmentStaffing(s, {
    departmentId: deptId,
    headcount: rawHc,
    staffingModel: modelSel.value,
    workArrangement: arrSel.value,
  });
  if (!preview.changed) {
    box.hidden = true;
    box.innerHTML = "";
    return;
  }
  const deltaSign = preview.weeklyDelta >= 0 ? "+" : "";
  const vpNote = preview.vpAdded
    ? '<div class="dept-preview-note"><strong>+1 Automatic VP</strong> appointed (crossing &gt;4 in-house staff)</div>'
    : preview.vpRemoved
      ? '<div class="dept-preview-warn"><strong>Automatic VP removed</strong> (≤4 in-house staff · VP severance ' + money(preview.vpSeverance) + ")</div>"
      : "";
  const sevNote = preview.severanceCost > 0
    ? '<div class="dept-preview-warn">Severance: <strong>' + money(preview.severanceCost) + "</strong> · Morale: -" + preview.moraleDrop + "</div>"
    : "";
  box.hidden = false;
  box.innerHTML =
    "<div>Payroll: " + money(preview.prevWeeklyCost) + "/wk → <strong>" + money(preview.nextWeeklyCost) + "/wk</strong> (" + deltaSign + money(preview.weeklyDelta) + "/wk · " + money(preview.nextAnnualizedCost) + "/yr)</div>" +
    vpNote +
    sevNote +
    '<div class="dept-preview-actions">' +
    '<button type="button" class="gold" data-dept-confirm="' + deptId + '">Confirm</button> ' +
    '<button type="button" data-dept-reset="' + deptId + '">Reset</button>' +
    "</div>";
}
const applyPersonalWealthFilters = () => {
  const root = app.querySelector("[data-personal-wealth-filters]");
  if (!root) return;
  const cat = p4aState.personalWealthCat || "all";
  const price = p4aState.personalWealthPrice || "all";
  const affordableOnly = !!p4aState.personalWealthAffordable;
  const q = String(p4aState.personalWealthQuery || "").trim().toLowerCase();
  const search = root.querySelector("[data-pw-search]");
  if (search && search.value !== (p4aState.personalWealthQuery || "")) search.value = p4aState.personalWealthQuery || "";
  for (const btn of root.querySelectorAll("[data-pw-cat]")) btn.classList.toggle("selected", (btn.dataset.pwCat || "all") === cat);
  for (const btn of root.querySelectorAll("[data-pw-price]")) btn.classList.toggle("selected", (btn.dataset.pwPrice || "all") === price);
  const affordBtn = root.querySelector("[data-pw-affordable-toggle]");
  if (affordBtn) affordBtn.classList.toggle("selected", affordableOnly);
  let shown = 0;
  let total = 0;
  for (const card of app.querySelectorAll("[data-personal-item]")) {
    total += 1;
    const matchCat = cat === "all" || card.dataset.pwCategory === cat;
    const matchPrice = price === "all" || card.dataset.pwBand === price;
    const matchAfford = !affordableOnly || card.dataset.pwAffordable === "1" || card.dataset.pwOwned === "1";
    const matchQuery = !q || (card.dataset.pwSearch || "").includes(q);
    const visible = matchCat && matchPrice && matchAfford && matchQuery;
    card.hidden = !visible;
    if (visible) shown += 1;
  }
  for (const block of app.querySelectorAll("[data-pw-category-block]")) {
    block.hidden = !block.querySelector("[data-personal-item]:not([hidden])");
  }
  const count = root.querySelector("[data-pw-count]");
  if (count) count.textContent = shown + " of " + total + " purchases";
  const empty = app.querySelector("[data-pw-empty]");
  if (empty) empty.hidden = shown > 0;
};
app.onclick = (e) => {
  if (
    p4dState.deptDemandOpen &&
    e.target instanceof Element &&
    !e.target.closest(".dept-demand-pop") &&
    !e.target.closest("button[data-dept-why]")
  ) {
    p4dState.deptDemandOpen = null;
    app.querySelector(".dept-demand-pop")?.remove();
    const openWhy = app.querySelector('button[data-dept-why][aria-expanded="true"]');
    if (openWhy) openWhy.setAttribute("aria-expanded", "false");
  }
  const fillBtn = e.target instanceof Element ? e.target.closest("[data-pc-fill]") : null;
  if (fillBtn) {
    const root = fillBtn.closest(".pc-loan-actions, form");
    const input = root?.querySelector('input[name="amount"]');
    if (input) {
      input.value = fillBtn.getAttribute("data-pc-fill") || input.value;
      refreshPersonalCreditPreview(app);
    }
    return;
  }
  const pwBtn = e.target instanceof Element ? e.target.closest("[data-pw-cat],[data-pw-price],[data-pw-affordable-toggle]") : null;
  if (pwBtn) {
    if (pwBtn.hasAttribute("data-pw-cat")) p4aState.personalWealthCat = pwBtn.dataset.pwCat || "all";
    if (pwBtn.hasAttribute("data-pw-price")) p4aState.personalWealthPrice = pwBtn.dataset.pwPrice || "all";
    if (pwBtn.hasAttribute("data-pw-affordable-toggle")) p4aState.personalWealthAffordable = !p4aState.personalWealthAffordable;
    applyPersonalWealthFilters();
    return;
  }
  const festBtn = e.target instanceof Element ? e.target.closest("[data-fest-page]") : null;
  if (festBtn) {
    festMarketState.page += festBtn.dataset.festPage === "next" ? 1 : -1;
    applyFestivalMarketFilters();
    return;
  }
  const streamBtn = e.target instanceof Element ? e.target.closest("[data-stream-page],[data-stream-pack]") : null;
  if (streamBtn) {
    if (streamBtn.dataset.streamPack) {
      setStreamingMarket({ packageType: streamBtn.dataset.streamPack, page: 1 });
      render();
      return;
    }
    const [kind, dir] = String(streamBtn.dataset.streamPage || "").split(":");
    const delta = dir === "next" ? 1 : -1;
    if (kind === "market") {
      const cur = getStreamingMarket();
      setStreamingMarket({ page: Math.max(1, (cur.page || 1) + delta) });
    } else if (kind === "catalog") {
      const cur = getCatalogView();
      setCatalogView({ page: Math.max(1, (cur.page || 1) + delta) });
    } else if (kind === "agreements") {
      const label = streamBtn.parentElement?.querySelector(".stream-pageinfo")?.textContent || "";
      const match = label.match(/Page (\d+)/);
      const page = match ? Number(match[1]) : 1;
      setAgreementsPage(Math.max(1, page + delta));
    } else if (kind === "windows") {
      setWindowsPage(getWindowsView().page + delta);
      render();
      app.querySelector(".streaming-windows-tools")?.scrollIntoView({ block: "start" });
      const next = app.querySelector('[data-stream-page="windows:' + dir + '"]:not(:disabled)') ||
        app.querySelector('[data-stream-page^="windows:"]:not(:disabled)');
      next?.focus({ preventScroll: true });
      return;
    }
    render();
    return;
  }
  const ipmBtn = e.target instanceof Element ? e.target.closest("[data-ipm-tab],[data-ipm-cat],[data-ipm-page]") : null;
  if (ipmBtn) {
    if (ipmBtn.dataset.ipmTab) {
      ipmState.tab = ipmBtn.dataset.ipmTab;
      ipmState.page = 1;
      if (ipmState.tab !== "browse") ipmState.status = "all";
    } else if (ipmBtn.hasAttribute("data-ipm-cat")) {
      ipmState.cat = ipmBtn.dataset.ipmCat || "";
      ipmState.page = 1;
      if (ipmState.tab === "featured") ipmState.tab = "browse";
    } else if (ipmBtn.dataset.ipmPage) {
      ipmState.page += ipmBtn.dataset.ipmPage === "next" ? 1 : -1;
    }
    applyIpMarketFilters();
    return;
  }
  const whyBtn = e.target.closest("button[data-dept-why]");
  if (whyBtn) {
    const id = whyBtn.dataset.deptWhy;
    p4dState.deptDemandOpen = p4dState.deptDemandOpen === id ? null : id;
    render();
    return;
  }
  const stepBtn = e.target.closest("button[data-dept-step]");
  if (stepBtn) {
    const row = stepBtn.closest("tr[data-dept-row]");
    const inp = row?.querySelector("[data-dept-headcount]");
    if (inp) {
      const next = Math.max(0, Math.min(MAX_DEPT_HEADCOUNT, (Math.round(Number(inp.value) || 0)) + Number(stepBtn.dataset.deptStep || 0)));
      inp.value = String(next);
      updateDeptRowPreview(row);
    }
    return;
  }
  const confirmBtn = e.target.closest("button[data-dept-confirm]");
  if (confirmBtn) {
    const row = confirmBtn.closest("tr[data-dept-row]");
    const deptId = confirmBtn.dataset.deptConfirm;
    const hcInp = row?.querySelector("[data-dept-headcount]");
    const modelSel = row?.querySelector("[data-dept-model]");
    const arrSel = row?.querySelector("[data-dept-arrangement]");
    if (deptId && hcInp && modelSel && arrSel) {
      dispatch("setDepartmentStaffing", {
        departmentId: deptId,
        headcount: Math.max(0, Math.min(MAX_DEPT_HEADCOUNT, Math.round(Number(hcInp.value) || 0))),
        staffingModel: modelSel.value,
        workArrangement: arrSel.value,
      });
    }
    return;
  }
  const resetBtn = e.target.closest("button[data-dept-reset]");
  if (resetBtn) {
    const row = resetBtn.closest("tr[data-dept-row]");
    if (row) {
      const hcInp = row.querySelector("[data-dept-headcount]");
      const modelSel = row.querySelector("[data-dept-model]");
      const arrSel = row.querySelector("[data-dept-arrangement]");
      if (hcInp) hcInp.value = row.dataset.curHeadcount || "0";
      if (modelSel) modelSel.value = row.dataset.curModel || "in_house";
      if (arrSel) arrSel.value = row.dataset.curArrangement || "in_office";
      updateDeptRowPreview(row);
    }
    return;
  }
  const b = e.target.closest("button[data-action]") || e.target.closest("tr[data-action]");
  // Two-step Sell confirmation: clicking elsewhere cancels the pending prompt.
  if (
    p4aState.realEstatePendingSell != null &&
    !(
      b &&
      ["promptSellRealEstate", "confirmSellRealEstate", "cancelSellRealEstate", "upgradeRealEstate"].includes(
        b.dataset.action,
      )
    )
  ) {
    p4aState.realEstatePendingSell = null;
    if (!b) {
      render();
      return;
    }
  }
  if (!b) return;
  if (b.dataset.action === "addCastSlot") {
    const form = b.closest("form");
    const container = form?.querySelector(".cast-slots");
    if (!container) return;
    const rows = container.querySelectorAll(".cast-slot");
    if (rows.length >= MAX_CAST) return;
    const template = rows[rows.length - 1];
    const clone = template.cloneNode(true);
    const aSel = clone.querySelector('select[name^="actor_"]');
    if (aSel) aSel.value = "";
    const rSel = clone.querySelector('select[name^="role_"]');
    if (rSel) rSel.value = "Supporting";
    const cInp = clone.querySelector('input[name^="character_"]');
    if (cInp) cInp.value = "";
    const cidSel = clone.querySelector('select[name^="characterId_"]');
    if (cidSel) cidSel.value = "";
    container.appendChild(clone);
    renumberCastSlots(form);
    preview(form);
    return;
  }
  if (b.dataset.action === "removeCastSlot") {
    const form = b.closest("form");
    const container = form?.querySelector(".cast-slots");
    const row = b.closest(".cast-slot");
    if (!container || !row || container.querySelectorAll(".cast-slot").length <= 1) return;
    row.remove();
    renumberCastSlots(form);
    preview(form);
    return;
  }
  dispatch(b.dataset.action, { ...b.dataset, weeks: b.dataset.id });
};
// Screenplay form: show the freelance offer only for hired writers; the President is paid via executive compensation.
const festMarketState = {
  q: "",
  festival: "",
  genre: "",
  price: "",
  budget: "",
  review: "",
  potential: "",
  honors: "",
  rights: "",
  deadline: "",
  affordable: false,
  page: 1,
};
const FEST_PAGE_SIZE = 12;
const applyFestivalMarketFilters = () => {
  const root = app.querySelector("[data-fest-market]");
  if (!root) return;
  const st = festMarketState;
  const search = root.querySelector("[data-fest-search]");
  if (search && search.value !== st.q) search.value = st.q;
  for (const sel of root.querySelectorAll("[data-fest-filter]")) {
    const key = sel.dataset.festFilter;
    if (st[key] != null) sel.value = st[key];
  }
  const afford = root.querySelector("[data-fest-affordable]");
  if (afford) afford.checked = !!st.affordable;
  const items = [...root.querySelectorAll("[data-fest-item]")];
  const q = st.q.trim().toLowerCase();
  const matches = items.filter((el) => {
    const d = el.dataset;
    if (q && !(d.search || "").includes(q)) return false;
    if (st.festival && d.festival !== st.festival) return false;
    if (st.genre && d.genre !== st.genre) return false;
    if (st.price && d.price !== st.price) return false;
    if (st.budget && d.budget !== st.budget) return false;
    if (st.review && d.review !== st.review) return false;
    if (st.potential && d.potential !== st.potential) return false;
    if (st.honors && d.honors !== st.honors) return false;
    if (st.rights && !(d.rights || "").includes("|" + st.rights + "|")) return false;
    if (st.deadline === "soon" && Number(d.deadline) > s.week + 1) return false;
    if (st.affordable && d.affordable !== "1") return false;
    return true;
  });
  const pages = Math.max(1, Math.ceil(matches.length / FEST_PAGE_SIZE));
  if (st.page > pages) st.page = pages;
  if (st.page < 1) st.page = 1;
  const from = (st.page - 1) * FEST_PAGE_SIZE;
  const visible = new Set(matches.slice(from, from + FEST_PAGE_SIZE));
  for (const el of items) el.hidden = !visible.has(el);
  const empty = root.querySelector("[data-fest-empty]");
  if (empty) empty.hidden = matches.length > 0 || items.length === 0;
  const info = root.querySelector("[data-fest-pageinfo]");
  if (info)
    info.textContent = matches.length
      ? "Page " + st.page + " of " + pages + " · " + matches.length + " films"
      : "";
  const prev = root.querySelector('[data-fest-page="prev"]');
  const next = root.querySelector('[data-fest-page="next"]');
  if (prev) prev.disabled = st.page <= 1;
  if (next) next.disabled = st.page >= pages;
  const pager = root.querySelector(".fest-pager");
  if (pager) pager.hidden = matches.length <= FEST_PAGE_SIZE;
};
const ipmState = { tab: "featured", cat: "", genre: "", q: "", price: "", sort: "prestige", status: "all", page: 1 };
const IPM_PAGE_SIZE = 24;
const applyIpMarketFilters = () => {
  const root = app.querySelector("[data-ipm]");
  if (!root) return;
  const st = ipmState;
  const search = root.querySelector("[data-ip-market-search]");
  if (search && search.value !== st.q) search.value = st.q;
  const genreSel = root.querySelector("[data-ipm-genre]");
  if (genreSel) genreSel.value = st.genre;
  const priceSel = root.querySelector("[data-ip-market-price]");
  if (priceSel) priceSel.value = st.price;
  const sortSel = root.querySelector("[data-ipm-sort]");
  if (sortSel) sortSel.value = st.sort;
  const statusSel = root.querySelector("[data-ipm-status]");
  if (statusSel) statusSel.value = st.status;
  for (const t of root.querySelectorAll("[data-ipm-tab]")) t.classList.toggle("selected", t.dataset.ipmTab === st.tab);
  for (const c of root.querySelectorAll("[data-ipm-cat]")) c.classList.toggle("selected", (c.dataset.ipmCat || "") === st.cat);
  const featured = root.querySelector('[data-ipm-section="featured"]');
  const catalog = root.querySelector('[data-ipm-section="catalog"]');
  const showFeatured = st.tab === "featured";
  if (featured) featured.hidden = !showFeatured;
  if (catalog) catalog.hidden = showFeatured;
  const cats = root.querySelector("[data-ipm-cats]");
  if (cats) cats.hidden = st.tab === "portfolio";
  const grid = root.querySelector("[data-ipm-grid]");
  if (!grid) return;
  // Filter/sort the catalog model and mount only the current page of cards.
  const marketCatalog = getIpMarketCatalog();
  const items = marketCatalog ? marketCatalog.entries : [...grid.querySelectorAll("[data-ip-market-item]")].map((el) => ({ el, dataset: el.dataset }));
  const q = st.q.trim().toLowerCase();
  const matches = items.filter((item) => {
    const d = item.dataset;
    if (q && !(d.search || "").includes(q)) return false;
    if (st.cat === "pd") { if (d.pd !== "1") return false; }
    else if (st.cat && d.category !== st.cat) return false;
    if (st.genre && !(d.genres || "").includes("|" + st.genre.toLowerCase() + "|")) return false;
    if (st.price && d.price !== st.price) return false;
    if (st.tab === "portfolio") return d.held === "1";
    if (st.tab === "affordable") return d.affordable === "1";
    if (st.status === "affordable" && d.affordable !== "1") return false;
    if (st.status === "owned") return d.held === "1";
    if (d.held === "1") return false;
    return true;
  });
  const num = (el, k) => Number(el.dataset[k]) || 0;
  const sorters = {
    prestige: (a, b) => num(b, "pop") - num(a, "pop") || num(b, "priceval") - num(a, "priceval"),
    priceAsc: (a, b) => num(a, "priceval") - num(b, "priceval"),
    priceDesc: (a, b) => num(b, "priceval") - num(a, "priceval"),
    newest: (a, b) => num(b, "year") - num(a, "year"),
    oldest: (a, b) => num(a, "year") - num(b, "year"),
    az: (a, b) => (a.dataset.title || "").localeCompare(b.dataset.title || ""),
  };
  matches.sort(sorters[st.sort] || sorters.prestige);
  const pages = Math.max(1, Math.ceil(matches.length / IPM_PAGE_SIZE));
  if (st.page > pages) st.page = pages;
  if (st.page < 1) st.page = 1;
  const from = (st.page - 1) * IPM_PAGE_SIZE;
  const pageItems = matches.slice(from, from + IPM_PAGE_SIZE);
  if (marketCatalog) {
    grid.innerHTML = pageItems.map((entry) => marketCatalog.renderCard(entry)).join("");
  } else {
    const visible = new Set(pageItems);
    for (const item of items) item.el.hidden = !visible.has(item);
    for (const item of matches) grid.appendChild(item.el);
  }
  const empty = root.querySelector("[data-ip-market-empty]");
  if (empty) empty.hidden = matches.length > 0;
  const info = root.querySelector("[data-ipm-pageinfo]");
  if (info) info.textContent = "Page " + st.page + " of " + pages + " · " + matches.length + " rights";
  const prev = root.querySelector('[data-ipm-page="prev"]');
  const next = root.querySelector('[data-ipm-page="next"]');
  if (prev) prev.disabled = st.page <= 1;
  if (next) next.disabled = st.page >= pages;
  const showing = root.querySelector("[data-ipm-showing]");
  if (showing) showing.textContent = String(showFeatured ? root.querySelectorAll(".ipm-featured [data-ip-market-item]").length : matches.length);
  const pager = root.querySelector(".ipm-pager");
  if (pager) pager.hidden = matches.length <= IPM_PAGE_SIZE;
};
// Television → Franchise Links: build a row's full franchise list the first
// time its select is opened. The submitted field name and option values are
// unchanged; only the current choice is rendered before that.
function fillTvLinkSelect(sel) {
  if (!(sel instanceof HTMLSelectElement) || !sel.hasAttribute("data-tv-link-lazy") || !s) return;
  const prev = sel.value;
  sel.innerHTML = tvLinkFranchiseOptionsHtml(s, prev, esc, false);
  sel.value = prev;
  sel.removeAttribute("data-tv-link-lazy");
}
for (const type of ["pointerdown", "mousedown", "focusin", "keydown"]) {
  app.addEventListener(
    type,
    (e) => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      const sel = t.closest("select[data-tv-link-lazy]");
      if (sel) fillTvLinkSelect(sel);
    },
    true,
  );
}

// Sandbox Controls: build a collapsed editor's body when it is opened, and a
// lazy select's full option list when it is opened.
function sandboxDetailsFromSummaryEvent(e) {
  const t = e.target;
  if (!(t instanceof Element)) return null;
  const summary = t.closest("summary");
  const d = summary?.parentElement;
  return d instanceof HTMLDetailsElement && d.hasAttribute("data-sb-lazy") ? d : null;
}
function fillSandboxDetailsAndNested(d) {
  if (!d || d.open) return; // already open: this click closes it
  if (fillSandboxLazyDetails(d)) decorateInputs(d);
}
app.addEventListener(
  "click",
  (e) => {
    fillSandboxDetailsAndNested(sandboxDetailsFromSummaryEvent(e));
  },
  true,
);
app.addEventListener(
  "keydown",
  (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const t = e.target;
    if (t instanceof HTMLElement && t.tagName === "SUMMARY") fillSandboxDetailsAndNested(sandboxDetailsFromSummaryEvent(e));
  },
  true,
);
app.addEventListener(
  "toggle",
  (e) => {
    const d = e.target;
    if (d instanceof HTMLDetailsElement && d.open && d.hasAttribute("data-sb-lazy") && fillSandboxLazyDetails(d)) {
      decorateInputs(d);
    }
  },
  true,
);
for (const type of ["pointerdown", "mousedown", "focusin", "keydown"]) {
  app.addEventListener(
    type,
    (e) => {
      const t = e.target;
      if (!(t instanceof Element) || !s) return;
      const sel = t.closest("select[data-sb-lazy-select]");
      if (sel) fillSandboxLazySelect(sel, s, esc);
    },
    true,
  );
}

app.addEventListener("input", (e) => {
  if (!(e.target instanceof HTMLElement)) return;
  if (e.target.name === "tvLinksQuery") {
    p4bState.tvLinksQuery = e.target.value;
    p4bState.tvLinksPage = 1;
    p4bState.tvSubTab = "links";
    render();
    return;
  }
  if (e.target.dataset.find) {
    // Lazily rendered selects get their full option list before filtering.
    const lazyBox = e.target.closest("label")?.nextElementSibling?.querySelector("select[data-sb-lazy-select]");
    if (lazyBox) fillSandboxLazySelect(lazyBox, s, esc);
  }
  if (e.target.name === "licensedScreens" && e.target.closest("form[data-action='licenseNovuxToRival']")) {
    const formEl = e.target.closest("form");
    p4aState.novuxDealScreens = e.target.value;
    p4aState.novuxDealPartnerType = formEl.elements.partnerType?.value || "studio";
    p4aState.novuxDealExhibitor = formEl.elements.exhibitorId?.value || "";
    p4aState.novuxDealExhibitorTech = formEl.elements.techId?.value || "";
    p4aState.novuxDealYears = formEl.elements.termYears?.value || "3";
    const quoteEl = formEl.querySelector(".novux-quote");
    if (quoteEl) {
      quoteEl.outerHTML = exhibitorLicenseQuoteHtml(s, { esc, money }, {
        techId: p4aState.novuxDealExhibitorTech,
        exhibitorId: p4aState.novuxDealExhibitor,
        termYears: p4aState.novuxDealYears,
        licensedScreens: e.target.value,
      });
    }
    return;
  }
  if (e.target.hasAttribute("data-re-qty-type")) {
    const type = e.target.getAttribute("data-re-qty-type");
    const qty = Math.max(1, Math.min(25, Math.trunc(Number(e.target.value) || 1)));
    p4aState.realEstateQty = { ...(p4aState.realEstateQty || {}), [type]: qty };
    render();
    return;
  }
  if (e.target.name === "realEstatePortfolioQuery" && e.target.closest(".re-portfolio-toolbar")) {
    p4aState.realEstatePortfolioQuery = e.target.value;
    render();
    const again = app.querySelector('[name="realEstatePortfolioQuery"]');
    if (again) {
      again.focus();
      again.setSelectionRange(again.value.length, again.value.length);
    }
    return;
  }
  if (e.target.name === "streamQuery" && e.target.closest(".streaming-market-tools")) {
    setStreamingMarket({ query: e.target.value });
    render();
    const again = app.querySelector('[name="streamQuery"]');
    if (again) {
      again.focus();
      again.setSelectionRange(again.value.length, again.value.length);
    }
    return;
  }
  if (e.target.name === "catalogQuery" && e.target.closest(".streaming-catalog-tools")) {
    setCatalogView({ query: e.target.value });
    render();
    const again = app.querySelector('[name="catalogQuery"]');
    if (again) {
      again.focus();
      again.setSelectionRange(again.value.length, again.value.length);
    }
    return;
  }
  if (e.target.name === "windowsQuery" && e.target.closest(".streaming-windows-tools")) {
    setWindowsQuery(e.target.value);
    render();
    const again = app.querySelector('[name="windowsQuery"]');
    if (again) {
      again.focus();
      again.setSelectionRange(again.value.length, again.value.length);
    }
  }
});
function syncRenegotiateForm(form) {
  const roleId = form?.elements?.role?.value;
  const seat = roleId ? managedExecutiveSeat(s, roleId) : null;
  if (!seat) return;
  if (form.elements.baseSalary) form.elements.baseSalary.value = String(seat.baseSalary ?? 0);
  if (form.elements.performanceBonusPct) form.elements.performanceBonusPct.value = String(seat.performanceBonusPct ?? 0);
  if (form.elements.profitParticipationPct) form.elements.profitParticipationPct.value = String(seat.profitParticipationPct ?? 0);
  if (form.elements.equityGrantPct) form.elements.equityGrantPct.value = "0";
  const equityNow = Number(seat.equityPct || 0).toFixed(2);
  const hint = form.querySelector("[data-reneg-equity-hint]");
  if (hint) hint.textContent = "Current equity: " + equityNow + "%. Additional grant is added on top of that stake.";
  const grantLabel = form.elements.equityGrantPct?.closest("label");
  if (grantLabel?.firstChild?.nodeType === Node.TEXT_NODE) {
    grantLabel.firstChild.nodeValue = "Additional Equity Grant (%) · currently " + equityNow + "%";
  }
}
app.addEventListener("change", async (e) => {
  if (e.target instanceof HTMLSelectElement && e.target.name === "windowsStatus" && e.target.closest(".streaming-windows-tools")) {
    setWindowsStatus(e.target.value);
    render();
    app.querySelector('[name="windowsStatus"]')?.focus({ preventScroll: true });
    return;
  }
  if (e.target instanceof HTMLSelectElement && e.target.name === "targetId" && e.target.closest(".subsidiary-merge-form")) {
    const form = e.target.closest("form");
    const fd = Object.fromEntries(new FormData(form));
    p4dState.subsidiaryMergeDraft = { targetId: e.target.value, name: fd.name ?? "", keepPresident: fd.keepPresident ?? "" };
    render();
    return;
  }
  if (e.target instanceof HTMLElement && e.target.closest("[data-tv-renewal-live]")) {
    captureTvDrafts();
    render();
    return;
  }
  if (e.target instanceof HTMLSelectElement && e.target.name === "ipContractsIpFilter") {
    p4bState.ipContractsIpFilter = e.target.value || "all";
    p4bState.ipContractsPage = { active: 1, adaptations: 1, activity: 1 };
    p4bState.ipSubTab = "contracts";
    render();
    return;
  }
  if (e.target instanceof HTMLElement && e.target.closest(".ipo-planner-form, .ipo-split-panel")) {
    const form = e.target.closest("form.ipo-planner-form");
    if (form) {
      p4dState.ipoTicker = form.elements.ticker?.value || "";
      p4dState.ipoFloatPct = Number(form.elements.floatPct?.value) || 20;
      p4dState.ipoTargetLow = form.elements.targetPriceLow?.value || "";
      p4dState.ipoTargetHigh = form.elements.targetPriceHigh?.value || "";
      p4dState.ipoConfirm = false;
      render();
      return;
    }
    if (e.target.getAttribute("data-ipo-live") === "splitKind") {
      p4dState.splitKind = e.target.value === "reverse" ? "reverse" : "forward";
      p4dState.splitConfirm = false;
      render();
      return;
    }
    if (e.target.getAttribute("data-ipo-live") === "splitFactor") {
      p4dState.splitFactor = Number(e.target.value) || 2;
      p4dState.splitConfirm = false;
      render();
      return;
    }
  }
  if (
    e.target instanceof HTMLElement &&
    (e.target.name === "placementPartner" || e.target.name === "placementPct") &&
    e.target.closest(".placement-card")
  ) {
    const card = e.target.closest(".placement-card");
    p4dState.placementPct = card.querySelector('[name="placementPct"]')?.value || 5;
    p4dState.placementPartner = card.querySelector('[name="placementPartner"]')?.value || "";
    p4dState.placementConfirm = false;
    render();
    return;
  }
  if (
    e.target instanceof HTMLSelectElement &&
    e.target.name === "role" &&
    e.target.form?.dataset.action === "renegotiateExecutive"
  ) {
    filters.renegRole = e.target.value;
    syncRenegotiateForm(e.target.form);
    return;
  }
  if (
    e.target instanceof HTMLInputElement &&
    e.target.name === "year" &&
    e.target.form?.dataset.action === "new"
  ) {
    const birthYear = e.target.form.elements.birthYear;
    const startYear = Number(e.target.value);
    if (birthYear && Number.isInteger(startYear) && birthYear.dataset.auto !== "0") {
      birthYear.value = String(defaultBirthYear(startYear));
      birthYear.max = String(startYear - 1);
    }
  }
  if (e.target instanceof HTMLInputElement && e.target.name === "birthYear") {
    e.target.dataset.auto = "0";
  }
  if (e.target instanceof HTMLElement && e.target.closest(".streaming-market-tools")) {
    const map = {
      streamQuery: "query",
      streamMedia: "media",
      streamStudio: "studio",
      streamGenre: "genre",
      streamPackage: "packageType",
      streamSort: "sort",
    };
    if (e.target.name === "streamAffordable") {
      setStreamingMarket({ affordable: e.target.checked });
      render();
      return;
    }
    if (map[e.target.name]) {
      setStreamingMarket({ [map[e.target.name]]: e.target.value });
      render();
    }
    return;
  }
  if (e.target instanceof HTMLElement && e.target.closest("form[data-action='licenseNovuxToRival']")) {
    const formEl = e.target.closest("form");
    if (formEl && ["techId", "companyIndex", "filmId", "termYears", "customTitle", "partnerType", "exhibitorId"].includes(e.target.name)) {
      const prevPartner = p4aState.novuxDealPartnerType;
      const prevChain = p4aState.novuxDealExhibitor;
      const prevTech = p4aState.novuxDealExhibitorTech;
      p4aState.novuxDealPartnerType = formEl.elements.partnerType?.value || "studio";
      p4aState.novuxDealTech = formEl.elements.techId?.value || "";
      p4aState.novuxDealCompany = formEl.elements.companyIndex?.value || "0";
      p4aState.novuxDealFilm = formEl.elements.filmId?.value || "";
      p4aState.novuxDealYears = formEl.elements.termYears?.value || "3";
      p4aState.novuxDealCustomTitle = formEl.elements.customTitle?.value || "";
      p4aState.novuxDealExhibitor = formEl.elements.exhibitorId?.value || "";
      if (p4aState.novuxDealPartnerType === "exhibitor") {
        p4aState.novuxDealExhibitorTech = formEl.elements.techId?.value || "";
      }
      if (
        e.target.name === "partnerType" ||
        e.target.name === "exhibitorId" ||
        (e.target.name === "techId" && p4aState.novuxDealPartnerType === "exhibitor") ||
        prevPartner !== p4aState.novuxDealPartnerType ||
        prevChain !== p4aState.novuxDealExhibitor ||
        prevTech !== p4aState.novuxDealExhibitorTech
      ) {
        p4aState.novuxDealScreens = "";
      } else if (formEl.elements.licensedScreens) {
        p4aState.novuxDealScreens = formEl.elements.licensedScreens.value || "";
      }
      p4aState.novuxTab = "licensing";
      render();
      const details = app.querySelector("details.novux-custom-deal");
      if (details) details.open = true;
      return;
    }
  }
  if (e.target instanceof HTMLElement && e.target.closest(".streaming-catalog-tools")) {
    const map = {
      catalogQuery: "query",
      catalogBadge: "badge",
      catalogMedia: "media",
    };
    if (map[e.target.name]) {
      setCatalogView({ [map[e.target.name]]: e.target.value });
      render();
    }
    return;
  }
  if (e.target instanceof HTMLElement && e.target.id === "pl-degree") {
    rememberEducationDraft("degree", e.target.value);
    refreshEducationQuote();
  }
  if (e.target instanceof HTMLInputElement && e.target.hasAttribute("data-import-file")) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const targetSel = app.querySelector("[data-import-slot]");
      const selVal = targetSel?.value || "auto";
      const requestedSlot = selVal === "auto" ? null : Number(selVal);
      const parsed = parseSaveFile(text, requestedSlot);
      const targetSlot = parsed.slotIndex;
      if (read(targetSlot) && !confirm(`Overwrite existing save in slot with ${parsed.studio} (Year ${parsed.year}, Week ${parsed.week})?`)) {
        e.target.value = "";
        return;
      }
      const { state: imported, version } = await writeRawSlot(targetSlot, parsed.raw);
      remember(targetSlot, imported);
      s = imported;
      lastAutosave = targetSlot === auto() ? version : undefined;
      cloudAutoSync.reset({ keepLastSuccess: true });
      notify(`Imported ${imported.studio} (.se-save)`);
      navigate(0);
    } catch (err) {
      notify(err?.message || "Could not import .se-save file.");
    } finally {
      e.target.value = "";
    }
    return;
  }
  if (e.target instanceof HTMLElement && (e.target.hasAttribute("data-fest-filter") || e.target.hasAttribute("data-fest-affordable"))) {
    if (e.target.hasAttribute("data-fest-affordable")) festMarketState.affordable = e.target.checked;
    else festMarketState[e.target.dataset.festFilter] = e.target.value;
    festMarketState.page = 1;
    applyFestivalMarketFilters();
    return;
  }
  if (e.target instanceof HTMLElement && (e.target.hasAttribute("data-ip-market-category") || e.target.hasAttribute("data-ipm-genre") || e.target.hasAttribute("data-ip-market-price") || e.target.hasAttribute("data-ipm-sort") || e.target.hasAttribute("data-ipm-status"))) {
    if (e.target.hasAttribute("data-ipm-genre")) ipmState.genre = e.target.value;
    if (e.target.hasAttribute("data-ip-market-price")) ipmState.price = e.target.value;
    if (e.target.hasAttribute("data-ip-market-category")) ipmState.cat = e.target.value;
    if (e.target.hasAttribute("data-ipm-sort")) ipmState.sort = e.target.value;
    if (e.target.hasAttribute("data-ipm-status")) ipmState.status = e.target.value;
    ipmState.page = 1;
    applyIpMarketFilters();
    return;
  }
  if (e.target instanceof HTMLElement && (e.target.hasAttribute("data-dept-model") || e.target.hasAttribute("data-dept-arrangement"))) {
    updateDeptRowPreview(e.target.closest("tr[data-dept-row]"));
    return;
  }
  const dealForm = e.target instanceof HTMLElement
    ? e.target.closest('form[data-action="distNegotiate"], form[data-action="distSandboxCreate"]')
    : null;
  if (dealForm) {
    const name = e.target.name || "";
    if (name === "kind" || name === "distributor" || name === "partner" || name.startsWith("chain_")) {
      syncDistributionDealForm(dealForm);
      return;
    }
    if (name.startsWith("format_")) {
      syncFormatClauseFields(dealForm);
      syncDistributionDealForm(dealForm, { seedDefaults: false });
      return;
    }
    syncDistributionDealForm(dealForm, { seedDefaults: false });
    return;
  }
  const tvDist = e.target;
  if (
    tvDist instanceof HTMLSelectElement &&
    tvDist.name === "distribution" &&
    (tvDist.closest('form[data-action="createTvSeries"]') || tvDist.closest('form[data-action="updateTvReleaseSettings"]'))
  ) {
    const partnerSel = tvDist.form?.querySelector('select[name="partner"]');
    if (partnerSel) {
      const opts = tvPartnerOptions(s, tvDist.value);
      partnerSel.innerHTML = opts
        .map((n) => '<option value="' + esc(n) + '">' + esc(n) + "</option>")
        .join("");
      const ownService = tvDist.value === "Own Streaming" && !!s.empire?.service;
      partnerSel.disabled = ownService;
      const label = partnerSel.closest("label");
      if (label?.firstChild && label.firstChild.nodeType === Node.TEXT_NODE) {
        label.firstChild.nodeValue = ownService ? "Streaming Service" : "Third-Party Partner";
      }
    }
    return;
  }
  const sel = e.target;
  if (!(sel instanceof HTMLSelectElement) || sel.name !== "writer") return;
  const frm = sel.closest("form");
  if (!frm) return;
  const isPres = sel.value === "PLAYER";
  const offer = frm.querySelector("[data-writer-offer]");
  const note = frm.querySelector("[data-president-pay]");
  if (offer) offer.hidden = isPres;
  if (note) note.hidden = !isPres;
});
app.onsubmit = (e) => {
  e.preventDefault();
  const payload = convertPersonalCreditDollarPayload(e.target.dataset.action, data(e.target));
  if (e.target.dataset.action === "counterTvRenewal") {
    const termsForm = app.querySelector("#tv-renewal-form");
    if (termsForm) Object.assign(payload, data(termsForm), { counterFee: payload.counterFee });
  }
  if (e.target.dataset.action === "doPersonalLifeActivity") {
    // Education forms read the shared institution / major / degree-type picker.
    const inst = app.querySelector("#pl-institution");
    const major = app.querySelector("#pl-major");
    const degree = app.querySelector("#pl-degree");
    if (inst) payload.institution = inst.value;
    if (major) payload.major = major.value;
    if (degree) payload.degree = degree.value;
  }
  if (e.target.dataset.action === "bulkProduction") {
    payload.filmIds = Array.from(
      e.target.querySelectorAll('input[name="bulkFilm"]:checked'),
    ).map((el) => +el.value);
  }
  dispatch(e.target.dataset.action, payload);
};
const lists = new WeakMap();
function refreshEducationQuote() {
  if (!s) return;
  const inst = app.querySelector("#pl-institution")?.value ?? educationDraft.institution ?? "";
  const degree = app.querySelector("#pl-degree")?.value ?? educationDraft.degree ?? "Bachelor's Degree";
  const tuition = quotedCollegeTuition(inst, degree);
  const label = personalMoney(tuition);
  const maxYears = degreeMaxYears(degree);
  const tuitionEl = app.querySelector("[data-college-annual-tuition]");
  if (tuitionEl) tuitionEl.textContent = label;
  const yearsEl = app.querySelector("[data-college-max-years]");
  if (yearsEl) yearsEl.textContent = String(maxYears);
  const enrollCard = app.querySelector('[data-personal-life-item="college-tuition"]');
  if (!enrollCard) return;
  const costLine = enrollCard.querySelector("p:last-of-type");
  if (costLine) costLine.textContent = label + " annual tuition · pay from personal cash or a student loan · billed each year while enrolled (max " + maxYears + " years)";
  const enrollBtn = enrollCard.querySelector("button");
  if (!enrollBtn) return;
  const blocked = graduateEnrollmentBlocked(s, initPersonalLifeJournal(s), degree);
  const cash = s.career?.personalWealth || 0;
  const financeInput = enrollCard.querySelector('input[name="finance"]');
  if (blocked) {
    enrollBtn.disabled = true;
    enrollBtn.textContent = blocked;
  } else if (cash + 1e-9 < tuition) {
    if (canFinanceTuition(s, tuition)) {
      enrollBtn.disabled = false;
      enrollBtn.textContent = "Enroll with student loan · " + label;
      if (financeInput) financeInput.value = "student-loan";
      else enrollCard.querySelector("form")?.insertAdjacentHTML("beforeend", '<input type="hidden" name="finance" value="student-loan">');
    } else {
      enrollBtn.disabled = true;
      enrollBtn.textContent = "Needs " + label + " personal cash";
    }
  } else {
    enrollBtn.disabled = false;
    enrollBtn.textContent = "Enroll · " + label + " this year";
    if (financeInput) financeInput.remove();
  }
}
app.oninput = (e) => {
  const dealForm = e.target instanceof HTMLElement
    ? e.target.closest('form[data-action="distNegotiate"], form[data-action="distSandboxCreate"]')
    : null;
  if (dealForm) {
    syncDistributionDealForm(dealForm, { seedDefaults: false });
    return;
  }
  if (e.target instanceof HTMLInputElement && e.target.name === "studioFilmQuery") {
    p3bState.studioFilmQuery = e.target.value;
    p3bState.studioFilmPage = 1;
    render();
    return;
  }
  if (e.target instanceof HTMLInputElement && e.target.name === "personalLedgerQuery") {
    p4aState.personalLedgerQuery = e.target.value;
    p4aState.personalLedgerPage = 1;
    p4aState.wealthSubTab = "ledger";
    render();
    return;
  }
  if (
    e.target instanceof HTMLElement &&
    ["realEstateOwnership", "realEstateCategory", "realEstateStatus", "realEstateSort"].includes(e.target.name) &&
    e.target.closest(".re-portfolio-toolbar")
  ) {
    p4aState[e.target.name] = e.target.value;
    render();
    return;
  }
  if (e.target instanceof HTMLElement && ["pl-institution", "pl-major", "pl-degree"].includes(e.target.id)) {
    rememberEducationDraft(e.target.id.slice(3), e.target.value);
    refreshEducationQuote();
  }
  if (e.target instanceof HTMLElement && e.target.closest("[data-personal-credit], [data-personal-credit-shell], .pc-offer, .pc-form")) {
    refreshPersonalCreditPreview(app);
  }
  if (e.target instanceof HTMLElement && e.target.hasAttribute("data-pw-search")) {
    p4aState.personalWealthQuery = e.target.value;
    applyPersonalWealthFilters();
    return;
  }
  if (e.target instanceof HTMLElement && e.target.hasAttribute("data-fest-search")) {
    festMarketState.q = e.target.value;
    festMarketState.page = 1;
    applyFestivalMarketFilters();
    return;
  }
  if (e.target instanceof HTMLElement && e.target.hasAttribute("data-ip-market-search")) {
    ipmState.q = e.target.value;
    ipmState.page = 1;
    if (ipmState.tab === "featured" && ipmState.q.trim()) ipmState.tab = "browse";
    applyIpMarketFilters();
    return;
  }
  if (e.target instanceof HTMLElement && e.target.hasAttribute("data-dept-headcount")) {
    updateDeptRowPreview(e.target.closest("tr[data-dept-row]"));
    return;
  }
  if (e.target.hasAttribute("data-project-search")) {
    const box = e.target.form;
    for (const row of box.querySelectorAll(".con-projects label"))
      row.hidden = !row.textContent
        .toLowerCase()
        .includes(e.target.value.toLowerCase().trim());
    box.querySelector("[data-no-projects]").hidden = !!box.querySelector(
      ".con-projects label:not([hidden])",
    );
    return;
  }
  if (e.target.hasAttribute("data-slate")) {
    for (const row of app.querySelectorAll("[data-entry]"))
      row.hidden = !row.dataset.entry.includes(
        e.target.value.trim().toLowerCase(),
      );
    return;
  }
  if (e.target.dataset.find) {
    const input = e.target,
      box = input.closest("label").nextElementSibling.querySelector("select");
    if (!lists.has(box)) lists.set(box, Array.from(box.options));
    const q = normalizeName(input.value),
      previous = box.value;
    const rows = lists
      .get(box)
      .filter(
        (option) =>
          !q || normalizeName(option.text.split(" · ")[0]).includes(q),
      );
    box.replaceChildren(...rows);
    input.setCustomValidity(rows.length ? "" : "No matching talent");
    if (!rows.length) return;
    box.value = rows.some((x) => x.value === previous)
      ? previous
      : rows[0].value;
    box.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }

  const { name, value } = e.target;
  if (name === "ipContractsIpFilter") {
    p4bState.ipContractsIpFilter = value || "all";
    p4bState.ipContractsPage = { active: 1, adaptations: 1, activity: 1 };
    p4bState.ipSubTab = "contracts";
    render();
    return;
  }
  if (name?.startsWith("characterId_")) {
    const slotNum = name.slice("characterId_".length);
    const cInp = e.target.form?.elements["character_" + slotNum];
    if (cInp && value) {
      const ch = s?.characters?.find((c) => c.id === +value);
      if (ch) cInp.value = ch.name;
    }
  }
  if (e.target.closest(".streaming-market-tools")) {
    const map = {
      streamQuery: "query",
      streamMedia: "media",
      streamStudio: "studio",
      streamGenre: "genre",
      streamPackage: "packageType",
      streamSort: "sort",
    };
    if (name === "streamAffordable") {
      setStreamingMarket({ affordable: e.target.checked });
      render();
      return;
    }
    if (map[name]) {
      setStreamingMarket({ [map[name]]: value });
      render();
    }
    return;
  }
  if (e.target.closest(".streaming-catalog-tools")) {
    const map = {
      catalogQuery: "query",
      catalogBadge: "badge",
      catalogMedia: "media",
    };
    if (map[name]) {
      setCatalogView({ [map[name]]: value });
      render();
    }
    return;
  }
  if (name?.startsWith("lib") && e.target.closest(".lib-tools")) {
    filters[name] = value;
    filters.offset = 0;
    if (name === "libView" && value === "Cancelled") {
      filters.libYear = "All years";
      app.querySelector("[name=libYear]").value = filters.libYear;
    }
    app.querySelector("#library-results").innerHTML = libraryScreen().results();
    return;
  }
  if (name?.startsWith("talent") && Object.hasOwn(directory, name)) {
    directory[name] = name === "talentPageSize" ? Number(value) || 50 : value;
    directory.offset = 0;
    const results = app.querySelector("#talentResults");
    if (results) results.innerHTML = talentResults();
    return;
  }
  if (
    name === "campaignQuery" ||
    name === "campaignScope" ||
    name === "campaignId"
  ) {
    if (name === "campaignQuery") filters.query = value;
    if (name === "campaignScope") filters.scope = value;
    if (name === "campaignId") filters.campaign = +value;
    const results = app.querySelector("#campaign-results");
    results.innerHTML = industry.campaignResults();
    decorateInputs(results);
    if (name === "campaignId")
      results.querySelector("select").focus({ preventScroll: true });
    return;
  }
  if (name === "execSort") {
    filters.order = value;
    filters.index = 0;
    render();
    return;
  }
  if (name?.startsWith("legacy_")) {
    filters = { ...filters, offset: "0", [name.slice(7)]: value };
    render();
    return;
  }
  if (name === "scenario") {
    applyPreset(e.target.form, value);
    decorateInputs(app);
    return;
  }
  if (name === "editTalent") {
    app.querySelector("#professional").innerHTML =
      value === "" ? "" : boxUI().talent(s.people[value]);
    return;
  }
  if (name === "show") {
    ballotOptions(e.target);
    return;
  }
  if (name === "filter") {
    for (const row of app.querySelectorAll("#schedule tbody tr"))
      row.hidden = value !== "All" && row.cells[0].textContent !== value;
    return;
  }
  if (name === "calStudio" || name === "calSubsidiary" || name === "calGenre" || name === "calFranchise" || name === "calPartner" || name === "calStatus") {
    const key = { calStudio: "studio", calSubsidiary: "subsidiary", calGenre: "genre", calFranchise: "franchise", calPartner: "partner", calStatus: "status" }[name];
    calFilters[key] = value;
    render();
    return;
  }
  if (e.target instanceof HTMLInputElement && e.target.hasAttribute("data-slate-toggle")) {
    const key = e.target.getAttribute("data-slate-toggle");
    const st = getSlateBuilder(conventionSeason(s).find((x) => x.week === filters.eventWeek) ?? conventionSeason(s)[0]);
    st.touched = true;
    if (e.target.checked) {
      if (!st.selectedKeys.includes(key)) st.selectedKeys.push(key);
    } else {
      st.selectedKeys = st.selectedKeys.filter((k) => k !== key);
    }
    render();
    return;
  }
  if (name && name.startsWith("slate")) {
    const st = getSlateBuilder(conventionSeason(s).find((x) => x.week === filters.eventWeek) ?? conventionSeason(s)[0]);
    if (SLATE_BUILDER_FIELD_MAP[name]) {
      applySlateBuilderField(st, name, value);
      // Live branding/layout fields update only the preview so the focused input is never destroyed.
      if (SLATE_LIVE_PREVIEW_FIELDS.has(name)) {
        refreshSlateLivePreview(app, s, st);
        return;
      }
      // Preset + teaser draft fields stay local until the player clicks Add.
      return;
    }
  }
  if (name === "execPeriod") { p4dState.execPeriod = value; p4dState.execCopied = false; render(); return; }
  if (name === "execScope") { p4dState.execScope = value; p4dState.execCopied = false; render(); return; }
  if (name === "archiveYear") { p4dState.archiveYear = +value; render(); return; }
  if (name === "archiveCompareA") { p4dState.compareA = value; render(); return; }
  if (name === "archiveCompareB") { p4dState.compareB = value; render(); return; }
  if (name === "archiveCompareC") { p4dState.compareC = value; render(); return; }
  if (name === "archiveBacklotQuery") { p4dState.backlotQuery = value; render(); return; }
  if (name === "archiveBacklotTopic") { p4dState.backlotTopic = value; render(); return; }
  if (name === "archiveBacklotSection") { p4dState.backlotSection = value; render(); return; }
  if (["filmDbQuery", "filmDbOrigin", "filmDbGenre", "filmDbDecade", "filmDbSort"].includes(name)) {
    p4dState[name] = value;
    p4dState.filmDbOffset = "0";
    render();
    return;
  }
  if (name === "filmDbOffset" || name === "top250Offset") {
    p4dState[name] = value;
    render();
    return;
  }
  if (name === "mgmtCalQuery") { p4dState.calQuery = value; p4dState.calPage = 1; render(); return; }
  if (name === "mgmtCalType") { p4dState.calType = value; p4dState.calPage = 1; render(); return; }
  if (name === "mgmtCalSort") { p4dState.calSort = value; p4dState.calPage = 1; render(); return; }
  if (name === "mgmtProdQuery") { p4dState.prodQuery = value; p4dState.prodPage = 1; render(); return; }
  if (name === "mgmtProdKind") { p4dState.prodKind = value; p4dState.prodPage = 1; render(); return; }
  if (name === "mgmtProdSort") { p4dState.prodSort = value; p4dState.prodPage = 1; render(); return; }
  if (["careerRole", "careerFilmStatus", "careerFilmKind", "careerFilmGenre", "careerFilmYear", "careerFilmSort", "careerFilmQuery", "careerLbRole", "careerLbSort", "careerLbQuery", "talentFilmSource", "talentFilmRole"].includes(name)) {
    p4aState[name] = value;
    if (name.startsWith("careerFilm") || name === "careerRole") {
      p4aState.careerFilmOffset = 0;
      p4aState.careerFilmCopied = false;
    }
    if (name === "careerLbRole" || name === "careerLbSort" || name === "careerLbQuery") p4aState.careerLbPage = 1;
    render();
    return;
  }
  if (name === "producerSort") {
    p3bState.producerSort = value;
    render();
    return;
  }
  if (name === "personalLedgerQuery") {
    p4aState.personalLedgerQuery = value;
    p4aState.personalLedgerPage = 1;
    p4aState.wealthSubTab = "ledger";
    render();
    return;
  }
  if (name === "personalLedgerCategory") {
    p4aState.personalLedgerCategory = value;
    p4aState.personalLedgerPage = 1;
    p4aState.wealthSubTab = "ledger";
    render();
    return;
  }
  if (name === "personalLedgerYear") {
    p4aState.personalLedgerYear = value;
    p4aState.personalLedgerPage = 1;
    p4aState.wealthSubTab = "ledger";
    render();
    return;
  }
  if (name === "ledgerQuery") {
    ledgerView.query = value;
    ledgerView.page = 1;
    financeOverviewSubTab = "ledger";
    render();
    return;
  }
  if (name === "marketQuery") {
    p4dState.marketQuery = value;
    p4dState.execSubView = "market";
    render();
    return;
  }
  if (name === "marketHideZero") {
    p4dState.marketHideZero = Boolean(e.target.checked);
    p4dState.execSubView = "market";
    render();
    return;
  }
  if (name === "marketPeriod") {
    const period = ["annual", "rolling", "lifetime"].includes(value) ? value : "annual";
    p4dState.marketPeriod = period;
    p4dState.marketSort = period === "rolling" ? "rolling52WeekGross" : period === "lifetime" ? "lifetimeBoxOffice" : "annualGross";
    p4dState.marketDir = "desc";
    p4dState.execSubView = "market";
    render();
    return;
  }
  if (name === "ledgerCategory") {
    ledgerView.category = value;
    ledgerView.page = 1;
    financeOverviewSubTab = "ledger";
    render();
    return;
  }
  if (name === "ledgerProject") {
    ledgerView.project = value;
    ledgerView.page = 1;
    financeOverviewSubTab = "ledger";
    render();
    return;
  }
  if (name === "ledgerFlow") {
    ledgerView.flow = value;
    ledgerView.page = 1;
    financeOverviewSubTab = "ledger";
    render();
    return;
  }
  if (name === "ledgerGroup") {
    ledgerView.group = value;
    ledgerView.page = 1;
    financeOverviewSubTab = "ledger";
    render();
    return;
  }
  if (name === "ledgerSortField") {
    ledgerView.sort = value;
    ledgerView.page = 1;
    financeOverviewSubTab = "ledger";
    render();
    return;
  }
  if (name === "ledgerSortDir") {
    ledgerView.dir = value === "asc" ? "asc" : "desc";
    ledgerView.page = 1;
    financeOverviewSubTab = "ledger";
    render();
    return;
  }
  if (name === "ledgerYear") {
    ledgerView.year = value;
    ledgerView.quarter = value ? ledgerView.quarter : "";
    ledgerView.period = "all";
    ledgerView.page = 1;
    financeOverviewSubTab = "ledger";
    render();
    return;
  }
  if (name === "ledgerQuarter") {
    ledgerView.quarter = value;
    if (ledgerView.year) ledgerView.period = "all";
    ledgerView.page = 1;
    financeOverviewSubTab = "ledger";
    render();
    return;
  }
  if (name === "studioFilmQuery" || name === "studioFilmType" || name === "studioFilmSort") {
    p3bState[name] = value;
    p3bState.studioFilmPage = 1;
    render();
    return;
  }
  if (name === "paperSection") {
    paper.category = value;
    paper.offset = 0;
    render();
    return;
  }
  if (name === "paperWeek" || name === "paperYear") {
    paper = {
      week:
        name === "paperWeek"
          ? +value
          : Math.min(s.week, +value * 52 + ((paper.week ?? s.week) % 52)),
      category: paper.category,
    };
    render();
    return;
  }
  if (name === "archive") {
    paper.query = value;
    paper.offset = 0;
    const view = document.createElement("template");
    view.innerHTML = publication();
    app
      .querySelector("#archive")
      .replaceChildren(...view.content.querySelector("#archive").childNodes);
    return;
  }
  if (name === "yearFilter") {
    const main = app.querySelector("main");
    main.querySelectorAll(":scope > section").forEach((x) => x.remove());
    main.insertAdjacentHTML(
      "beforeend",
      industry.records(value === "" ? undefined : +value),
    );
    return;
  }
  if (!e.target.form) return;
  if (name === "person" && e.target.form.dataset.action === "proposeDeal" && s.people[value]) {
    e.target.form.elements.base.value = s.people[value].fee;
    updatePreview(e.target.form.elements.base);
  }
  if (e.target.name === "writer") {
    const f = s.films.find((x) => x.id === focus);
    const p = e.target.value === "PLAYER" ? null : s.people[e.target.value];
    const info = p && f ? inspectDeal(s, f, p, -1) : null;
    if (e.target.form.elements.price) {
      e.target.form.elements.price.value = !p
        ? 0
        : info?.match
          ? info.match.revision
            ? 0
            : info.match.x.price
          : fee(p);
      updatePreview(e.target.form.elements.price);
    }
  }
  updatePreview(e.target);
  preview(e.target.form);
};
await refreshSlots();
render();

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && p4dState.deptDemandOpen) {
    e.preventDefault();
    p4dState.deptDemandOpen = null;
    render();
    return;
  }
  if (e.key === "Escape" && p4dState.festAcqDetailId != null) {
    e.preventDefault();
    p4dState.festAcqDetailId = null;
    p4dState.festSubTab = "market";
    render();
    return;
  }
  if (!slateModal) return;
  if (e.key === "Escape") {
    e.preventDefault();
    slateModal = null;
    render();
  } else if (e.key === " " || e.key === "ArrowRight") {
    e.preventDefault();
    if (slateModal.revealCount < slateModal.spec.items.length) {
      slateModal.revealCount++;
      render();
    }
  }
});

// Best-effort background flush when the tab is hidden (no keepalive: save blobs exceed 64 KB).
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") void cloudAutoSync.onHidden();
});
window.addEventListener("online", () => {
  void cloudAutoSync.onOnline();
});
