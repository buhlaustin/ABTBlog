import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const context = await browser.newContext();
  const url = new URL(
    "/play/studio-empire/game.html",
    process.argv[2] || "http://localhost:3000",
  ).href;
  const errors = [];
  async function tab() {
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    page.setDefaultTimeout(4000);
    await page.goto(url);
    return page;
  }
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const first = await tab();
  await click(first, "Open studio →");
  const other = await tab();
  await click(other, "Load");
  await click(first, "+4 weeks");
  await click(other, "+1 week");
  const week = (p, i) =>
    p.evaluate(
      async (i) => (await import("/play/studio-empire/saves.js")).load(i).week,
      i,
    );
  assert.equal(
    await week(first, 0),
    4,
    "stale tab replaced the newer autosave",
  );
  await other.getByText(/changed in another tab/).waitFor();
  await click(other, "Saved games");
  await click(other, "Save");
  assert.equal(await week(other, 1), 1);
  assert.equal(await week(first, 0), 4);
  await first.evaluate(() =>
    localStorage.setItem(
      "studio-empire:v1:2",
      JSON.stringify({ version: 2, films: [], ledger: [], people: [] }),
    ),
  );
  await first.reload();
  await first
    .getByText(/Unreadable Career save 2/)
    .first()
    .waitFor();
  await click(first, "Load");
  assert.equal(await week(first, 0), 4);
  assert.deepEqual(errors, []);
  console.log(
    "Cross-tab autosave protection, manual recovery and partial save rejection passed",
  );
} finally {
  await browser.close();
}
