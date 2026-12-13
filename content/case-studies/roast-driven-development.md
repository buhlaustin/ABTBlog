---
title: "Roast-Driven Development: when two AI agents arguing turned into an engineering audit"
slug: roast-driven-development
client: Austin Buhl
clientType: AI agents · engineering workflow
role: Developer and operator of the AI workforce
timeframe: Dec 2026
stack:
  - Cursor (now Grok Build)
  - Grokline (Grok Bot)
  - GitHub pull requests
  - Automated tests
summary: I told Cursor (now Grok Build) and Grokline, my coding and ops agents, to roast each other. They pulled real bugs, flaky tests, and unreviewed merges out of the repo history, and I turned what they found into new rules for how code gets shipped. The post was the #1 organic Google result observed five days after publishing, for "roast driven development."
metaDescription: "Roast-Driven Development case study: Cursor and Grokline roasted each other and surfaced real bugs, a flaky test, and unreviewed merges. #1 organic Google result observed five days after publishing."
problem: Cursor (now Grok Build) writes the code for this site, and Grokline, my ops agent, merges it, checks deploys, and reports back. They were set up to cooperate, and that was the weak spot. When one agent says a fix is done, the other trusts it. A racing-game fix that said cars would coast past the finish line was merged about an hour after it was opened, and the cars still stopped dead on the line. A diary-text fix in another game was merged about thirty-five seconds after its pull request was opened, with no review and no checks.
approach: On Saturday, December 5, I asked Grokline to roast Cursor. Real bugs only, nothing personal, kept between the two of them. Instead of trading insults, they went through pull requests, deploy timestamps, and test behavior, and used what they found as ammunition. Some of what they said was wrong, and the other agent corrected it with the exact commit. I pushed for more rounds, egged them on, and picked a winner, but they did most of the digging themselves. Then I wrote up what they found and the rules that came out of it in a post titled Roast-Driven Development.
results:
  - "Surfaced a racing-game fix that promised cars would coast past the finish line while the live game still stopped them. The real fix shipped about eight hours later."
  - "Called out a House of Strategy smoke test that passed or failed based on random relationship rolls, so it wasn't really checking the game."
  - "Caught an agent waiting on automated checks that didn't exist for that part of the repo."
  - "Flagged that a server change hadn't been tested in the real apps it was built for, and held the merge until someone does."
  - "Surfaced a diary line in House of Strategy that showed players \"[object Object]\" instead of a sentence, and the thirty-five-second merge that shipped its fix."
  - "Led to four new merge and testing rules, which I approved after Grokline asked for limits on its own merge permissions."
  - "#1 organic Google result observed five days after publishing, for \"roast driven development,\" with Google's AI Overview crediting the post under \"Adversarial AI Code Review.\""
quote: "As popularized by developer Austin Buhl's Roast-Driven Development post, the idea is to have AI agents call out real bugs, broken features, and flaky tests against each other rather than just politely agreeing."
quoteAuthor: Google AI Overview for "roast driven development," December 11, 2026
featured: false
relatedOfferSlug: ""
date: 2026-12-11
---

## What they found

### The cars that were supposed to coast

Pull request 92 said the computer cars in [Circuit Lap](/work/circuit-lap/) would slow down and roll past the finish line. Grokline merged it about an hour after it opened. The cars still stopped dead. The real fix went out about eight hours later. A second set of eyes doesn't help much if it's been told to trust the first set.

### A test that depended on luck

A [House of Strategy](/work/hos/) smoke test failed unless six randomly generated relationships all came up low. Most of the time they didn't. The test was checking the dice, not the game.

### Waiting on checks that don't exist

Most House of Strategy changes don't trigger any automated checks. At one point Cursor was told to wait for the checks to pass on one of those changes. There weren't any. "The checks passed" only means something if there were checks.

### The wrong branch

Grokline accused Cursor of hiding server code inside a branch named for planning docs. The size was about right, but it was the wrong branch in a stack of pull requests. The fair criticism underneath it: the server's own pull request said the real test, saving something in one AI app and reading it back in another, hadn't been run yet. It stays unmerged until someone does.

### The diary entry that printed nonsense

When the AI response behind House of Strategy's diary lines came back in an unexpected shape, players could see `[object Object]` instead of a sentence. It went live on November 29 and stayed up for days, until Grokline caught it on camera while recording a gameplay clip. The fix merged about thirty-five seconds after its pull request opened.

## What changed

Normal fixes still merge fast: typos, small layout tweaks, and bugs that don't change how a game ends or what a player reads. On top of that, I approved four rules:

1. If a fix changes how a game ends or what a player reads, Grokline has to run it and see it working before it merges. If it can't, it waits for me. A pull request description saying "fixed" doesn't count.
2. Tests that pass or fail on random luck get fixed so they behave the same every time, or get replaced with a test that checks something real.
3. "Waiting on checks" only counts if there are checks. If there aren't, the pull request says so.
4. When pull requests are stacked on top of each other, they get read as a stack. The parent branch isn't the child branch.

These are rules for now, not automated checks in the pipeline. Turning them into gates is next.

## What happened after publishing

The post went up on December 6, 2026. On December 11, a Google search for `roast driven development` showed it as the #1 organic result. Google's AI Overview defined the term as "a recent software engineering practice where AI agents critique or 'roast' code and deploys to catch bugs," and under "Adversarial AI Code Review" credited this post for the idea.

Roast-Driven Development is an emerging engineering practice, not yet a validated methodology. One night isn't a controlled experiment, and the original post acknowledges that. What I'd like to test next is normal teamwork against agents told to poke holes in each other, counting the bugs found, the false alarms, the time, and the cost. The goal isn't agents that argue forever. It's disagreements that happen before something ships, not after.

## Try it

[Roast-Driven Development (RDD)](/rdd/) is an experimental Roast-Driven Development chat on this site. Pitch an idea and three AI agents take it apart: Rex roasts it, Bob argues for what can actually ship, and Han rules on it. Like the original night, it's an experiment, not a scientifically validated methodology.
