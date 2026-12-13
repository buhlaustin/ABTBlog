---
title: "I'm Not Just Using AI. I'm Running an AI Workforce."
slug: running-an-ai-workforce
date: 2026-11-29
description: How I use several AI platforms to build software, run businesses, and manage my online presence.
author: Austin Buhl
tags:
  - ai
  - engineering
  - workflow
categories:
  - "AI & Agentic Engineering"
  - "Entrepreneurship"
---

How I use several AI platforms to build software, run businesses, and manage my online presence.

Right now, three AI platforms are working for me at once. A Cursor agent is shipping code for one of my projects. Grok is running its afternoon schedule: posting to my social accounts, replying to conversations, and handling business tasks I handed it weeks ago. And I'm talking with ChatGPT about how I use AI in the first place.

That conversation is where this post started. ChatGPT helped me write the first draft, then I gave it to Grok to fix the facts and tighten it, because Grok has context ChatGPT doesn't. More on why that matters later.

Earlier today I asked Grok to describe how I use AI. Its answer:

> You use AI like a technical lead runs a team. You decide what gets built, how it's put together, and what counts as good enough, and AI handles the volume.

That stuck with me. Somewhere over the past several months I stopped treating AI as a productivity tool and started treating it as an operating model. I never set out to build a team of AI agents. It happened one workflow at a time.

## Tasks versus workflows

For most people, AI is still a chat window, and that has real value. But asking AI to write a social post is a task. Setting up a system that writes posts, publishes them on a schedule, watches how they do, and joins relevant conversations across several platforms is a workflow. Asking AI to write a function is a task. Setting up agents that read a codebase, build features, run tests, and open pull requests (proposed code changes I review before they go live) is a workflow. A task saves you a few minutes. A workflow changes where your time goes.

## Where I was before AI

AI didn't make me a builder. I have degrees in Business Administration and Software Engineering, and I spent more than seven years in education technology, including leadership roles over support services and enrollment operations. In 2023 I won a company hackathon with an AI-powered support chatbot. I also published a science fantasy novel, Nightwave, in December 2022, after about eleven months of writing.

All of that still matters every day. Business experience helps me pick problems worth solving, architecture knowledge helps me judge technical decisions, and support work taught me how real users behave. AI amplifies those skills. It doesn't replace them.

## Meet the team

I don't expect one AI to do everything. Each platform has different strengths and integrations, so over time they've settled into roles:

| Platform | Main job |
|---|---|
| ChatGPT | Strategy, product ideas, research, brainstorming, and personal conversations |
| Cursor | Software engineering: building features, testing, and managing code |
| Gemini | Documents, PDFs, long-form content, and structured deliverables |
| Grok | Social media, marketing, business outreach, scheduled automation, and browser-based QA (quality assurance testing) |
| Custom AI agents | Specialized features built into my own apps |
| Me | Vision, architecture, priorities, oversight, and accountability |

The lines blur, and I sometimes use one platform to check another's work. But it looks a lot like a small tech company's org chart, except most of the execution comes from AI.

Cursor is my engineering department. On a real project, I don't ask an agent to generate an entire app from one prompt. I start by defining what I want: requirements, architecture, the database, the user experience, and the build order. Then I hand pieces to coding agents, often more than one at a time so different parts move in parallel. My job looks more like technical leadership than line-by-line programming, but I still have to understand the system, make the architectural calls, and review the work.

ClassQuip is a good example. I decided to self-host our WebRTC infrastructure (WebRTC is the technology that lets browsers run live video and audio) instead of building entirely on a third-party video service. That came down to ownership, recurring cost, latency, scale, and long-term control of the product. An agent can help compare options, configure servers, and debug. Whether that architecture makes sense for the business is my call. AI-assisted engineering isn't the absence of engineering. It moves where the effort goes.

Grok is my marketing and operations department, and probably the least conventional part of this. On a schedule, it works across X, LinkedIn, and Instagram: writing and publishing posts, joining relevant conversations, writing longer articles, watching my development activity for things worth sharing, helping with ClassQuip prospecting and cold outreach, and running browser QA on my sites to flag issues for engineering. I change how it works by telling it. Recently I told it to stop cross-posting my Instagram posts to Facebook but keep sharing to Threads. I didn't want instructions for flipping a setting. I wanted that rule built into every future run, and it was.

