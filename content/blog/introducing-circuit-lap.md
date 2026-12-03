---
title: "Introducing Circuit Lap"
slug: introducing-circuit-lap
date: 2026-12-02
description: My first full 3D browser game — three laps, four karts on a night circuit, spline-based rivals, and lap timing that finally agrees with the finish line.
author: Austin Buhl
tags:
  - games
  - react
  - three.js
playable:
  title: Circuit Lap
  entry: /play/circuit-lap/index.html
  workHref: /work/circuit-lap/
---

I shipped my first game where the whole loop is 3D: [Circuit Lap](/work/circuit-lap/).

[Internet Empire](/work/internet-empire/) has a Three.js office on the side—that’s a vignette next to a tycoon UI, not something you steer. The rest of what I’ve put on this site is spreadsheets, maps, and DOM. Here the race is the scene: chase camera, track mesh, four karts from the grid to the flag.

It’s a straightforward arcade race. Three laps, four karts on the grid, neon city at night. Arrow keys or WASD to drive. No garage sim, no season mode—start lights, green flag, try to beat your rivals and your own best full-race time.

The fun part for me was not the art pass (though palm trees and street lamps at 30 fps on a laptop are their own reward). It was making laps real.

Racing games live or die on whether “lap 2” means lap 2. Early builds cheated with shortcuts: crossed a line in the wrong direction, counted a sub-second lap, or skipped a lap entirely when the spline wrapped. The fix was boring engineering—checkpoints tied to arc length on the track spline, a minimum lap time so glitchy crossings don’t count, and AI cars driven on the same rail so human and CPU share one definition of “forward.”

The rivals are not random wobble. Each has a profile: pace, braking, how hard they push in corners, how tight they like their racing line. They follow the spline with lane offsets so four cars can run together without stacking into one mesh. When you bump someone, contact resolution nudges lanes apart so the next frame doesn’t glue you together.

After the checkered flag, finishers coast off the throttle instead of slamming to zero speed—that tiny bit of polish is what makes the end of a race feel like a race instead of a sim snapping off.

Under the hood it’s Vite, React 19, and Three.js, built like the other Lab games and copied into `/play/circuit-lap/` on deploy. I capped frame rate and pixel ratio so it stays playable embedded on this site and on mid-tier phones, not just on a desktop with a discrete GPU.

There’s a hidden QA mode in the URL if you’re the kind of person who stress-tests lap logic. Everyone else can ignore it and just drive.

If a lap doesn’t increment, a rival parks on the apex forever, or your best time looks wrong after a refresh, tell me. The standings table is only trustworthy if the odometry is.

[Play Circuit Lap →](/work/circuit-lap/)