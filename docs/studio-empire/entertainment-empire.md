# Running an entertainment company

Open **Company** for IP Marketplace, Streaming, Executives and Annual Reports. These systems are optional. Career and Sandbox still use separate local slots.

## Rights and production

- Compare the audience, expectations, genre and franchise potential of eight types of property. Negotiate once per 26 weeks for a possible 15% discount, risking a 5% increase. Reputation and acquisitions staff help. Rival studios bid twice a year and can develop their picks as originals.
- Purchase gives permanent ownership. Exclusive, Option, Royalty and Sharing run for the listed weeks. An option reverts unless photography starts within 52 weeks or before its earlier expiration. Royalty terms charge a percentage of cumulative studio receipts, with prior payments credited. Subscription fees stay on the company ledger.
- **Develop adaptation** starts a project in the associated franchise. Sharing only grants the named character for a roadmap crossover. Filming checks the linked characters and franchises again. Reversion stops new shoots and leaves existing productions intact. Selling an acquired or released franchise preserves completed films and their distribution rights.
- Source fidelity above 60 adds consulting fees of 0.1% of planned budget per point. Genre fit, adaptation potential, script strength and expectations affect reception. Filming offers director or studio final cut and eligible director replacement. Studio control costs 3% plus a week. Replacing a director costs the new fee, two weeks and goodwill. Contractual control protects the director. A runtime re-edit costs 4% and two weeks, with uncertain results. Existing revisions, screenings, reshoots and incident decisions remain available.

## Streaming

The launch gate in `network.js` requires 25 completed feature releases, 15 with clear streaming rights, $100m cash and reputation 60. The studio pays $25m up front. Choose a start date, one to three territory groups, monthly price, weekly marketing and content spending, and all clear titles or a selection. Schedule windows after theatrical runs. Existing exclusivity and legacy agreements survive launch. Shared streaming can coexist with a shared home window. An exclusive home window foregoes third-party streaming income. Rival titles can be rented for 52 weeks.

Order a film or series on a project's detail page before photography, or link a streaming roadmap entry. The writer serves as showrunner. A season uses a single production schedule, director and cast. Enter 2–24 episodes and a per-episode budget. Instant casting defaults to eight weekly episodes. Weekly drops extend discovery while binge releases arrive together. Renew to create the next production and reserve returning talent under Contracts. Each season counts as one appearance. Ending a series stops future orders. Originals receive audience scores, estimated signups and franchise effects. They generate no theatrical sales or individual subscription receipts.

### Economics

- Each territory group supports up to 20 million subscribers. Library value, originals, recent releases, franchise recognition and fatigue, marketing, price, content spending, competition and reputation affect growth. Satisfaction and freshness affect churn. Rival services license films and adjust offers, pricing and programming independently.
- Monthly recurring revenue equals paying subscribers times monthly price. Annual recurring revenue equals twelve times MRR. Weekly income is ARR divided by 52. The simulation carries fractional thousands into future weeks. The ledger records subscription receipts once. The dashboard shows weekly operations including $220k per territory, $0.40 per subscriber, marketing and content investment. Annual platform costs also include launch, temporary rights and spending on originals.
- Signups are shared estimates across recent releases. The history chart samples every four weeks for up to ten years. The report archive keeps yearly snapshots indefinitely. Territory groups share a price. Rival programming uses aggregate catalogues and quarterly orders. Each season has one audience rating. Subscription audiences can overlap across services.

## Management and history

Executives sign for one to five years. Salary accrues over 52 weeks. Finance lowers overhead and tightens forecasts. Production lowers shooting costs and incident risk. Marketing extends reach. Casting reduces fees. Creative helps scripts and franchise loyalty. Distribution improves forecasts and licensing offers. Acquisitions lowers rights costs. Streaming improves conversion and retention. Skill scales each effect. Renew before expiration or risk losing an executive to a competitor.

Each completed 52-week period creates a report without stopping the clock. Open Annual Reports to compare adjacent years and goals. Revenue and expenses exclude debt principal and capital adjustments. Commitments include debt, outstanding photography, executive salaries and talent commitments. Overruns compare authorized budgets with targets. Release profitability is a snapshot at close. Recommendations use recorded outcomes. Rankings show cumulative theatrical share. Public developments compete for coverage in The Backlot. Internal advice and counteroffers stay private.

Older saves initialize the new simulation with a separate random sequence. A partial year before migration is skipped. Reports use the existing compression and recovery path. Browser storage still limits long careers. Sandbox adds eligibility bypass, competitor and departure switches, property and executive editors and controls for price, costs, subscribers and freezing the count. A dagger marks directed changes.

## Verification

Run `node --test scripts/{empire*,news,studio-empire,contracts,legacy,hollywood,sandbox,studio-audit}.test.mjs`. Serve the static export and run `CHROMIUM_PATH=/usr/bin/chromium node scripts/empire-smoke.mjs http://localhost:3000` for the 375px workflow.

In seed 42, standard Career began with $15m, bought scripts and used $2.2m shoots. After 26 features the studio had $1,386.425m and reputation 100 in week 358. Two branches continued releasing films through week 1,040. Both produced 20 reports and reconciled their ledgers.

| Strategy | Ending cash | Subscribers | Final annual platform net |
| --- | ---: | ---: | ---: |
| Theatrical only | $1,982.254m | — | — |
| Add a two-territory service at $11/month | $2,509.150m | 610,342 | $38.062m |

An empty $39 service with no promotion or content investment lost $36.44m in its first year including launch. These are seeded examples. Profitability depends on the slate and spending choices.

## Release and contract safeguards

Originals use 75% audience and 25% critic scores for premiere momentum and career changes. Signups arrive later. Streaming features can attend festivals without theatrical advances. Series cannot enter. Replacing a director preserves the upfront payment, restores a consumed option and ends the former director's contingent compensation. Adaptation consulting fees use the authorized shoot budget across all episodes and appear in the pre-production total.
