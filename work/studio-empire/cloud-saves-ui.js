import { SLOT_ID_BY_INDEX, slotLabel } from "./cloud-saves.js";

function formatShortTime(iso) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatSize(bytes) {
  if (!bytes || bytes < 1024) return (bytes || 0) + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

function formatClockTime(ms) {
  if (!ms) return "";
  try {
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  } catch {
    return "";
  }
}

/** Compact background auto-sync status: last successful sync + pending/syncing/retrying. */
export function renderAutoSyncStatus({ esc, cloudState, autoIndex, cloudBySlot = {} }) {
  const sync = cloudState.autoSyncState || null;
  const slotId = SLOT_ID_BY_INDEX[autoIndex];
  let lastMs = null;
  if (sync?.lastSuccessAt && (sync.lastSuccessSlot == null || sync.lastSuccessSlot === autoIndex)) {
    lastMs = sync.lastSuccessAt;
  } else {
    const remote = cloudBySlot[slotId];
    const parsed = remote?.updatedAt ? Date.parse(remote.updatedAt) : NaN;
    if (Number.isFinite(parsed)) lastMs = parsed;
  }
  const lastText = lastMs ? "Last synced: " + formatClockTime(lastMs) : "Last synced: never";

  let indicator = "";
  let tone = "";
  if (!cloudState.autoSync) {
    indicator = "Auto-sync off";
  } else if (sync) {
    switch (sync.status) {
      case "syncing":
        indicator = "Syncing…";
        tone = "busy";
        break;
      case "retrying":
        indicator = "Sync retry scheduled";
        tone = "warn";
        break;
      case "pending":
        indicator = "Pending cloud sync…";
        tone = "busy";
        break;
      case "conflict":
        indicator = "Background sync paused — resolve the save conflict";
        tone = "warn";
        break;
      case "auth":
        indicator = "Background sync paused — sign in again";
        tone = "warn";
        break;
      case "error":
        indicator = "Background sync paused — " + (sync.lastError || "upload failed");
        tone = "warn";
        break;
      default:
        indicator = sync.status === "synced" ? "Up to date" : "";
    }
  }
  return (
    '<div class="cloud-sync-status" data-cloud-sync-status role="status">' +
    '<span class="cloud-sync-last">' + esc(lastText) + "</span>" +
    (indicator
      ? '<span class="cloud-sync-indicator' + (tone ? " cloud-sync-" + tone : "") + '">' + esc(indicator) + "</span>"
      : "") +
    '<small class="cloud-sync-hint">Auto-sync backs up manual saves and periodically backs up your Autosave.</small>' +
    "</div>"
  );
}

export function renderExportImportBar({ btn, esc, hasActiveGame, autoIndex }) {
  return (
    '<div class="save-backup-bar">' +
    '<div class="save-backup-head">' +
    '<strong>.se-save File Backups</strong>' +
    '<span class="save-pill">Works offline · No account needed</span>' +
    "</div>" +
    '<p class="save-backup-note">Download a complete <code>.se-save</code> backup to your device or restore one anytime. Clearing browser site data can wipe local browser storage — periodic file backups protect long runs.</p>' +
    '<div class="save-backup-actions">' +
    (hasActiveGame
      ? btn("Export current game (.se-save)", "exportSave", autoIndex, "gold")
      : "") +
    '<label class="save-import-target">Restore into: ' +
    '<select data-import-slot>' +
    '<option value="auto">Auto-match mode (Autosave)</option>' +
    '<option value="0">Career · Autosave</option>' +
    '<option value="1">Career · Slot 1</option>' +
    '<option value="2">Career · Slot 2</option>' +
    '<option value="3">Career · Slot 3</option>' +
    '<option value="4">Sandbox · Autosave</option>' +
    '<option value="5">Sandbox · Slot 1</option>' +
    '<option value="6">Sandbox · Slot 2</option>' +
    '<option value="7">Sandbox · Slot 3</option>' +
    "</select></label>" +
    '<button type="button" data-action="triggerImportSave">Import .se-save file…</button>' +
    '<input type="file" data-import-file accept=".se-save,.json,application/json" hidden />' +
    "</div></div>"
  );
}

export function renderCloudSavesPanel({
  panel,
  btn,
  esc,
  session,
  cloudState,
  readLocal,
  hasActiveGame,
  autoIndex,
  compact = false,
}) {
  const mode = cloudState.authTab === "register" ? "register" : "login";
  const errHtml = cloudState.error
    ? '<div class="cloud-alert cloud-alert-error" role="alert">' + esc(cloudState.error) + "</div>"
    : "";
  const statusHtml = cloudState.status
    ? '<div class="cloud-alert cloud-alert-ok" role="status">' + esc(cloudState.status) + "</div>"
    : "";

  if (!session) {
    const authTabs =
      '<div class="cloud-auth-tabs">' +
      btn("Sign In", "cloudAuthTab", "login", mode === "login" ? "gold" : "") +
      btn("Create Account", "cloudAuthTab", "register", mode === "register" ? "gold" : "") +
      "</div>";

    const warningHtml =
      mode === "register"
        ? '<div class="cloud-alert cloud-alert-warn" data-no-recovery-warning>' +
          "<strong>No password recovery:</strong> Accounts use only a username and password — no email address is collected. " +
          "<strong>If you forget your password, it cannot be reset or recovered.</strong>" +
          "</div>"
        : "";

    const formHtml =
      '<form class="cloud-auth-form" data-action="' +
      (mode === "register" ? "cloudRegister" : "cloudLogin") +
      '">' +
      '<label>Username <small>(3–24 letters, numbers, _ or -)</small>' +
      '<input name="username" type="text" required minlength="3" maxlength="24" autocomplete="username" placeholder="novux_ceo" /></label>' +
      '<label>Password <small>(min 8 characters)</small>' +
      '<input name="password" type="password" required minlength="8" maxlength="128" autocomplete="' +
      (mode === "register" ? "new-password" : "current-password") +
      '" placeholder="••••••••" /></label>' +
      '<div class="cloud-auth-submit">' +
      '<button type="submit" class="gold"' +
      (cloudState.busy ? " disabled" : "") +
      ">" +
      (cloudState.busy
        ? "Working…"
        : mode === "register"
          ? "Create Cloud Account"
          : "Sign In to Cloud Saves") +
      "</button></div></form>";

    return panel(
      compact ? "Optional Cloud Saves" : "Cloud Saves (Optional)",
      '<p class="save-backup-note">Local browser saves are always the default — no login required to play. Sign in only if you want optional AWS cloud backups across browsers or devices.</p>' +
        authTabs +
        warningHtml +
        errHtml +
        statusHtml +
        formHtml,
    );
  }

  // Signed in view
  const cloudBySlot = Object.fromEntries(
    (cloudState.slots || []).map((slot) => [slot.slot, slot]),
  );

  let conflictHtml = "";
  if (cloudState.conflict) {
    const c = cloudState.conflict;
    conflictHtml =
      '<div class="cloud-conflict-card" data-cloud-conflict>' +
      "<strong>Save Conflict Detected — " + esc(slotLabel(c.slotId)) + "</strong>" +
      "<p>Your local save and cloud save have diverged. Choose which version to keep (nothing was overwritten):</p>" +
      '<div class="cloud-conflict-compare">' +
      '<div class="cloud-conflict-side"><small>LOCAL SAVE</small><strong>' +
      esc(c.local?.studio || "Local save") +
      "</strong><span>" +
      (c.local ? "Year " + c.local.year + " · Week " + c.local.week : "Unsynced local version") +
      "</span></div>" +
      '<div class="cloud-conflict-side"><small>CLOUD SAVE</small><strong>' +
      esc(c.cloud?.studioName || "Cloud save") +
      "</strong><span>Year " +
      (c.cloud?.year || "—") +
      " · Week " +
      (c.cloud?.week || "—") +
      " · Updated " +
      esc(formatShortTime(c.cloud?.updatedAt)) +
      "</span></div></div>" +
      '<div class="cloud-conflict-actions">' +
      btn("Keep Local (Overwrite Cloud)", "cloudResolveConflict", "keepLocal", "gold") +
      btn("Load Cloud (Replace Local)", "cloudResolveConflict", "loadCloud") +
      btn("Cancel", "cloudResolveConflict", "cancel") +
      "</div></div>";
  }

  const headerHtml =
    '<div class="cloud-account-bar">' +
    '<div><strong>Signed in as ' + esc(session.username) + "</strong>" +
    '<span class="save-pill">AWS Cloud Sync</span></div>' +
    '<div class="cloud-account-actions">' +
    (hasActiveGame
      ? btn("Sync Current Game", "cloudUploadSlot", autoIndex, "gold")
      : "") +
    btn(cloudState.busy ? "Refreshing…" : "Refresh", "cloudRefresh", 0) +
    btn(
      cloudState.autoSync ? "Auto-sync: ON" : "Auto-sync: OFF",
      "cloudToggleAutoSync",
      0,
    ) +
    btn("Sign Out", "cloudLogout", 0) +
    "</div></div>";

  const syncHtml = renderAutoSyncStatus({ esc, cloudState, autoIndex, cloudBySlot });

  const rowsHtml = SLOT_ID_BY_INDEX.map((slotId, idx) => {
    const local = readLocal(idx);
    const remote = cloudBySlot[slotId];
    if (compact && !local && !remote) return "";
    const localText = local?.invalid
      ? "Unreadable local save"
      : local
        ? esc(local.studio) + " · Y" + local.year + " W" + local.week
        : "Empty";
    const remoteText = remote
      ? esc(remote.studioName) +
        " · Y" +
        remote.year +
        " W" +
        remote.week +
        " · " +
        esc(formatShortTime(remote.updatedAt)) +
        " (" +
        esc(formatSize(remote.sizeBytes)) +
        ")"
      : "Not in cloud";

    return (
      '<div class="row cloud-slot-row">' +
      '<div class="cloud-slot-info">' +
      "<strong>" + esc(slotLabel(slotId)) + "</strong>" +
      '<small>Local: ' + localText + "</small>" +
      '<small>Cloud: ' + remoteText + "</small>" +
      "</div>" +
      '<span class="cloud-slot-actions">' +
      (local && !local.invalid ? btn("Upload", "cloudUploadSlot", idx) : "") +
      (remote ? btn("Load Cloud", "cloudDownloadSlot", idx) : "") +
      (remote ? btn("Delete Cloud", "cloudDeleteSlot", idx) : "") +
      "</span></div>"
    );
  })
    .filter(Boolean)
    .join("");

  const emptyNote = !rowsHtml
    ? '<p class="save-backup-note">No cloud saves uploaded yet. Start or load a studio, then click Upload on any slot.</p>'
    : "";

  const dangerHtml =
    '<div class="cloud-danger-zone">' +
    "<small>Permanently remove your Cloud Saves account and all cloud save files (local browser saves are untouched):</small>" +
    btn("Delete Cloud Account & Data", "cloudDeleteAccount", 0) +
    "</div>";

  return panel(
    compact ? "Cloud Saves" : "Cloud Saves (AWS)",
    headerHtml + syncHtml + errHtml + statusHtml + conflictHtml + rowsHtml + emptyNote + dangerHtml,
  );
}
