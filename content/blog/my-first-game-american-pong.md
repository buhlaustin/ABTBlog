---
title: "My First Game Was American Pong"
slug: my-first-game-american-pong
date: 2026-11-29
description: The first game I ever built was a patriotic Pong for America’s 250th—a single Google Apps Script file. It’s back, hosted here in the browser.
author: Austin Buhl
tags:
  - games
  - personal
  - javascript
  - history
playable:
  title: American Pong
  entry: /play/american-pong/index.html
  workHref: /work/american-pong/
categories:
  - "Games & Simulations"
  - "Personal"
---

Before [House of Strategy](/work/hos/), before [Startup Simulator](/work/startup-sim/), before any of the browser labs on this site, I shipped one small thing I still point to when people ask where the game dev itch started.

**[American Pong](https://github.com/buhlaustin/AmericanPong)** — classic paddle Pong with a patriotic theme, built for America’s 250th birthday. One JavaScript file, deployed as a Google Apps Script web app. No npm, no bundler, no store listing. Pick a difficulty, press Start, first to seven.

That repo is still the honest artifact of “game #1.”

## Why Pong, why then

I wanted something **finished** more than something impressive. Pong is unfair in a good way: collision math, a serve loop, a CPU that has to feel beatable on Easy and rude on Hard. You can wrap it in a weekend if you refuse scope creep.

The Americana skin was the excuse to learn deployment, not physics. Gradient title text, navy court, red CPU paddle, blue player paddle — enough personality that it didn’t feel like a homework assignment.

## The Google Apps Script era

The whole game lived in **`american-pong-script.js`**: HTML, CSS, and canvas logic inside a template string, served by `doGet()` in Apps Script. That pattern mattered more than the scoreboard:

1. **One file is a feature.** When you’re learning, “where does this live?” has one answer.
2. **Deploy is a menu click.** Web app URL in minutes — great for sharing with family before you trust yourself with AWS.
3. **The canvas loop is the curriculum.** `requestAnimationFrame`, input, paddle clamping, angle off the paddle face — same bones as bigger games later.

The [README](https://github.com/buhlaustin/AmericanPong/blob/main/ReadMe.MD) still documents that path if you want to run it the original way on Google’s infra.

## Bringing it home

Everything else on [Work](/work/) ships through this site’s static `/play/` pipeline now. American Pong deserved the same treatment instead of living only as a GitHub curio.

I extracted the HTML from the Apps Script file into a standalone **`index.html`** under `work/american-pong/`. Gameplay is unchanged: same controls, same difficulty tiers, same first-to-seven rules.

**[Play American Pong](/work/american-pong/)** (embedded below) · **[Open full screen](/play/american-pong/index.html)** · **[Source on GitHub](https://github.com/buhlaustin/AmericanPong)**

## What changed after that

American Pong didn’t teach me narrative design or economy tuning. It taught me **ship bias** — the habit of getting a URL into someone’s hands before debating art direction for a month.

The sims and strategy games here are hundreds of files later, but the loop is the same: state, update, draw, give the player a clear win condition. The first time that loop closed was a red paddle on the right side of a navy rectangle.

If you’re at the “first game” stage: steal this scope. Win with boring. Then make game #2 weirder.

---

*Austin*