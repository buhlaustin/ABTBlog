# Phase II · Hollywood

Keep the 52-week world, deterministic random stream, transactional command copy, cash reservation rules and shared ledger. Migrate the payload in the original storage slots. Reference people and films by stable keys in event and award histories. Run campaign activity before release and industry settlement after all studios have ticked. Keep presentation separate from simulation.

## Delivery checklist
- [x] Version migration and rolling calendar
- [x] Dated campaigns, licensing and recurring revenue
- [x] Festival selection, distribution and acquisition
- [x] Awards voting, interactive ceremonies and history
- [x] Conventions, promises, characters and continuity
- [x] Talent contracts, relationships, publicity and rivals
- [x] Historical rankings, archive and milestone reports
- [x] Integrate screens and verify saves, browser flows, economics and decades of simulation

## Architecture and gameplay decisions

- Calendar dates are 52-week offsets. The Academy date alternates by a week. Nominations lock the previous release year's competitive field before a ceremony. A single random stream chooses winners once. Revealing the result changes presentation state only.
- Positive film IDs belong to the player. Negative IDs index the append-only rival film history. Annual rankings group by release year and report lifetime outcomes for that cohort. Studio and producer share one portfolio. Rival costs use simulated budgets and contracted fees. Phase I saves have no rival cost or review histories, so migration estimates the former from opening power and assigns neutral scores.
- Campaigns prepay through the film ledger. Teasers, paid placements and screenings run before the opening calculation. Post-opening retention still depends on the audience. A festival submission commits the player to attendance on acceptance. Distribution-only buyers remit half of each release payment and retain digital rights. Full acquisitions cost twice as much. Festival advances take a quarter of subsequent release receipts.
- The original annual licensing shortcut remains available to eligible owners with no overlapping modern agreements. Specific deals track territory, term and royalties. The streaming conflict check treats an exclusive license as blocking both forms. Royalties accrue every four weeks. Each talent agreement takes its share of the same positive profit pool after bonuses, with past payments credited against future accruals.
- Roadmaps are separate from films. Add a concept, link an existing production, then assign character appearances by lead or supporting slot. Changing the actor in that slot can cause a recast reaction. Continuity warnings use explicit character status. Text notes do not trigger automated narrative judgments.
- The simulator has two acting slots. Acting nominations follow those slots and fictional performers’ competition categories. Specialty formats without production data are omitted. Festival jury prizes count toward recognition. Awards held by a film and the studio are distinct from individual performance credits.
- The v2 payload retains the original storage keys. Large snapshots use a bounded LZW dictionary. The 20-season automated test advances a funded studio with autonomous rivals and checks the combined size of four snapshots. Browser quotas vary with device and origin. This test does not bound the size of a heavily populated player portfolio.

## Reproducing the checks

Run `node --test scripts/studio-empire.test.mjs scripts/hollywood.test.mjs`. With the development server running, run `CHROMIUM_PATH=/usr/bin/chromium node scripts/studio-empire-smoke.mjs` and `CHROMIUM_PATH=/usr/bin/chromium node scripts/hollywood-smoke.mjs`. Both accept an optional base URL for a static export.