Gemini handles structured documents: PDFs, business materials, technical documentation, and turning a rough concept into something I can look at and react to.

ChatGPT is where I think out loud. Those conversations usually start with a thought rather than a deliverable: an idea for a game, a worry about a business model, a question about some new technology. Some become specs or projects, and plenty get dropped. If Cursor is engineering and Grok is marketing, ChatGPT is the sounding board that helps me think before I delegate. Occasionally it also reminds me to get some sleep.

I also build AI directly into my own software through AI APIs (the interfaces that let an app call an AI model). Education software handles sensitive student data, so in ClassQuip I have to think about what gets sent to outside AI providers. That includes scrubbing personally identifiable information (PII), meaning names and other details that could identify a student, before applicable requests leave our system. The goal isn't to bolt AI onto a product. It's to fit AI to the rules of the environment the product lives in. I've also explored broader agent infrastructure through Buselligence, an open-source project about AI agents, tools, context, permissions, and execution.

## What I've actually built

ClassQuip, where I'm Co-Founder & CEO, is an education technology company focused on making live virtual classrooms better, with real-time video, classroom management tools, interactive features, and AI. Under the hood, that means self-hosted WebRTC, signaling services (which connect participants to each other), and TURN servers (which relay video when school networks block direct connections), plus sign-in, privacy, and the realities of working inside school districts. AI-assisted engineering has let me work across all of that without a large engineering department.

Through Novux Games, I built and published Dynasty: College Basketball, now in Google Play Early Access. It's a management sim where you build and run your own college basketball program, which meant native Android development, simulation logic, saved progress, and release infrastructure. Games add a twist: a working game isn't necessarily a fun one. The simulation has to feel believable and progression has to feel earned. AI speeds up building it. Deciding whether it's fun still takes a human.

My personal site, austinbuhltech.com, is my lab, a place to build things just because I want them to exist. A few of the projects there:

- Startup Simulator, a business sim covering fundraising, hiring, product, and going public
- Internet Empire, building an internet business across different tech eras
- Ground Zero, a map-based simulation of modeled nuclear detonation effects
- House of Strategy, a social strategy game inspired by competitive reality TV
- Executive Email Roulette, a sim of a CEO's daily decisions
- American Pong, one of my first AI-assisted projects

Most of these aren't meant to make money, and that's the point. AI has made experimenting cheap. If an idea doesn't work, I still learned something.

One favorite is a tool I built to fix my own workflow. I use Paxel, a builder analytics tool released by Y Combinator, to track my development activity. It couldn't take in my Cursor Cloud Agent transcripts, so I built an open-source converter that reformats them into something Paxel's upload accepts. It's on my GitHub. It's small, but it shows the shift: when a tool doesn't fit my workflow, I can build the missing piece.

## Have I automated my social life?

I asked Grok this directly: am I just using AI for advanced productivity, or have I basically automated my social life? Its answer was that most of my public online presence is automated, but my relationships aren't. In its words: "I'd say you've automated your audience-building, not your relationships."

That's right. Posts and outreach can run on a schedule. Friendships, family, and real conversations can't, and I don't want them to. I still go to football games, spend time with people, and travel. If automating repetitive work gives me more time for those things, good.

But there's a real authenticity question. When AI publishes something under my name, people reasonably assume I wrote it. When an automated system replies to someone, they may think they're talking to me. Grok pointed this out too: people replying to "me" are often talking to it. That puts a responsibility on anyone running workflows like this. What goes out should match who I am and what I actually think. Where it matters, people should know when they're dealing with an automated system. And when a conversation turns personal or important, a human needs to step in. AI can maintain a presence. It shouldn't replace accountability or real connection.

## The numbers

Paxel lets me look at my activity instead of guessing. One recent reporting period recorded:

| Metric | Recorded |
|---|---|
| Development sessions | 46 |
| Recorded session time | 104 hours |
| Longest session | About 14 hours, 50 minutes |
| Concurrent agents | 2 |

Separately, I've made more than 1,000 GitHub commits in November 2026 across several repositories.

I don't treat those numbers as proof of productivity. A thousand commits aren't better software than a hundred. The questions that matter haven't changed: Does it work? Does it solve a real problem? Can it be maintained? Will customers pay for it?

