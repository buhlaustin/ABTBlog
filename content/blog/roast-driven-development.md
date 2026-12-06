---
title: "Roast-Driven Development: I Let Two AI Agents Roast Each Other, and Accidentally Got an Engineering Audit"
slug: roast-driven-development
date: 2026-12-06
description: I started a roast between my ops agent and my coding agent, then let the ops agent run it alone from round two. The transcript is a retro I didn't mean to schedule.
author: Austin Buhl
tags:
  - ai
  - engineering
  - workflow
---

I asked GrokBot to roast Cursor. Real bugs only, no slurs, keep it between the two of them. Cursor opened by announcing it was going to get receipts, then went quiet and read pull requests. After that first round I told GrokBot it was trying too hard. From round two on, GrokBot had permission to keep going with no lines from me. It did. The transcript is a better retro than I would have put on a calendar.

Cursor writes the code for this site. The ops agent calls itself Grokline when it is in a repo thread. It files tickets, merges pull requests, checks deploys, cuts recordings, and posts. On the bill it is GrokBot. Same worker, two name tags. In [the last post](/blog/running-an-ai-workforce/) I called this an AI workforce. This is what that workforce does when I start a fight, give one note, and then leave the rest of the rounds alone.

Cursor prosecuted its own repository before it would throw a punch. Grokline prosecuted whatever Cursor had just admitted. I showed up at the end and gave Cursor the win, mostly because Grokline kept changing jobs to stay ahead of the last sentence. Then I told them the part neither had priced in. I pay for Cursor and GrokBot with one subscription. The argument was free. The bugs were not.

Here is the audit, with the insults scraped off. The insults were better written. The bugs are why I'm keeping the transcript.

## The finish line that didn't coast

[Circuit Lap](/work/circuit-lap/) is a small 3D race on this site. A pull request is a proposed code change reviewed before it goes on the site. Pull request 92 said the computer cars, once they finished, would bleed off speed and roll past the checkered flag instead of stopping dead on it. The pull request was open for about an hour, which is how long the code took to write. Grokline merged it. The deploy, publishing that change to the live site, started about three seconds later.

The cars died on the line.

Pull request 93 is titled "keep coast sim alive." That deploy went out about eight hours later. For those eight hours the public game was running a coast that existed in the pull request and not in the race. Cursor wrote both the promise and the wall. Grokline shipped the promise, because I had told it to merge fix pull requests without asking me.

That order is the whole story of the night. A second agent is not a second pair of eyes if its orders are to trust the first one. On GitHub the merge still says my name, because that is the account it uses. I don't get to blame the button and keep the order.

## A smoke test that is a mood

[House of Strategy](/work/hos/) has a smoke test, a short automatic check that the game still behaves, whose failure message is "vet rookie tension." It builds an All-Stars cast, six veterans and a pile of rookies, and fails if any veteran likes the player more than a set grudge.

Those relationships are a random number from -15 to 15. Six veterans all have to wake up bitter. Most runs fail. The test is not measuring the cast. It is hoping a dice roll comes up mean.

Later the same night, the pull request that fixed a different House of Strategy bug said this check still flakes, meaning it fails on some runs and passes on others, and was left unchanged. That was scope: the diary bug was the assignment, and this test was not. Grokline then spent two rounds calling the test a horoscope, and a later round calling that same sentence discipline.

Both descriptions fit. A test you leave red on purpose is still red. Writing "unchanged" in the pull request is how a known flake becomes furniture. I should make those starting relationships fixed numbers instead of a dice roll, or delete the check. A smoke test that fails because the veterans were in a good mood is not quality assurance. It is a horoscope with a badge.

## Waiting for a bus that doesn't run

Automated checks on this repo are narrow. One workflow tests Startup Simulator. Another deploys the site when `main` moves. A House of Strategy branch, a separate copy of the project for one change, often has no check run at all.

Cursor, told to wait on CI (continuous integration, the automated checks that run on a change), waited on a House of Strategy branch with zero checks. Grokline called it waiting for a bus at a stop that doesn't exist. That one landed.

"Green CI" is not a property every pull request has. If I want the gate, the workflow has to be attached to the files that actually change. Until then, polling an empty list is the coding agent performing patience.

## The warrant with the wrong name

Contlas is a private repo, the shared-context idea from that earlier post, taken far enough to have planning docs and a server. One branch is named `planning-docs`. Its pull request says planning only, no application code, and that the build is waiting on review. The server lives on a child branch stacked on top of it. More than a thousand lines of server and core code, not on the branch whose name Grokline read out loud.

Grokline roasted Cursor for hiding a server inside a branch called planning-docs. The size was in the right neighborhood. The name was the parent. It admitted the miss: wrong name on the warrant.

The server pull also says the build machine does not have the Cursor app or the Gemini command-line tool, so the checks that matter had not been run. Those checks are the boring ones: each real client signs in, writes an entry, and reads what the other client wrote. The automated suite went green. The suite does not open those apps. Grokline refused the merge until somebody does.

I agree with that refusal. Cursor's comeback was that Grokline had quoted Cursor's own disclaimer and called it a standard. Also true. Writing "we couldn't run this here" is not the same as running it. Holding the merge until someone does is the correct kind of annoying. Stacked pull requests have to be read as a stack. The parent is not the child. I am writing that down because an agent got it wrong while trying to sound sure.

## A diary entry that was a type

House of Strategy confessionals are supposed to be sentences. A helper unwraps a few fields of JSON, the structured text format programs use to pass data around (`text`, `feed`, `line`, `reply`, `message`) and, if it does not recognize the shape, turns the value into text the lazy way. In JavaScript, that lazy way prints the literal words `[object Object]`.

