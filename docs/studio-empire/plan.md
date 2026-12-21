# Studio Empire

Run an independent studio on a 52-week calendar. Buy rights for speed or commission and revise a screenplay for control. Reserve a shoot, respond to setbacks, finish the cut and weigh a guaranteed streaming sale against theatrical risk. Reinvest receipts in returning talent and connected stories.

## Boundaries
Use Startup Simulator's static module delivery and Internet Empire's separation of simulation and screens. A plain serializable world owns its clock, RNG, accounts, people, rights, franchises, competitors and film records. IDs connect films to talent and brands. Each film retains an event journal and weekly returns. Commands operate on a copy so failed validations roll back even random draws. Weekly processing advances all studios before stopping for decisions. Keep browser storage in a versioned slot adapter and presentation in a separate module.

Record money in thousands of dollars. Reserve shoot costs in advance, recognize weekly expenses as incurred, and separate exhibitor gross from rentals. Opening demand responds to positioning and competition. Audience response drives retention. Keep future awards and licensing systems independent of casting through persistent credits.

## Implementation checklist
- Register hosted frame, static copy and direct play path.
- Build setup, acquisition, scheduling, weekly decisions and settlement.
- Connect careers, competitors, brands, credit and downstream rights.
- Add responsive reports and save management.
- Test rejection paths, deterministic replay, simultaneous films, release, sequel and browser recovery.

## Run and verify

From the ABTBlog root, run `npm run dev`. The Lab page links to `/work/studio-empire/`. The Lab frame and its New tab link use `/play/studio-empire/game.html` and share saves on the same origin. Refresh the copied modules with `npm run copy-work` after changes.

- Run `npm run test:studio-empire` for the financial, production, release and save invariants.
- With the server running, run `CHROMIUM_PATH=/usr/bin/chromium node scripts/studio-empire-smoke.mjs` on the cloud machine. Pass a base URL as the first argument to test another server.

## Model choices

The game simulates 52 rounds per year. One command can advance several rounds, stopping after all films finish the current week. Each shoot has one decision point. Options lock future fees and keep talent away from rival bookings, while ongoing player bookings still take priority. A streaming sale settles once. Theatrical opening weekend uses the first weekly gross as a proxy and the studio keeps 45 percent of ticket sales. Runs end below the revenue threshold or after 32 weeks. Competitors use a shorter model with shared talent, scheduled releases, franchise follow-ups and a declining weekly gross. See [Phase II](phase-ii.md) for awards, licensing, contracts and the annual calendar.

The world and seed live in world.js. Commands, forecasts and settlement live in engine.js. The UI dispatches commands through ui.js and saves the returned snapshot through saves.js. Each save stores all four kinds of long-lived records together (projects, people, brands and studio accounts) to avoid partial updates.

## Weekly trade publication

- [x] Separate public coverage from the private studio wire and preserve older saves.
- [x] Publish consequential announcements immediately and evaluate theatrical developments at every weekly close, including skipped weeks.
- [x] Connect immutable articles through public film, talent, studio, roadmap and franchise IDs.
- [x] Verify the edition reader, archive, related coverage and ten-year editorial variety.

See [The Backlot architecture and verification report](news.md).

## Save storage and recovery

IndexedDB holds eight independent slots on the current browser origin. On startup the game checks for earlier localStorage saves, including compressed ones. A valid slot moves only if the IndexedDB destination is empty. The original is removed after commit. Invalid slots stay available for individual deletion. The localStorage implementation remains a fallback where IndexedDB is unavailable.

Autosaves compare the entire previous version inside the write transaction. If another tab changed that slot, use Saved games to keep the current tab's progress in a manual slot before loading the newer save. Clearing site data still deletes saves.

Snapshots store shared award entries once, encode ledger labels by index and flatten completed rival runs. Decoding restores every ledger row and weekly split. Expired festival offers leave the live market. The Backlot, reports, ceremony history and records remain complete. The storage browser test compares the entire restored world after fifty seasons.

Run `node scripts/studio-storage-smoke.mjs http://localhost:3000` against the served game with Playwright Chromium installed. The dedicated workflow runs this check alongside the Node suite, which also runs during prebuild.