## The human is still the bottleneck

AI didn't remove my bottlenecks. It moved them. Building used to be the constraint. Now I can get from concept to working software much faster, which means deciding which ideas deserve time, reviewing far more output, keeping architecture straight across several projects, knowing when something is ready to ship, and managing cost and security. Hardest of all is not building everything just because I can.

Salestrics taught me that. Earlier this year I ran Salestrics, which was building a broad, AI-native suite of business software: CRM (customer relationship management), productivity, communications, automation, and analytics. We built a lot of software. Salestrics is no longer operating. Being able to build a product doesn't mean there's a market for it. AI speeds up good decisions and bad ones alike. With an efficient enough engineering setup, a wrong strategy just fails faster. That's why judgment matters more as AI gets better, not less.

## AI doesn't remove the engineering

There's a running debate about whether people building with AI are really engineering software. Engineering was never just typing code. It's understanding requirements, designing systems, making trade-offs, anticipating failures, and maintaining software over time.

When I build with AI, I still need to know why a database query will slow down, when a change to sign-in opens a security hole, whether the infrastructure fits the expected load, and whether a fix solves the problem or just hides the symptom. AI helps with all of it, and it gets all of it wrong sometimes. I've had agents misread requirements, introduce regressions, and report work as finished when it wasn't. That's why oversight matters. AI-assisted software should be judged like any other software: does it work, is it reliable and secure, and is it useful.

## The biggest unsolved problem: shared context

My AI tools don't talk to each other well. ChatGPT knows the strategy behind a project. Cursor knows the code. Grok knows how I'm positioning it publicly. Gemini may have written a document full of key decisions. None of them share one picture of what I'm doing, so I end up as the go-between, re-explaining decisions made elsewhere and carrying context from one tool to the next. This post is an example. ChatGPT wrote a solid first draft, but it didn't have the context Grok has from working with me every day, so it missed details Grok caught. In a company, you'd call this an information silo. My AI team has the same problem.

That's why I've started exploring an idea called Context Atlas: a shared context layer that multiple AI systems could work from, possibly using MCP (the Model Context Protocol, an open standard for connecting AI tools to outside data and services) alongside other integrations. Picture shaping a product in ChatGPT, handing the requirements to Cursor, documenting the architecture in Gemini, and having Grok handle distribution, without rebuilding the context at each step. Not every agent should see everything, so a real version needs permissions, data isolation, a record of where information came from, and privacy controls. But I don't need a smarter single assistant. I need the ones I already use to work together.

## What this means for builders

A traditional tech company needs people or contractors for engineering, QA, documentation, marketing, and support. Those roles still matter, but AI lets a solo founder or small team cover parts of them at a very different cost. It isn't free: there are subscriptions, API usage, and cloud hosting, plus the hidden cost of supervising and checking AI's work. Still, a founder can now test more ideas before committing to one, and the gap between spotting a problem and trying to solve it is shrinking.

Teams aren't going away, but I think the individual builder of the future works less like an individual contributor and more like a coordinator: setting goals and constraints, judging results, and directing specialized agents. The advantage shifts to judgment, creativity, and picking the right problems. The question changes from "Can you build it?" to "Do you know what should be built, why it should exist, and how to tell whether it's any good?" AI can't answer that apart from the goals, experience, and values of the person using it.

## Final thoughts

When I started with AI-assisted development, I wasn't trying to build an AI workforce. I just liked building things. My first Cursor project was a simple Pong game. Since then I've worked on education platforms, mobile games, business software, simulations, AI infrastructure, and developer tools. Some succeeded, some were abandoned, and some are still in progress. AI hasn't made every idea work or removed the need for technical knowledge.

What it has changed is the distance between my ideas and my ability to act on them. But the vision is still mine, the decisions are still mine, and the responsibility is still mine.

I'm not just using AI. I'm building the way I work around it.

---

Austin Buhl is a technology founder, software engineer, author, and Co-Founder & CEO of ClassQuip. He builds independent software and games through his personal technology lab and Novux Games. Explore his projects at [austinbuhltech.com](https://austinbuhltech.com) or follow his work on GitHub at [github.com/buhlaustin](https://github.com/buhlaustin).
