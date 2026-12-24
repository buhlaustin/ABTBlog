import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "@playwright/test";

const BASE_URL = process.argv[2] || "http://localhost:3000";
const CLOUD_API = "https://nqhv261ohe.execute-api.us-east-1.amazonaws.com";

async function runViewport(browser, label, viewport) {
  const context = await browser.newContext({ viewport, acceptDownloads: true });
  const page = await context.newPage();
  page.on("dialog", (d) => d.accept());

  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error" && !msg.text().includes("409 (Conflict)")) consoleErrors.push(msg.text());
  });

  // Mock Cloud Saves API so Playwright verifies auth, upload, 409 conflict, force override, delete, sign-out cleanly
  let cloudSlots = new Map();
  let triggerNextConflict = false;
  let signedInUser = null;

  await page.route(CLOUD_API + "/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    const path = url.pathname;
    const json = (status, body) =>
      route.fulfill({
        status,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
        body: JSON.stringify(body),
      });

    if (method === "OPTIONS") {
      return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } });
    }
    if (method === "POST" && path === "/auth/register") {
      const data = JSON.parse(req.postData() || "{}");
      signedInUser = data.username;
      return json(201, {
        token: "test-token-" + "a".repeat(32),
        username: signedInUser,
        expiresAt: new Date(Date.now() + 86400_000 * 30).toISOString(),
      });
    }
    if (method === "POST" && path === "/auth/logout") {
      signedInUser = null;
      return json(200, { ok: true });
    }
    if (method === "GET" && path === "/saves") {
      return json(200, {
        username: signedInUser || "novux_qa",
        slots: Array.from(cloudSlots.values()).map((x) => x.meta),
      });
    }
    const m = path.match(/^\/saves\/([^/]+)$/);
    if (m) {
      const slot = decodeURIComponent(m[1]);
      if (method === "PUT") {
        const data = JSON.parse(req.postData() || "{}");
        if (triggerNextConflict && !data.force && cloudSlots.has(slot)) {
          triggerNextConflict = false;
          return json(409, {
            error: "Cloud save has newer or conflicting changes.",
            code: "CONFLICT",
            cloud: cloudSlots.get(slot).meta,
          });
        }
        const meta = {
          slot,
          studioName: data.studioName,
          mode: data.mode || "Career",
          year: data.year || 2026,
          week: data.week || 0,
          updatedAt: new Date().toISOString(),
          checksum: "chk-" + Date.now(),
          schemaVersion: 1,
          sizeBytes: (data.payload || "").length,
        };
        cloudSlots.set(slot, { meta, payload: data.payload });
        return json(200, { slot: meta });
      }
      if (method === "GET") {
        const item = cloudSlots.get(slot);
        if (!item) return json(404, { error: "Not found" });
        return json(200, { slot: item.meta, payload: item.payload });
      }
      if (method === "DELETE") {
        cloudSlots.delete(slot);
        return json(200, { ok: true, slot });
      }
    }
    return json(404, { error: "Unhandled route: " + method + " " + path });
  });

  await page.goto(new URL("/work/studio-empire/", BASE_URL).href);
  const game = page.frameLocator('iframe[title="Studio Empire"]');

  const openNavFor = async (btn) => {
    if (!(await btn.count())) return;
    const grp = btn.locator("xpath=ancestor::details[contains(@class,'nav-group')]");
    if ((await grp.count()) && !(await grp.first().evaluate((e) => e.open))) {
      await grp.first().locator("summary").click();
    }
  };
  const click = async (name) => {
    const vis = game.getByRole("button", { name, exact: true }).first();
    const b = game.getByRole("button", { name, exact: true, includeHidden: true }).first();
    await b.waitFor({ state: "attached" });
    if (await vis.isVisible()) return vis.click();
    await openNavFor(b);
    return b.click();
  };

  // 1. Verify local-first play without login works immediately
  await click("Open studio →");
  await click("Saved games");

  // 2. Verify .se-save export produces a valid .se-save file, then import it back into Slot 1
  const dlPromise = page.waitForEvent("download");
  await click("Export current game (.se-save)");
  const dl = await dlPromise;
  assert(dl.suggestedFilename().endsWith(".se-save"), "Expected .se-save filename: " + dl.suggestedFilename());
  const dlPath = await dl.path();
  const exportedText = fs.readFileSync(dlPath, "utf8");
  const exportedObj = JSON.parse(exportedText);
  assert.equal(exportedObj.app, "studio-empire");
  assert.equal(exportedObj.studio, "Meridian Pictures");

  // Import into Career Slot 1
  await game.locator("[data-import-slot]").selectOption("1");
  await game.locator("[data-import-file]").setInputFiles(dlPath);
  await game.locator("#toast", { hasText: "Imported Meridian Pictures (.se-save)" }).waitFor({ state: "visible" });
  await click("Saved games");
  await game.locator(".row", { hasText: "Slot 1" }).filter({ hasText: "Meridian Pictures" }).first().waitFor({ state: "visible" });

  // 3. Verify Create Account shows explicit no-password-recovery warning
  await click("Create Account");
  const warnText = await game.locator("[data-no-recovery-warning]").textContent();
  assert(warnText.toLowerCase().includes("cannot be reset or recovered"), "Missing no-recovery warning");

  // 4. Register, upload, trigger 409 conflict, resolve via Keep Local, delete cloud save, sign out
  await game.locator('.cloud-auth-form input[name="username"]').fill("novux_qa");
  await game.locator('.cloud-auth-form input[name="password"]').fill("StudioPass#2026");
  await click("Create Cloud Account");
  await game.getByText("Signed in as novux_qa").waitFor({ state: "visible" });

  await click("Sync Current Game");
  await game.locator(".cloud-slot-row", { hasText: "Career · Autosave" }).getByText("Meridian Pictures").first().waitFor({ state: "visible" });

  // Trigger a 409 conflict on next upload
  triggerNextConflict = true;
  await click("Sync Current Game");
  await game.locator("[data-cloud-conflict]").waitFor({ state: "visible" });
  const conflictText = await game.locator("[data-cloud-conflict]").textContent();
  assert(conflictText.includes("Save Conflict Detected"), "Expected conflict card");

  // Resolve conflict by choosing Keep Local (Overwrite Cloud)
  await click("Keep Local (Overwrite Cloud)");
  await game.locator("[data-cloud-conflict]").waitFor({ state: "detached" });

  // Delete cloud save and sign out — local saves stay intact
  await game.locator(".cloud-slot-row", { hasText: "Career · Autosave" }).getByRole("button", { name: "Delete Cloud" }).click();
  await click("Sign Out");
  await game.getByRole("button", { name: "Sign In to Cloud Saves" }).waitFor({ state: "visible" });

  // Verify local Slot 1 still exists after signing out
  const stillLocal = await game.locator(".row", { hasText: "Slot 1" }).first().textContent();
  assert(stillLocal.includes("Meridian Pictures"), "Local save must remain after sign out");

  assert.deepEqual(pageErrors, [], `${label} page errors: ${pageErrors.join("; ")}`);
  assert.deepEqual(consoleErrors, [], `${label} console errors: ${consoleErrors.join("; ")}`);

  await context.close();
  console.log(`PASS ${label} (${viewport.width}x${viewport.height}): local-first, .se-save export/import, Cloud Saves auth/warning/sync/conflict/signout`);
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  await runViewport(browser, "Desktop", { width: 1280, height: 900 });
  await runViewport(browser, "Mobile", { width: 390, height: 844 });
} finally {
  await browser.close();
}
