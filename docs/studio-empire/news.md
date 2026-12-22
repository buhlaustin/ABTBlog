# The Backlot

**Industry News** opens the current simulation week. Choose a section or use the year, week and arrow controls to read a particular edition. Search across editions or select **All editions** for the complete chronological archive, newest first. Opening a story shows earlier coverage and entity links. The dashboard wire retains operational notices.

## Publication model

The simulation owns all facts. No network calls, generated quotes or external services are involved.

1. **Collection.** The command layer reports successful changes to public contracts, plans, productions and distribution. Festival, award, retirement, marketing and rival booking events report from their existing handlers. Only signed agreements expose appearance counts. Offer prices, counteroffers, internal scores and tentative dates stay private. Public statements use the player's own words. Award shortlists use nominees alone, even when the engine has already resolved the winner.
2. **Weekly selection.** Each iteration of advance calls `weeklyCoverage` after the charts and studio accounts settle. A film's release week and weekly receipt count identify new data. The strongest applicable commercial angle leads. Meaningful career developments and close races can run separately. No minimum number of stories is required. Command stories enter the current edition immediately. Breaking grades start at 95 on a 100-point scale.
3. **Writing.** `coverage.js` supplies factual headline alternatives and short body paragraphs. Opening comparisons use the booking estimate. Holds use consecutive weekly receipts. Historical comparisons use the chart and prior top ten. Profit and loss use studio receipts less recorded costs at that point, including any distribution share paid out. Worldwide gross is the sum of domestic and international theatrical sales. A later royalty or a renamed film never rewrites earlier text.
4. **Memory.** `editor.js` indexes source IDs and normalized headline hashes, scores variants using a deterministic hash, and penalizes repeated structures and similar word sets. This leaves the game RNG untouched. Tune the exported cooldown settings for the default four-week structure, six-week angle and thirteen-week subject windows. Similarity uses at most 64 recent stories over 52 weeks. Important developments may override short-term preferences. Source IDs still prevent repeat publication.
5. **History.** Article IDs are one-based positions. Absolute week and calendar year preserve dates. A last-story index connects related subjects without traversing the full archive. Studio tags support following a distributor without treating every film from that distributor as a sequel. Immutable articles are shared across command copies. The archive and editorial indexes use the existing compressed local saves. Loading validates the sequence and restores immutable rows. Editions are retrieved by binary search, including empty weeks. Search scans historical text only when requested.
6. **Presentation.** `press-ui.js` ranks the lead by significance, with newer stories breaking ties. The issue reader and archive escape player-created names and titles. Directed articles retain a dagger. Entity pages present current names alongside the saved text. Studios and rival films have coverage pages. Player films, talent, franchises and plans also link into management screens.

## Editorial boundaries

- Earlier saves mixed internal and public events. Migration promotes dated openings and retirements when the facts can be matched to a film or person. Other old messages remain in the private save archive. The dashboard shows the latest 100 legacy entries and 150 recent notices. New operational notices use the rolling wire. Published coverage persists for the full save.
- Quarterly and annual analysis requires at least seven films with sales across two distributors. Quarterly features also require a genre share of at least 42% and suppress similar recurring shares. Market share covers simulated theatrical receipts during the period. Historical benchmarks supply comparisons only.
- The system covers events the simulator can substantiate. It does not infer confidential pay raises, invent production disputes or publish forecasts as results. Variants are finite, so structures can recur after cooldowns. Browser storage remains the practical limit on very long archives.

## Opening comparisons

The historical chart contains lifetime grosses. Simulated first weeks have a separate high-water mark. An opening must exceed the prior high and reach $100 million for a first-week leader story to compete for space. That threshold is an editorial choice. These headlines explicitly scope the comparison to the simulation. Loading earlier editions corrects the scope of old record stories and clears their breaking flag while preserving the edition, sales figures and links.

## Seeded verification

Run `node --test scripts/news.test.mjs` and `CHROMIUM_PATH=/usr/bin/chromium node scripts/news-smoke.mjs http://localhost:3000` against a served export. The ten-year fixture starts Silver in 2026 with seed 42, standard difficulty and no player productions. Its 520 simulated weeks produced 654 articles using 85 headline forms, including 10 breaking stories and 178 quiet weeks. There were zero repeated normalized headlines and four adjacent repeats of the same template ID in publication order. These are observations for this seed.

| Edition | Generated headline |
| --- | --- |
| 2026 W02 | Actor Tom Cruise makes a film commitment to Silver City |
| 2026 W15 | A preview of “Glass Run” from Juniper |
| 2026 W20 | Silver City Plus hits 5,000,000 paid subscribers |
| 2026 W27 | Silver City secures adaptation rights to Saint Mercy |
| 2026 W32 | “Hidden Run” posts the biggest first week of the simulation at $321.11M |
| 2026 W52 | How 27 films brought in $1.935B in 2026 |
| 2027 W02 | “Saint Ridge” earns 4 wins at the Golden Globe Awards |
| 2027 W46 | “Glass Run 3” becomes the highest-grossing film on the worldwide chart |
