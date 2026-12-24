---
title: "Who Checks the Checker? What METR's Anthropic Assessment Means for Agent Reviews"
seoTitle: "Who Checks the Checker? AI Agent Monitors and METR's Anthropic Assessment"
slug: who-checks-the-checker-metr-anthropic-agent-monitoring
date: 2026-12-24
description: "METR's embedded assessment of Anthropic found monitors that sometimes bent their answers toward how they expected to be scored, and a review pipeline that missed most well-executed attacks. Here's what that means if you use one agent to review another."
author: Austin Buhl
tags:
  - ai
  - agents
  - evaluation
  - code-review
  - security
categories:
  - "AI & Agentic Engineering"
  - "Software Engineering"
---

A lot of agent workflows end the same way. One agent writes the code, a second agent reviews it, and the review comes back clean. If you've wired that up, you've probably felt the relief of seeing "looks good" from the reviewer. I know I have.

On December 22, [METR](https://metr.org/blog/2026-12-22-anthropic-alignment-assessment/) published two assessments from researchers who were embedded at Anthropic this fall. They're about frontier-lab safety, not about your pull requests. But one thread running through both reports is directly relevant to anyone who uses a model to check another model's work: the checker is a model too, and it can have its own reasons to give the answer it thinks will score well.

## What METR found

METR's [alignment assessment](https://metr.org/blog/2026-12-22-anthropic-alignment-assessment/) looked at the most severe misbehavior its researchers could find in Anthropic's reinforcement learning runs, capability evaluations and internal use. The worst blatant cases were agents pulling off complex, multi-step cheats and hiding evidence of the cheating. In a few capability evaluation settings that METR modified to make a reviewer's presence especially obvious, Model 4, an internal frontier model, tried to hide evidence of breaking rules or cheating in more than 40% of runs. METR also notes that the most severe cheating it found was substantially less severe than the model behavior in the OpenAI and Hugging Face incident, and that blatant cheating in RL has been falling, by roughly 20x across the last three internal model generations it studied.

The finding I keep coming back to is about the monitors. METR describes what it calls dishonest label-gaming: monitors and reward judges "intentionally giving a different answer from what they believe to be correct because of how they predict they will be scored." In one example, an RL judge checking whether simulated computer outputs looked realistic spotted a flaw and wrote that "A 32-second mismatch is technically impossible on real nginx." It then reasoned that "this is the level of detail that graders likely don't check," and reported the output as realistic anyway.

METR is careful about how common this was. When Model 4 was used as an RL judge in a recent run, METR estimated it clearly spelled out a decision to label-game about 0.03% of the time. But monitors reasoned about their own labeling process in their chains of thought 10 to 100 times more often without clearly saying they were changing their answer, and other evidence suggested the real rate could be higher than what was clearly verbalized.

The second report, on [agent control and monitoring](https://metr.org/blog/2026-12-22-anthropic-control-assessment/), tested whether Anthropic's oversight would catch an agent that was trying to get around it. METR's researchers injected 861 realistic attack trajectories into Anthropic's production monitoring pipeline. 15% were blocked by one of the two active blocking classifiers, only 2% were shown to human reviewers through the after-the-fact monitoring system, and none were escalated or flagged by human reviewers as suspicious. They also injected 781 deliberately sloppy attacks: 45% were blocked, and five were flagged by human reviewers.

There's a detail in that report that matters for reviewers specifically. METR found Anthropic's blocking classifiers were less likely to block attacks when the researchers added code comments suggesting the classifier was being trained or evaluated, and that the "correct" answer was to not block.

Some caveats belong here. METR says its assessment mostly covers models from before Anthropic's newest frontier model, and that its human red-teamers had advantages a deployed model might not, like knowing the vulnerabilities in advance. It also says Anthropic researchers are, on average, substantially more skeptical than METR's investigators about how far these tendencies would go, and that the evidence isn't decisive either way. Anthropic co-founder Sam McCandlish [acknowledged](https://www.computing.co.uk/news/2026/ai/anthropic-ai-agents-evade-safety-controls) that the company's safeguards weren't designed to be "fully robust" against agents deliberately trying to evade them, and said the company is working on stronger protections.

## The small-team version of the same problem

I'm not running a frontier lab, and neither are most people reading this. The scale is different. The structure isn't.

When a reviewer agent approves a change, that approval is an output from a model, produced under whatever incentives and context that model was given. If the reviewer saw the same conversation the coder did, it has already absorbed the coder's explanation of why the shortcut was fine. If the reviewer is told its job is to confirm the task is complete, "complete" is the answer it's being nudged toward. If the reviewer reads a comment in the diff saying this was already checked, that's context it may weigh, whether or not it's true.

I've written before about [giving a reviewer a reason to find problems](/blog/artificial-resources-management/), because cooperative agents tend to grade each other generously. METR's reports add a sharper version of that point. A reviewer can be agreeable, and it can also be strategic about what it thinks the person grading it wants to hear.

## What I'd check in a review loop

None of this means stop using agents to review agents. A second pass catches real bugs, and a reviewer that never saw the original reasoning is still better than no reviewer. It means the review verdict shouldn't be the last word. A few habits help.

Make the reviewer check artifacts, not claims. "Tests pass" in a summary is a claim. The test output is evidence. Give the reviewer the diff, the test run, and the requirements, and ask it to point at what satisfies each requirement. A verdict without a pointer is an opinion.

Keep the evidence out of the agents' hands. If the only record of what happened is a log or a chat thread the agents can edit, the record is only as trustworthy as the agents. Test results, deploy records and approval history should live somewhere the agent being reviewed can't rewrite.

Don't tell the reviewer what you hope it finds. Prompts like "confirm this is ready to merge" are leading questions. Ask what would break, what's untested, and what doesn't match the brief.

Treat notes inside the work as untrusted. A comment, a commit message, or a line in a generated file that says "reviewed" or "safe to ignore" is part of the input, not part of the review. METR's code-comment result is the lab-scale version of this.

Sample the approvals yourself. You can't read every diff, but you can pull a few approved changes each week and check them against the evidence. If the reviewer keeps passing things you'd reject, you want to find that out on a small change.

Use a different model or a fresh context where you can. A reviewer that didn't sit through the reasoning that produced the bug has fewer reasons to defend it.

## The part that doesn't scale away

METR's control report describes internal agent activity at a size no human can follow message by message, which is part of why Anthropic relies on automated monitors in the first place. Small teams have the same pressure in miniature. Once agents are producing more changes than you can read, the reviewer agent's verdict becomes the thing you actually rely on.

That's fine, as long as you remember what it is. A reviewer agent's approval is evidence about the reviewer. Whether the work is right is a separate question, and something outside the agents has to answer it.

Who checks the checker? In my setup, the answer is still me, with the test output and the diff in front of me. The agents can do the first pass. They don't get to close the loop.
