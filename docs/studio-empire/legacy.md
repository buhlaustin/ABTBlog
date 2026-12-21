# Studio Legacy

Open **Studio Legacy** or the Race to #1 card. Worldwide theatrical gross determines the record. A studio keeps its achievements after losing the lead. Nothing ends the game at #1, at ten simultaneous top-ten films or after a fixed year. Career finances still apply. Sandbox offers unlimited funds and bankruptcy protection. Browser storage and device performance limit very long saves.

## Film history

- Foundation includes releases strictly before the studio's starting year. Older saves follow this rule and begin tracking record changes and achievements on their next advance. Past changes in leadership cannot be reconstructed.
- Historical includes the starting year and adds each subsequent year’s films in January. Each title enters at its full benchmark gross. Historical films never book simulated talent, compete for release slots or receive simulated awards.
- Fictional starts without historical benchmarks. Sandbox players can add their own benchmarks under Sandbox Controls. A dagger marks custom entries and films with manual results.

The offline chart selects 750 films through 2023. Earlier years have sparse coverage. The chart uses archived [The Numbers budget data](https://github.com/tedronoh-14/movie-studio-insights/blob/HEAD/tn.movie_budgets.csv) through 2014 and [worldwide box office data](https://github.com/sfalconna/M2.851_PRACT_2/blob/HEAD/dataset/boxoffice_dataset2.csv) for 2015–2023, with reissue totals for Avatar and Titanic. The archives differ in how they count reissues. Missing domestic grosses count as zero. Values are rounded to thousands of US dollars and international gross is the remainder. The chart is a game reference and omits later releases and revisions.

Adjusted worldwide uses 2.5% annual ticket inflation compounded to the current simulation year. Estimated admissions divide lifetime gross by a modeled average ticket starting at $10 in 2023. Both are illustrative. Neither changes actual receipts. Origin and decade filters retain overall rank. Arrows compare this week’s worldwide top ten with last week’s.

## Playing for the record

Wide releases get additional reach from production investment, quality and marketing. This component levels off at $350M of production and $60M of marketing. Cast, competition, genre demand, reviews and audience retention still influence results. Domestic share falls from 46% to 30% as production budgets reach $180M. High-performing rival releases can have extended runs. The separate Records & Statistics report covers simulated productions only.

## Verification

Run `node --test scripts/legacy.test.mjs`. The seeded Career test produces an original film from script to release. The century test uses Sandbox with no rival studios. Run `CHROMIUM_PATH=/usr/bin/chromium node scripts/legacy-smoke.mjs http://localhost:3000` against a served export to check the mobile leaderboard and custom benchmarks.
