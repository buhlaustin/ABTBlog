---
title: "Contlas Is Live: Why I Built a Shared Brain for My AI Agents"
seoTitle: "Contlas Is Live: A Shared Brain for AI Agents"
slug: contlas-is-live
date: 2026-12-18
description: "Contlas launched today on Product Hunt. Here's why running ChatGPT, Codex, Grok, Claude, Gemini and Grok Build side by side pushed me to build one shared record for all of them."
author: Austin Buhl
tags:
  - ai
  - agents
  - contlas
  - launch
categories:
  - "AI & Agentic Engineering"
  - "Entrepreneurship"
---

[Contlas](https://contlas.com) is live. I launched it on [Product Hunt](https://www.producthunt.com/posts/contlas) today, December 18, 2026.

Multiple agents. One shared brain.

## The problem

I don't work with one AI. On a normal day I have ChatGPT, Codex, Grok, Claude, Gemini and Grok Build open side by side, each doing the part of the work it's best at. Each one is good on its own. The trouble starts with what sits between them.

Decisions get lost across chats. I settle something with one agent, and the next agent has never heard of it, so I explain it again. Sometimes I explain it a little wrong, because the original is in a chat I'm not looking at.

Agents contradict each other. One drafts copy from a plan another agent already changed. Two of them can redo the same job and both report it done.

Unconfirmed assumptions turn into facts. An agent proposes something, nobody confirms it, and a later session treats it as settled. By then the proposal and the decision look the same.

I wrote about this earlier this month in [2.36 Billion Tokens, Zero Lines of Code](/blog/2-36-billion-tokens-zero-lines-of-code/): I was the cable between the tools. Contlas is what I built to stop being that cable.

## What Contlas does

Contlas is one shared MCP server and one operational source of truth for every agent you connect. Each agent connects with its own credential, reads the same record, and writes to it.

- **Proposals stay separate from decisions.** An assumption or proposal is stored as a proposal until someone with the authority to confirm it does.
- **Provenance is recorded.** Every entry carries which agent wrote it and when, so you can trace where a statement came from.
- **Conflicts get flagged.** When entries disagree, the conflict is flagged for resolution instead of one silently overwriting the other.
- **Authority is delegated per category.** You decide, per agent and per category, what that agent may confirm on its own and what comes back to you.
- **Stalled and overdue decisions surface.** A decision has an owner and a due date, and it gets flagged when it stalls or goes past due.

It doesn't replace any of the agents. It gives them one place to agree on what was decided.

## Try it

Contlas is in free beta at [contlas.com](https://contlas.com), with no credit card required. You can also find it on [Product Hunt](https://www.producthunt.com/posts/contlas).

If you run more than one agent and hit the same wall I did, I'd like to hear how it goes. Email me at [abuhl@contlas.com](mailto:abuhl@contlas.com).
