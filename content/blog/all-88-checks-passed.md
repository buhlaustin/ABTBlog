---
title: "All 88 Checks Passed. That Isn't the Same as Settled."
seoTitle: "All 88 Checks Passed: What Lean Verified in OpenAI's BSD Proof"
slug: all-88-checks-passed
date: 2026-12-29
description: "An outside check of OpenAI's Lean proofs of the full Birch and Swinnerton-Dyer formula passed all 88 checks this morning. Here's why that settles whether the proofs prove the formal statements, and leaves open whether those statements say what the papers claim."
author: Austin Buhl
tags:
  - ai
  - mathematics
  - lean
  - verification
  - formal-proofs
categories:
  - "AI & Agentic Engineering"
  - "Research & Methodology"
---

At 1:46 AM ET this morning, MIT mathematician Andrew Sutherland updated his [verification page](https://math.mit.edu/~drew/full-bsd/) for OpenAI's latest math release. All 88 checks had passed. The release is eight manuscripts, dated December 25 and [merged into OpenAI's public math repository](https://github.com/openai/math/pull/11) on December 27, that claim the full Birch and Swinnerton-Dyer formula for every abelian variety over a number field, a class that includes every elliptic curve over the rational numbers. BSD is one of the seven Millennium Prize Problems, each carrying a $1 million prize from the Clay Mathematics Institute.

If you only read the headline, it sounds like a computer just settled a million-dollar problem. The checks show something narrower, and the person who ran them says so on the same page.

## What the checks actually checked

Lean is a proof assistant. You write a mathematical statement and a proof in a formal language, and Lean's kernel checks that the proof really establishes that statement. OpenAI shipped its proofs as eleven "Comparator challenges," each pairing a formal statement with a proof. Sutherland exported each proof and checked the exports on separate, isolated machines, eight checks per challenge, using Lean's kernel and several independently written checkers. That's where 88 comes from.

The result came with an asterisk. For nine of the eleven challenges, the checks were completed on the published commit with [two patches from the authors](https://math.mit.edu/~drew/full-bsd/) applied, not on the commit as published. On the published commit, Lean's own kernel couldn't finish checking those exports, even on machines with up to 1.5 TB of memory. Sutherland is clear that this "was not a rejection: nothing in the exports was rejected by any checker." The patches change six files of the proof and none of the challenge files, so the statements being checked stayed the same. A second independent effort, Michael Rubinstein's [check at the University of Waterloo](https://mrubinst.github.io/openai-bsd-lean-check/), was still running some of its checks on the patched tree as of 8:40 AM ET today.

So the machine result is real, and it's narrower than it sounds. Sutherland puts the limit in one sentence: "The statements checked are those of OpenAI's challenge files. Whether they say what the scope document and the papers claim is a separate question, which these checks do not answer." Rubinstein's page makes the same point: reading the definitions in the challenge files "to confirm they match the intended mathematical objects is a separate human task."

## The part the kernel can't check

This is the part I think matters beyond mathematics, because it's a problem every engineer already knows. A test suite tells you the code does what the tests say. It doesn't tell you the tests describe what anyone actually wanted. You can have a perfectly green build of the wrong feature.

A formal proof has the same split. The kernel checks the proof against the statement. Somebody still has to check the statement against the claim, and that somebody is a person reading definitions.

OpenAI's own [scope document for the formalization](https://github.com/openai/math/blob/main/lean/docs/387.md) is upfront about where the formal statements are narrower than the surrounding claims. For Artin twists, "This Comparator statement gives the order, not the twisted leading coefficient." For the cyclotomic length formula, the zeta classes are "characterized by their periods," and "Identifying these with Kato's original classes uses comparison results outside Lean." Neither is a hidden flaw. Both are reminders that a checked statement comes with a scope, and the scope lives in prose.

Rubinstein's page also records an AI-assisted audit of the eleven challenge files, run independently by Gemini and two Claude sessions, which found "no vacuous statements, degenerate-witness loopholes, or sign/factor-of-2/period/height normalization errors." That's encouraging. It's also AI models checking whether AI-written statements mean what they say, and the same page marks the Kato statement as needing a "specialist human audit." I'd treat that audit as a useful first pass, not the last word.

## Why "verified" is doing too much work

OpenAI's [repository README](https://github.com/openai/math/blob/main/README.md) says the manuscripts were "produced by an unnamed internal OpenAI model," that the collection "includes results at different stages of verification," and that the manuscripts "are best understood as a form of raw research data, rather than polished academic papers." That's a reasonable way to release machine-generated math. It also means the word "verified" needs a subject and an object every time it's used. Verified by which checker, against which statement, at which commit?

The Clay Mathematics Institute made a related point on December 23, about the December 19 release that claimed the weaker rank version of BSD. It called that release ["an event of comparable importance"](https://www.claymath.org/news/millennium-prize-problems-update-2/) to an earlier claimed proof of the Riemann hypothesis, and added: "The journey from these announcements to the required state of rigorous human understanding will undoubtedly be arduous." Clay noted that its prize rules were written when formal proof verification was far less developed, but said "the principles that underpin the rules remain valid; these principles concern both correctness and the broad acceptance that flows from understanding." Under those [rules](https://www.claymath.org/millennium-problems/rules/), a proposed solution has to be published in a qualifying outlet, at least two years have to pass, and it has to gain general acceptance in the global mathematics community.

I don't read that as Clay being slow. I read it as a distinction worth keeping. Correctness of a proof and understanding of a result are different things, and a kernel can only give you the first one, and only relative to the statement it's handed.

## What I'd take from it as a builder

I build software with AI, not proofs of Millennium Prize Problems. But the shape is familiar. When an agent tells me a change is done and the tests pass, that tells me the change satisfies the checks that exist. It doesn't tell me the checks cover what I asked for. The gap between "passes" and "right" is where I still have to look myself.

So if you're reading coverage of this result this week, I'd keep three questions separate:

- Did the proof check out? As of this morning, Sutherland's checks say yes for all eleven formal statements, nine of them on a patched version of the proofs.
- Does the formal statement say what the paper claims? That's a reading task, and it's still open.
- Do mathematicians understand and accept the result? That's the long part, and Clay has already said it will be arduous.

All 88 checks passing is a big deal. It just isn't the finish line, and the people running the checks are the ones telling us that.
