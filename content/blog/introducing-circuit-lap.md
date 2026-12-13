---
title: "Introducing Circuit Lap"
slug: introducing-circuit-lap
date: 2026-12-02
description: My first full 3D browser game — three laps, four karts on a night circuit, smart computer drivers, and lap timing that finally agrees with the finish line.
author: Austin Buhl
tags:
  - games
  - react
  - three.js
playable:
  title: Circuit Lap
  entry: /play/circuit-lap/index.html
  workHref: /work/circuit-lap/
categories:
  - "Games & Simulations"
---

I shipped my first game where the whole loop is 3D: [Circuit Lap](/work/circuit-lap/).

[Internet Empire](/work/internet-empire/) has a tiny 3D office on the side—that’s decoration next to the main tycoon screens, not something you steer. The rest of what I’ve put on this site is menus, maps, and click-through sims. Here the race is the scene: camera behind your kart, the track in front of you, four cars from the starting grid to the checkered flag.

It’s a straightforward arcade race. Three laps, four karts on the grid, neon city at night. Arrow keys or WASD to drive. No garage sim, no season mode—start lights, green flag, try to beat your rivals and your own best full-race time.

The fun part for me was not the art pass (though palm trees and street lamps at a steady 30 frames per second on a laptop are their own reward). It was making laps real.

Racing games live or die on whether “lap 2” means lap 2. Early builds lied: you could cross the line backward, log a one-second lap, or skip a lap when the track looped. The fix was unglamorous—split the track into checkpoints, require a sensible minimum time per lap, and make the computer cars follow the same path around the course so everyone agrees which way is forward.

The rivals are not random wobble. Each has a style: top speed, braking, how hard they push in corners, how tight they hug the line. They run in separate lanes so four cars can share the track without melting into one lump. When you bump someone, the game nudges them aside so you don’t stay stuck together.

After the checkered flag, finishers coast instead of freezing in place—that small detail is what makes the end feel like a race instead of the world turning off.

It’s built like my other browser games on this site and kept deliberately light so it still runs embedded here and on a middling phone, not only on a beefy desktop.

There’s a hidden test mode tucked in the link if you like to break lap counters. Everyone else can ignore it and just drive.

If a lap doesn’t increment, a rival parks on the apex forever, or your best time looks wrong after a refresh, tell me. The results screen only matters if the lap counter is honest.

[Play Circuit Lap →](/work/circuit-lap/)