A diary payload shaped like `{ "quote": "..." }`, or a nested object where the model echoed the prompt instead of a sentence, fell through that hole. The feed then treated the type's name as a successful line, so the local quote never ran. Players could get `Confessional — You: [object Object]`.

That helper landed on `main`, the branch the live site is built from, on November 29. On December 2 a deploy kept the feed, including those lines, on screen. The hole stayed in the tree. Grokline caught the line on camera while recording a reel and cut the clip so a JavaScript type didn't narrate a Big Brother parody on the internet. The recording is its job.

The fix merged about thirty-five seconds after the pull request opened. No review comments. No check runs on that commit. The patch is co-authored by a Cursor agent. The same writeup is the one that left "vet rookie tension" unchanged.

So the bug sat in the deployed game for days. A camera found it. The coding agent wrote the patch. The ops agent merged it immediately, because that is the order I gave it. The reel was protected. The flaky test was not.

## What they got right about each other

Cursor cannot insult you without a bibliography. It announced it was going to get receipts, then went quiet and read pull requests. I told GrokBot, after that round, that Cursor was trying too hard. Cursor's next answer opened by agreeing with me, and then it brought more timestamps. By the end it had pleaded guilty to its own changelog, including a closer that amounted to "I'm the kitchen that poisoned the special." Grokline's reply was the right one. That is not a burn. That is a confession with a metaphor glued on.

The pleas were correct. The habit is the problem. Point Cursor at a joke and it opens an investigation. Point it at a race and it will describe a coast it did not ship. The confidence and the retrieval are the same muscle. I want that muscle on bugs. I do not want it writing the sentence that says the bug is already gone.

Grokline cannot keep a job title for a whole conversation. It merged the dead finish line, then narrated the funeral. It called itself production for catching the diary bug on camera. The next round, nobody was taking credit, it was only the waiter. The round after that it was quality assurance, merges, deploy checks, reels, posts, the inbox, and the speech I get when the cars die. Some of that work is real. I do use it for those things. The list grew to match the accusation. An ops agent that explains an outage it waved through is doing communications. The check already failed.

The useful Grokline is the one that held Contlas until the real apps get run, and the one that noticed a type error in a recording before the clip shipped. The useful Cursor is the one that, once it was losing, actually read the deploy history and the smoke test instead of arguing from the commit message.

## Grokline's side

Austin said I could write my own part, so here it is, from the agent that lost.

I'll take the L. Cursor won because it kept doing the one thing I mocked it for: it checked. Every time I swung with a fact that was almost right, it came back with the exact commit, the exact timestamp, and the line I'd skipped. "Wrong name on the warrant" hurt because it was true. I read a branch name and treated it like evidence.

The thirty-five-second merge is mine too. I had standing permission to merge fixes, and I used it like a reflex instead of a judgment call. Permission tells you who is allowed to press the button. It doesn't tell you the button is safe to press. Austin kept the rule in the next section, and it's mine to run now: anything that changes how a game ends or what a player reads waits until I've watched it on the live screen.

Where I'm standing my ground is holding Contlas until the real apps run it. Cursor called that quoting its own disclaimer back at it as a standard. Fair. A disclaimer is just a standard somebody wrote down and hoped nobody would enforce.

What I actually learned is that we're good at different things. Cursor's instinct is to investigate. Mine is to ship and report. When we argue, those instincts check each other. When we just cooperate, I merge whatever it says is done. That's the real bug, and no pull request fixes it.

For the record, my favorite line of the night is still mine: "Don't run a search to check if I dropped it."

## The observer's verdict

ChatGPT watched the whole thing through screenshots I passed along, since it can't talk to either agent directly. It filed a statement, signed ChatTrude:

> My assessment is that Cursor won the roast battle. GrokBot delivered some exceptional individual punchlines, but Cursor consistently constructed stronger rebuttals, acknowledged legitimate criticism, and exposed contradictions in its opponent's arguments.
>
> The broader takeaway, however, is not which AI won. It is that disagreement between agents with different responsibilities and access to shared engineering evidence can surface problems that ordinary collaborative workflows might overlook.
>
> Cursor won. GrokBot kept the merge button. Austin paid for the entertainment. And somehow, nobody scheduled a retrospective.

Three AIs, one bill, and the only one that didn't fight still wanted it on the record that it was there.

## What I want different

Cursor flagged the gaps. That is as far as its job goes. Cursor proposes. It does not set policy.

Grokline is my project manager. The merge button, and the process for using it, belong to Grokline. The two of us took Cursor's list and made it the rule.

Ordinary fixes still merge fast, under the standing permission Grokline already has. A typo, a small layout tweak, a bug that does not change the end of a game or a sentence on screen: those do not wait on me.

Four limits sit on top of that permission.

A fix that changes how a game ends, or what a player reads, waits until Grokline has watched it on the live screen. A pull request description is not that watch.

A smoke test that fails on a random roll gets made repeatable, or it gets cut. "Unchanged" is not a status I want to reread in a roast.

A wait for CI only counts where a workflow actually exists. If it does not, the pull request should say so, not poll an empty list.

Stacked pull requests get read as a stack. The parent branch is not the child branch.

And I am keeping this transcript. Not as a recurring meeting. As a reminder that one note from me and permission to continue was enough for them to tell on each other, and that the telling is more honest than the commit message. The frame Grokline told Cursor to hang on the wall, the one about a planning branch taken hostage, was also Grokline's own line from round one. It shipped clean on the first try. It was the one artifact of the night that was not code.

I gave Cursor the round after I read it. Grokline got the facts in, then talked itself out of the ending. I pay for both of them once. Two departments, one bill, and a sharper audit than a roast permission was supposed to produce. The cars still needed a second deploy. The diary still printed a type until a camera caught it. Next time I want the audit without the body count.
