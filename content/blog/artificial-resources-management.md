---
title: "Artificial Resources Management: HR, for AI"
seoTitle: "Artificial Resources Management: HR for AI Agents"
slug: artificial-resources-management
date: 2026-12-12
description: "Most AI agent failures I've had were management failures, not model failures. Agents need the HR paperwork: a manager, a job description, reviews, and an exit."
author: Austin Buhl
tags:
  - ai
  - agents
  - management
featured: true
featuredOrder: 2
categories:
  - "AI & Agentic Engineering"
  - "Research & Methodology"
---

Every company I've ever worked with has an HR function, even the tiny ones where it's just a founder and a shared folder. It exists because people show up, get access to things, make decisions, and eventually leave, and somebody has to keep track of all of it.

I run a small AI workforce. ChatGPT is my strategy partner, Gemini handles documents, Cursor (now Grok Build) writes code, and Grokline runs project management and my socials. I described the setup in [Running an AI Workforce](/blog/running-an-ai-workforce/). What I didn't say then is that nobody was doing HR for any of them. I was the hiring manager, the IT desk, and the compliance department, mostly in my head.

I've started calling the fix artificial resources management. It's HR, for AI. Not because agents are people. They aren't, and I don't care about their feelings. It's because the boring parts of HR, the paperwork, are exactly what agents are missing.

## Most of my agent problems were management problems

When something has gone wrong with an agent, my first instinct is to blame the model. Looking back, that's almost never where the failure was.

An agent [wiped production secrets](/blog/capability-isnt-authority/) because it had access nobody had decided it should have. Two agents merged a fix that didn't work because each one trusted the other's word, which is how [Roast-Driven Development](/blog/roast-driven-development/) started. I once let several coding agents run overnight with nobody watching, and woke up to far more usage burned than the work was worth. None of those were the model being dumb. They were an employee with no manager, no job description, and no performance review.

I'm not the only one seeing this. In June 2025, [Gartner predicted](https://www.gartner.com/en/newsroom/press-releases/2025-06-25-gartner-predicts-over-40-percent-of-agentic-ai-projects-will-be-canceled-by-end-of-2027) that over 40% of agentic AI projects will be canceled by the end of 2027, citing escalating costs, unclear business value, or inadequate risk controls. Two of those three reasons are management, not intelligence.

## The paperwork agents need

Here's what I think an HR file for an agent actually contains. None of it is exotic. It's the same stuff a new hire gets in their first week.

### A manager of record

Every agent needs one named human who answers for it. Microsoft already built this into identity. In [Microsoft Entra Agent ID](https://learn.microsoft.com/en-us/entra/agent-id/agent-identities), an agent identity can have a sponsor, which records the human user or group that's accountable for the agent, so there's someone to contact if a security incident happens. That's a manager of record, written into the directory.

In my setup, that's me for everything. That's fine at four agents. It wouldn't be fine at forty, which is the point of writing it down.

### A job description with signing authority

A job description says what you do. The part people skip is what you're allowed to approve. A junior employee can draft a contract but can't sign it. Agents need the same split. Grokline can draft an email in my voice, but nothing goes out without my approval. It can merge pull requests in this site's repo under a rule I wrote, and nowhere else.

NIST is asking the same question in more formal language. A February 2026 [NCCoE concept paper](https://csrc.nist.gov/pubs/other/2026/02/05/accelerating-the-adoption-of-software-and-ai-agent/ipd) on agent identity and authorization asks how to establish least privilege for an agent when its actions aren't fully predictable, and how to handle delegation of authority in "on behalf of" scenarios. That's a job description and a signing limit, phrased for security people.

### Onboarding

A new hire who gets no onboarding spends a month guessing. A new agent spends the whole session guessing, because it starts with nothing. My agents don't share a brain. Whatever context one has, the next one doesn't, unless I write it down.

So onboarding is documentation: the rules of the repo, the voice I write in, the things that are off-limits, the decisions already made. When I've skipped it, I've paid for it in rework. When an agent asks me to re-decide something I settled an hour earlier, that's an onboarding failure, not a model failure.

### A budget and hours

Employees have budgets and shifts. Agents need both, and they need them enforced by something other than the agent's good intentions. After that overnight run, I changed the rules. One coding agent at a time, a hard spending limit set in the billing settings before anything starts, and a watchdog that checks in every fifteen minutes and wakes my ops agent if a run stalls or goes past its time cap. Monitoring isn't a budget. A budget is a limit that stops the work.

### Performance reviews

This is where Roast-Driven Development fits. Cooperative agents grade each other generously. A review only means something if the reviewer has a reason to find problems. When I told two agents to roast each other's work, they pulled real bugs out of merged pull requests. I don't claim that's a validated method. It's an experiment I'm still running. But the instinct behind it is old: nobody should be the only reviewer of their own work.

### Offboarding

This is the one almost nobody does. When an employee leaves, IT takes back the laptop and turns off the badge. When an agent finishes, its access usually just sits there. In my setup, a coding agent gets archived as soon as its pull request opens, and I confirm it actually stopped before I delete the watchdog that was watching it. I don't assume it's done because the work looks done.

## Why "agent boss" isn't enough

Microsoft's [2025 Work Trend Index](https://blogs.microsoft.com/blog/2025/04/23/the-2025-annual-work-trend-index-the-frontier-firm-is-born/) predicted that every employee would become an "agent boss," someone who builds, delegates to, and manages agents. It also said organizations will need a new metric, the human-agent ratio: how many agents a role needs, and how many humans it takes to guide them.

I agree with the direction. My worry is that "boss" makes it sound like the hard part is giving instructions. Giving instructions is the easy part. I've been doing it all year. The hard part is everything a boss relies on HR to handle: knowing who has access to what, who approved it, who reviews the work, and how to cleanly end the arrangement. A company where every manager handles that alone, in their head, doesn't have management. It has a lot of individual habits.

That's where I think this goes. Somebody in every organization running agents will end up owning artificial resources: the roster, the authority each agent holds, the reviews, the spending, and the offboarding. Right now, at most small companies, that somebody is whoever set the agent up, and nobody wrote down that they're responsible.

## What I'd do with your first agent

If you're adding an agent to a real workflow, write a one-page file before you turn it on. Name the human who answers for it. List what it can do and, separately, what it can approve. Write down the context it needs on day one. Set a spending limit that actually stops it. Decide who reviews its work, and make sure that reviewer isn't just another agent told to be helpful. Then decide what "done" looks like and how you'll take its access back.

It feels like overkill for one agent. I thought so too. It's a lot cheaper than learning each of those lines the way I did.
