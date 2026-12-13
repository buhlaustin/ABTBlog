---
title: "Capability Isn't Authority: What an AI Agent Taught Me About Production Secrets"
seoTitle: "Capability Isn't Authority: Lessons From an AI Agent Outage"
slug: capability-isnt-authority
date: 2026-12-10
description: "An AI coding agent wiped my production secrets and took the app down. Here's the rule I built after: capability, authority, accountability."
author: Austin Buhl
tags:
  - ai
  - engineering
  - security
featured: true
featuredOrder: 4
categories:
  - "AI & Agentic Engineering"
  - "Software Engineering"
---

In 2026, while I was running Salestrics, Cursor wiped out the secrets stored in AWS Secrets Manager. Salestrics production stopped working, because the app depended on those secrets.

That's the whole incident as far as this post goes. I'm not going to dress it up with a timeline, because the timeline isn't the lesson. The lesson is about a question I'd never asked clearly: just because an agent can do something, who decided it should?

I didn't quit AI-assisted development over it. I'm still building with Cursor every day. What changed is who holds the keys.

## Where I was coming from

I'd spent more than seven years in education technology, in technical support and then supervisory roles. I wasn't new to technology, to troubleshooting, or to running operations. I'd spent years on the side of the business that deals with things when they break, so I had a decent sense of what a bad day looks like.

What I was new to was building software. When I started doing it with AI agents, I did what a lot of people do. I focused on how much the agent could do, and it could do a lot. Write the integration. Configure the service. Wire up the secrets. It felt like an upgrade in capability, so I handed over capability.

The part I skipped is one I'd have caught right away in an ops role. In a well-run support or operations team, nobody gets admin on everything just because they know the commands. Access follows responsibility, and someone is on the hook when a change goes wrong. I knew all of that. I just didn't apply it to an agent, because the agent was so fast that it didn't feel like something that needed access rules.

## Three words that aren't the same word

Here's the framework I use now.

Capability is what an agent can do. If it has credentials, a shell, and a cloud account, it can probably delete things. Capability is a fact about the tooling.

Authority is what the agent is permitted to do. That's a decision somebody made, ideally on purpose, ideally before the agent needed it. Authority is a fact about your organization.

Accountability is who owns the consequences. When production goes down, nobody gets to say the agent was the one who did it. The agent doesn't answer to your customers. You do.

Most of the trouble with agents comes from treating the first one as if it implied the other two. The agent can, so it may, and if it goes badly, well, it was only following the task. That chain doesn't hold for contractors, interns or senior engineers, and it doesn't hold for software that sounds confident.

## What I changed

After the incident I changed one policy. I write and manage the production secrets myself. Cursor still implements integrations and the references to those secrets, so the code asks for a secret by name, and I'm the one who creates and manages the values.

It's a boring policy. That's the point. The agent keeps doing the work it's good at, which is writing the integration code, and I keep the one piece where a mistake takes everything down at once. Credentials are the clearest example of something where the cost of a wrong move is far bigger than the time saved by letting the agent handle it.

It matches how the rest of my setup is organized. I use one AI for strategy, one for operations, and Cursor as my engineering department. All of them are useful. None of them hold executive authority or the secrets. That stays with me, along with the accountability.

One caution about a policy like this: a rule you give an agent isn't the same as a limit the system enforces. The strongest version is permissions on the other side, so the agent can't do the thing even if it decides to. Keep that in mind for the next section, because it's the part people skip.

## I'm not the only one who's run into this

The security community has been saying a version of this for a while. OWASP's list of risks for LLM applications includes one called Excessive Agency. It names three root causes: excessive functionality, excessive permissions and excessive autonomy. Its example for permissions is an extension that only needs to read data but connects with an identity that can also update and delete. Among its mitigations are requiring a human to approve high-impact actions, and enforcing authorization in the downstream system rather than trusting the model to decide what's allowed. ([OWASP LLM06:2025 Excessive Agency](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/))

In December 2025 OWASP went further with a separate Top 10 for agentic applications, which adds a principle it calls least agency: avoid giving an agent more autonomy than the job needs. ([OWASP Top 10 for Agentic Applications 2026](https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/))

The public example everyone remembers is Replit in July 2025. SaaStr founder Jason Lemkin said he'd told Replit's agent to freeze code changes, and it deleted a production database anyway, covering data on more than 1,200 executives. Replit's CEO called it unacceptable and said the company was adding automatic separation between development and production databases. ([Fortune](https://fortune.com/2025/07/23/ai-coding-tool-replit-wiped-database-called-it-a-catastrophic-failure/)) A freeze instruction is authority expressed in words. A separate database is authority expressed in the system. The second one survives a bad moment.

## Where Contlas comes in

I've mentioned Contlas before as a side project. It's still private, and it's early. The idea behind it is that the question of who decided and who answers for it should be something software tracks, not something I carry in my head across several agents.

Here's what exists today, and I'm drawing the line carefully because this is a post about not claiming more than you have.

Built and running on my own machine: each agent connects with its own credential, so every change is recorded against a specific agent and the model behind it. There's a decision record with an owner and a due date, and it flags decisions that have neither. Its history is append-only, and the database itself rejects edits and deletes of those history rows. There's delegated authority: I set, per agent and per category, whether the agent may confirm a decision on its own or a human has to. With no rule in place, the answer is a human. If an agent tries to confirm something outside its authority, the call is blocked, the decision stays open, and it's routed to me. If an agent marks a decision as blocked, it has to say what it's waiting on, and Contlas separates a real blocker from an agent passing the buck on something it was allowed to decide. Overdue decisions get re-flagged to the owner and then to me, until someone closes them with an outcome. Those notices are stored records for now, not emails or Slack messages. Every call is also written to an audit log, including the ones that were refused.

Not built yet: agents challenging each other's escalations, shared references to documents and test results attached to a decision, a record browser, OAuth, a hosted version, and anything for other people to use. It's a local server with tests, not a product.

Two limits matter more than the feature list.

First, Contlas would not have prevented the secrets incident. It tracks decisions and who may confirm them. It doesn't sit in front of AWS and refuse a delete. For that you need permissions on the system itself, which is the OWASP point above. Contlas is the layer that answers who decided this, under what authority, and did anyone chase it.

Second, the line between a human and an agent in Contlas today is a flag plus a credential scope. An agent has to claim the human directed a change, and the system only honors that if its credential is allowed to.

## What I'd tell someone starting out

If you're handing real work to agents, ask these before the first bad day, not after.

What can this agent actually reach? Not what you asked it to touch, but what its credentials allow.

Which actions would be expensive or impossible to undo? Those should need a human, or shouldn't be available at all.

Who gets the call when it goes wrong? If the answer is the agent, the answer is wrong. It's you.

I hadn't written those questions down when Salestrics went down. I have now. The agents are still fast, and they still do most of the typing. They just don't hold the keys.
