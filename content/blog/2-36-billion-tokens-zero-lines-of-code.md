---
title: "2.36 Billion Tokens, Zero Lines of Code: Inside My AI-Powered Development Operation"
seoTitle: "2.36 Billion Tokens, Zero Lines of Code"
slug: 2-36-billion-tokens-zero-lines-of-code
date: 2026-12-08
description: "I used about 2.36 billion Cursor tokens in 30 days and wrote zero lines of code. Here is what that number counts and how I direct the agents."
author: Austin Buhl
tags:
  - ai
  - engineering
  - workflow
---

From November 9 through December 8, 2026, Cursor recorded about 2.364 billion tokens on my work. Over those 30 days that is about 78.8 million tokens a day. In the same stretch I personally wrote zero lines of code.

Agents wrote every line. I scoped the work, wrote the briefs, reviewed the pull requests, and tested in a browser before I let anything merge. If a choice changed what a player, a teacher, or a user would actually hit on screen, I made the call.

That 2.364 billion is Cursor only. It leaves out ChatGPT, Gemini, and Grok. Grok runs through a Grok Bot assistant that acts as my project manager and ops lead. Those tools were in the mix all month. They sit outside this number.

I live in Knoxville. I spent more than seven years in support at Stride/K12 before I started building, and I am a nontraditional developer. I am co-founder and CEO of [ClassQuip](https://www.classquip.com). I publish [Dynasty: College Basketball](https://play.google.com/store/apps/details?id=com.dynasty.cbb) on Android through [Novux Games](https://novux.dev). The browser games on this site, and the site itself, are the rest of the lab.

## What 2.36 billion tokens actually counts

A token is a chunk of text the model reads or writes. In agentic coding, most tokens are context the model re-reads: files, diffs, logs, cached prompts, and the docs sitting in the repo. A lot of the rest is the agent reasoning. It plans a change, reads a failure, opens the file again, and takes another pass. Generated code is in the total. So is repeated context, including context the tools cache and send again. I do not have a percentage split, so I will not invent one.

Most of that context is not the chat. I write the planning and design docs, and I keep them in each repo: specs, design bibles, directives, and review notes. Agents load those docs again on every step, because that is the system I actually maintain. A large share of the token count is agents loading that documented system. I have no measurement of the share, and I am not going to guess one.

The docs are the source code. The agents compile them. I wrote zero lines of the program in this window. The pages they keep loading are the specs and notes I maintain, and every step loads them again.

An agent touching [Circuit Lap](/work/circuit-lap/) has to see the race loop, the last diff, the error, and the notes I left beside the code, or it will ship a confident fix for the wrong bug. The same pattern shows up on ClassQuip and on Dynasty. That is how a month of ordinary edits turns into billions of tokens while the code you can scroll stays modest.

## Zero lines, and I mean zero

I set one rule for the window. If I was going to publish the token number, I was going to publish my own line count beside it. The line count is zero. When an agent got stuck, I did not open the file and patch it myself. I sent the work back with a note, or I left it unmerged.

Seven years of support is a different muscle from directing several agents across several codebases. I am still building that muscle, misses included.

The public work is the part anyone can check. [Startup Simulator](/work/startup-sim/), [House of Strategy](/work/hos/), [Ground Zero](/work/ground-zero/), [Executive Email Roulette](/work/eer/), and Circuit Lap live on this site. [American Pong](https://github.com/buhlaustin/AmericanPong) was one of the first things I built with this kind of help. Dynasty is on Google Play. ClassQuip is the company. Between November 9 and December 8, agents wrote the code. I decided what "done" meant. Done meant I could point at a behavior and say I had seen it.

My [GitHub profile](https://github.com/buhlaustin) showed about 3,300 contributions in the last year on December 7, nearly all since June. A contribution is a commit, a pull request, an issue, or a review. The graph is empty from December 2025 through May 2026, then steady from June through December, well over a dozen a day. Agents I direct make those contributions through my account, which fits the zero lines. The token month sits in that run of shipped work. The pace changed sharply once this workflow was how the code went out.

## How I coordinate the agents

I keep several Cursor engineering agents working at once. One can be on a game, another on this site, another on ClassQuip. They do not share a brain. They will not notice each other unless I introduce them. I sketched the wider setup in [Running an AI Workforce](/blog/running-an-ai-workforce/). A month at this volume made my own daily job less vague.

Scoping stays short and written down. I say what is in bounds, what is out of bounds, and what working looks like when a person clicks the thing. "Make it better" is an invitation to rewrite a system I never put on the list.

Then I write a brief. The brief is the assignment: the bug or the feature, the files that matter when I know them, the behavior I expect, and the check I will use. I would rather put that time into the brief than review a solution to a problem I do not have.

Review is a pull request, a proposed change I can read before it goes live. I read the description and the diff. I watch for the agent grading its own homework, a paragraph that says fixed and never says what it ran. When a change can lie, the paragraph is a claim. The screen is the evidence.

Verification happens in the browser before the merge. I drive the karts in Circuit Lap, click through a week of House of Strategy, or pick a place on Ground Zero and read the map. A script can pass while the screen is wrong. I have merged on the script before, which is why the rules in [Roast-Driven Development](/blog/roast-driven-development/) exist: if a change alters what a person sees or how a game ends, someone watches it work first. When I need to be sure, that someone is me.

Product decisions stay mine. An agent can lay the options out. The tone of a game, the shape of a classroom flow, and whether a feature should exist are calls I keep, because speed multiplies a bad one. The same habit is what I offer other teams on the [services](/services/) page: a written scope, a review, and a check against the thing a person actually touches.

The Grok Bot assistant sits beside the engineering as project manager and ops lead. It holds the operational picture I asked it to hold: what is in flight, what is stuck, and the chores I already defined. I still use ChatGPT and Gemini. Their usage sits outside this number, and they do not merge code.

## From prompting until it works to running a workforce

Vibe coding is prompting until it works. You describe a wish, a file appears, you paste the error back, and you loop until the screen does the thing. I did a lot of that. American Pong comes from that era. It is a fine way to learn the tool. It falls over once several agents are in flight. When the chat ends, the work has no owner, nothing is written down about what may merge, and the next session starts from a half memory. A half memory is a bad spec.

Running a workforce, for me, means four boring objects in place of that loop.

1. An owner for each piece of work. An agent can hold the task. A human answers for it. The human is me.
2. Merge rules. Small fixes can move. Anything that changes what a person sees or how a game ends waits until someone has seen it work.
3. Verification. A browser pass, or a plain note that the browser pass has not happened and the change is still waiting.
4. Reports. What shipped, what is blocked, and which decisions are still open, in sentences. The diff can come along as the attachment.

The models are the same. The operation is harder to fool, me included, because that old loop had already missed real deadlines.

## The misses that turned into Contlas

Context splits across tools. Cursor knows the code it just touched. ChatGPT has a strategy thread. Gemini has a document. The Grok Bot assistant has the task list. I am the cable between them. I re-explain decisions that were already made, and sometimes I restate them a little wrong, because the original note is in a chat I am not looking at. A month of carrying that gap turned it into a daily tax on my attention.

Work gets duplicated. Two agents built the same thing. Each one treated the job as its own. I then had to sort out which copy was real, which files fought each other, and which finished copy to throw away. Two capable agents, with no shared picture of the assignment, will do one job twice and both sound finished.

And a decision got missed. A state RFP had a go/no-go, and the go/no-go had a deadline. The state and the agency stay out of this post. Nobody owned the decision. Agents were busy shipping. I was busy directing them. The date passed, and the call passed with it. A go/no-go is a decision a person has to make, on time, in writing. The setup could produce code all day. It had no habit for chasing a decision that never became a pull request.

That miss is why I am building Contlas.

Contlas is a tool for accountability across AI agents. A decision gets an owner and a due date, and it gets chased until it closes. I want shared context and an audit trail that agents from different vendors can use, so the reason, the owner, and the outcome live somewhere other than one product's chat log. I am building it and testing it on my own work. That is the whole deployment. The requirement is those three misses: one picture of the work, one owner per decision, and a record of what was decided and when. I will write about it again when I can describe a run from use.

## What I measure when the token number cannot

Token consumption tells me the agents were busy reading and writing. Whether the work was worth doing, whether it shipped, and whether I redid it the next day are separate questions. A bigger meter can mean a harder problem, a sloppy brief, or an agent rereading the repo because I changed my mind.

I keep score on three things.

Shipped and verified outcomes. The change reached the live site, or the build a person actually runs, and I have seen the behavior myself. A merged pull request I never opened is a rumor.

Decisions closed. The go/no-go happened on the date, with an owner, in writing, or it is still open. An owner and a due date are how I see the open ones while the date is still ahead.

Rework I avoided. The duplicate build. The fix that needed a second fix. The context I had to paste into a second tool because the first one had dropped the decision. When those shrink, the operation got better, even if the token chart still looks absurd.

I still look at the token number. 2.364 billion is real, and I read it as consumption. The results sit beside it: a game I have actually tried, a ClassQuip flow I have clicked through, a page on this site that says what I meant, and a decision with a name on it.

2.364 billion tokens. Zero lines from me. The workforce counts when a person can try the thing and it holds, and when the decisions have someone's name on them. Right now that name is mine.
