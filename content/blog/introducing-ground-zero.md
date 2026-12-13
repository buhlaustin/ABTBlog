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
categories:
  - "Games & Simulations"
---

I shipped [Ground Zero](/work/ground-zero/) in late November and never wrote the post it deserves. Most of what I publish here is satire, tycoons, or inbox chaos. This one is different: a map-based tool for learning what nuclear detonation effects mean in space, not a forecast and not emergency software.

You pick a point on Earth, choose a hypothetical yield and burst type, set the wind direction and speed for the fallout shape, and watch zones for the fireball, blast, thermal radiation, ionizing radiation, and surface fallout appear on real geography. You can step through a timeline, compare two scenarios on the same map, and export a Markdown report for a classroom or your own notes.

Play it here: [Ground Zero](/work/ground-zero/)

## What it is for

Ground Zero exists because distance is the part people struggle to picture. "A 100 kt airburst" is abstract until you see how far blast damage might reach relative to a city boundary you recognize.

The app is built for geography, history, and humanitarian awareness conversations, the kind where you need a shared visual, not a panic button. In Scientific mode you can pick between two sets of scaling rules: Glasstone-style distance and yield curves, or FEMA-style planning distances. Wind direction turns the downwind fallout plume on surface bursts, and wind speed makes it longer. Airburst height presets, low, mid, and high, adjust the blast and thermal distances.

None of that makes it authoritative for real-world planning. It does not predict what would happen in a real detonation, and it is not something you should use when writing an emergency plan. The Uncertainty section in the results panel spells out what the model is approximating and what it leaves out. If you need actual planning guidance, you need agencies and local protocols, not a browser app on my blog.

## Two ways to read the same explosion

Visual mode starts from the same Glasstone-style distances and makes the rings a bit bigger (about 8 to 25 percent, depending on the effect) so the zones are easier to tell apart on the map. It's made for reading, not for quoting numbers.

Scientific mode uses the labeled formula for each effect, with no readability adjustment. The fireball grows with yield to the power of 0.4, while blast, thermal, radiation, and fallout follow the cube-root rule. A Scaling references panel lists the anchor distance at 1 kiloton and the source for each effect, and one Uncertainty section covers the model as a whole.

That split matches how I think about sensitive sims on this site: the controls stay readable, and the caveats live where you're already studying the numbers.

## Population counts that match the map

A ring that looks impressive on the map but counts people from the wrong geometry is worse than useless. It feels precise and lies.

Ground Zero asks WorldPop for counts inside the same shapes it draws, including the downwind fallout plume on surface bursts. Every visible zone with a positive radius gets a row in the population table, including radiation and surface fallout. A CIESIN population density layer and OpenStreetMap map tiles sit underneath, Nominatim powers the place search, and Overpass supplies the nearby places shown for context. The map's attribution control credits the tile and density sources, and exported reports include the population data credit when counts are available.

## Why the build pipeline cares about this one

I'm running several browser labs out of one Next.js repo. When you merge to main, a setup step called prebuild runs before the site is compiled. For Ground Zero it first type-checks the code (making sure the TypeScript is valid) and builds the app with Vite (the tool that packages it for the browser). Then it runs a test simulation and checks the results against a saved list of expected distances in work/ground-zero/scripts/golden-radii.json, within 30 meters. Finally it copies the built app to /play/ground-zero/.

Vite gives each built file a name that includes a fingerprint of its contents, so when the code changes, browsers fetch the new file instead of reusing an old copy. That matters more than it sounds. It's the difference between "we fixed the fallout math" and "my phone still loads last Tuesday's JavaScript." After [a weekend where agents roasted each other over broken deploy stories](/blog/roast-driven-development/), I'm especially allergic to shipping math fixes that never reach players.

The golden radii check proves consistency, not accuracy. It confirms the app gives the same answers from one build to the next, but it can't tell you whether the physics is right. Accuracy rests on the published scaling sources behind the formulas and the uncertainty they state.

Ground Zero is one of the reasons the smoke tests grew teeth. A tycoon with a broken button is embarrassing. A map sim with drifting radii teaches the wrong lesson.

## What I'd like from you

Try a place you know. Flip Visual vs Scientific. Export a Markdown report and see if the copy matches what you saw on screen. If a ring looks wrong, a search pin lands in the ocean, or the timeline does something surprising, tell me. That's how the golden file and the UI stay honest.

I'll keep posting lighter games and engineering rants. Ground Zero is the serious corner of the lab: same static hosting and the same "click a link, no install" delivery, but a subject that demands respect in the product and in the prose.

[Open Ground Zero →](/work/ground-zero/)

---

*Austin*
