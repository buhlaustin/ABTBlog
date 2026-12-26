# Contracts and release scheduling

## Sign and cast

Open **Contracts → New agreement** or choose a name in Talent and select **Negotiate agreement**. Draft the terms and submit the offer. If talent counters, accept the revised base or withdraw and draft another offer. A proposed deal creates no financial obligation. Dates use the studio's 52-week calendar. The start week is inclusive and the expiry week is exclusive.

Choose a production and open **Reserve a contracted appearance**. Pick the agreement, the production position and, for actors, the credit. Lead, supporting, cameo and ensemble credits use the existing two actor positions. Only checked credits consume appearances. Use an individual hire for a non-counting cameo. Character deals require a matching character position on the linked roadmap entry. A reservation keeps its number and negotiated fee. Talent can have multiple future reservations, but must be available when work starts.

- Salary for appearance n is the original base plus n − 1 raises, each calculated on that base. Amendments apply to unreserved appearances. Rising fees and raise requests do not change signed prices.
- Signing bonuses hit the studio ledger immediately. Other guarantees are listed separately from free cash. Exercising an option adds a guaranteed appearance. Unused guarantees are paid once at expiry. Work already underway can finish after expiry.
- Salaries are charged once at hiring. Writing or photography completion fulfills the corresponding appearance. Cancelling a production restores its slots without refunding services already paid. Replacing an actor also frees the departed actor's slot. Performance and backend payments use the existing film settlement rules.
- A mutual release requires consent. A unilateral termination charges the negotiated share of outstanding guarantees and hurts loyalty and reputation. Finish work already underway before terminating.
- Sandbox can waive salaries, bonuses and exit costs, force acceptance, relax eligibility and adjust remaining obligations. Completed appearances and historical ledger entries stay intact.

## Plan the slate

Use **Release plan** on a film to compare weeks and set or announce a target. Review **Release Calendar** for the centralized slate: player, subsidiary, rival, franchise, festival, domestic, international, and contractual windows, with filters for studio, label, genre, franchise, partner, and status. Any unreleased film can move forward or back, hold without a date, or return to the calendar. Marketing spend, trailer views, contracts, franchise tags, and subsidiary labels stay with the film. If a new date or hold conflicts with a signed distribution agreement, the calendar names the conflict and lets the studio accept the consequences, switch to another eligible agreement, or renegotiate. Released films keep their original opening; later theatrical runs still use re-releases. Linked roadmap dates and announcements flow into the film plan, including convention reveals. Production alerts flag unfinished films four weeks ahead and on the target week. Only booking distribution in Marketing enables an opening. Moving a confirmed booking updates its countdown and forecast without buying distribution twice.

Ordinary campaign spots move with the booking. Fixed event spots keep their date. Moving an opening ahead of a fixed event converts that spot to opening-week TV advertising at the existing spend. The Sandbox film editor retains strict validation of shifted event dates. Use **Move booking** for the flexible path.

## Simulation and storage

- `agreements.js` stores offer terms and numbered reservations in the save. Film contracts point back to the agreement for settlement. Existing three-picture options and locked fees remain intact. Migration initializes only the missing agreement collection. Rival agreements use the existing crew scheduler and fee accounting with a shorter record of remaining pictures, negotiated fee, affiliation and option.
- `windows.js` centralizes target lookup, booking changes and monthly demand. Month is the integer part of week-of-year times 12 divided by 52. A 70/30 genre blend is mixed with family audience and optional theme weights. The demand estimate combines a 40% domestic component with a more moderate international component. Holiday peaks replace lower domestic factors. The model affects ticket demand and retention. It does not change reviews or awards eligibility.
- Comparison ranges use 55–145% of the modeled opening. Uncast projects assume midrange talent, a wide release and $500k marketing. Forecasts consume no random draws. Theatrical competition accounts for genre, audience, shared franchise, marketing, production scale and recent grosses. Planned films affect forecasts only. Rivals can reconsider a date after public competition appears. Disable seasonal and competition effects independently in Sandbox.

Run `node --test scripts/contracts.test.mjs` and `node scripts/contracts-smoke.mjs http://localhost:3000` against a served export. Set CHROMIUM_PATH when using system Chromium.
