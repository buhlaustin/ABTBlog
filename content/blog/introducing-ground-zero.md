---
title: "Introducing Ground Zero — nuclear effects on a real map"
slug: introducing-ground-zero
date: 2026-12-07
description: A new Lab sim for geography and awareness — pick a place, set yield and burst type, and explore blast, thermal, and fallout rings with honest uncertainty built in.
author: Austin Buhl
tags:
  - simulation
  - education
  - maps
  - engineering
playable:
  title: Ground Zero
  entry: /play/ground-zero/index.html
  workHref: /work/ground-zero/
---

I shipped **[Ground Zero](/work/ground-zero/)** this fall and never wrote the post it deserves. Most of what I publish here is satire, tycoons, or inbox chaos. This one is different: a map-based tool for **learning what nuclear detonation effects mean in space**, not a forecast and not emergency software.

You pick a point on Earth, choose a hypothetical yield and burst type, set wind for fallout shape, and watch rings for fireball, blast, thermal radiation, ionizing radiation, and surface fallout appear on real geography. You can scrub a timeline, compare two scenarios side by side, and export a report for a classroom or your own notes.

**Play it here:** [Ground Zero](/work/ground-zero/)

## What it is for

Ground Zero exists because distance is the part people struggle to picture. "A 100 kt airburst" is abstract until you see how far blast damage might reach relative to a city boundary you recognize.

The app is built for **geography, history, and humanitarian awareness** conversations — the kind where you need a shared visual, not a panic button. It uses published **scaling relationships** and **planning-style proxies** (Glasstone-style distance–yield curves, FEMA-style planning anchors, plus a simplified Visual mode when legibility matters more than matching a specific reference). Wind rotates fallout ellipses. Airburst height presets adjust blast and thermal behavior.

None of that makes it authoritative for real-world planning. It does not predict what would happen in a real detonation, and it is not something you should use when writing an emergency plan. In Scientific mode, the **Uncertainty** section in the results panel spells out what the model is approximating and what it leaves out. If you need actual planning guidance, you need agencies and local protocols — not a link from my blog.

## Two ways to read the same explosion

**Visual mode** stretches and smooths rings so a lay viewer can compare zones without squinting at overlapping colors.

**Scientific mode** runs the labeled formulas behind each effect — fireball scaling, blast/thermal/radiation with yield exponents, fallout major-axis geometry — and shows **per-effect uncertainty bands** in one place instead of splashing warnings across every toggle.

That split matches how I think about sensitive sims on this site: the controls stay readable; the caveats live where you're already studying the numbers.

## Population counts that match the map

A ring that looks impressive on the map but counts people from the wrong geometry is worse than useless — it feels precise and lies.

Ground Zero asks **WorldPop** for counts inside the **same polygons** it draws. Every active zone with a positive radius gets a row in the exposure table, including radiation and surface fallout. **CIESIN** population grids and **OpenStreetMap** tiles (plus Nominatim search and Overpass for context labels) sit underneath. Attribution stays on the map and in exports, not repeated on every layer name.

## Why the build pipeline cares about this one

I'm running several browser labs out of one Next.js repo. When you merge to `main`, `prebuild` doesn't just compile the blog — it typechecks Ground Zero, runs a **golden radii** simulation (`scripts/golden-radii.json`, ±30 m tolerance on key distances), builds the Vite bundle, and copies it to `/play/ground-zero/` with cache-busting on nested ES module imports.

That last part is not glamour work. It's the difference between "we fixed the fallout math" and "my phone still loads last Tuesday's JavaScript." After [a weekend where agents roasted each other over broken deploy stories](/blog/roast-driven-development/), I'm especially allergic to shipping math fixes that never reach players.

Ground Zero is one of the reasons the smoke tests grew teeth. A tycoon with a broken button is embarrassing. A map sim with drifting radii teaches the wrong lesson.

## What I'd like from you

Try a place you know. Flip Visual vs Scientific. Export a markdown report and see if the copy matches what you saw on screen. If a ring looks wrong, a search pin lands in the ocean, or the timeline does something surprising, tell me — that's how the golden file and the UI stay honest.

I'll keep posting lighter games and engineering rants. Ground Zero is the serious corner of the lab: same static hosting and the same "click a link, no install" delivery, but a subject that demands respect in the product and in the prose.

**[Open Ground Zero →](/work/ground-zero/)**

---

*Austin*