---
title: "Before the Agent Writes Code, Decide What You’ll Test"
slug: before-the-agent-writes-code
date: 2026-12-10
description: "Give an AI coding agent one behavior you can verify before it starts changing files. Here is what that looks like in a game."
author: Austin Buhl
tags:
  - ai
  - engineering
  - workflow
featured: true
featuredOrder: 5
categories:
  - "AI & Agentic Engineering"
  - "Research & Methodology"
  - "Software Engineering"
---

In [Tuesday's post](/blog/2-36-billion-tokens-zero-lines-of-code/), I wrote about how I direct coding agents and what I look for before I merge their work. The most useful thing I can put in a brief is often the last thing I expect to do. I write down what I'll try when the pull request comes back.

Take [House of Strategy](/work/hos/), where the game moves through a series of weeks. Suppose someone reports that the week recap disappears after a reload. “Fix the recap” leaves the agent guessing about the moment the problem happens, which week to show, and how to tell whether the fix worked. Here's the brief I'd want to review against.

1. Play through the end of a week and open its recap.
2. Pick a result you can recognize, such as who went home.
3. Reload the page, return to that save, and reopen the recap. It should show the same week and the same result.
4. Advance one week and repeat. The new recap should show the new week, and the earlier recap should still show the original result.

That last step earns its place. A fix could keep the recap visible after reload by always showing the most recent result. The first pass would look good. Going back a week would expose the mistake.

## Give the agent a way to prove it

I want the pull request to tell me which save the agent used, where it reloaded, and what it saw afterward. If the agent ran a test for saving and loading but never opened the recap, I still have a specific thing to try. If it saw the recap twice but never went back to the earlier week, I know which part of the check is still open.

A screenshot of the final screen can help me read the result. For a reload bug, I also need to know what was on screen before the reload. The comparison is the evidence. That's why I'd pick one recognizable result before I touch the refresh button.

Sometimes the check reveals a decision I haven't made. Should reloading reopen the recap automatically, or should a player get back to it from the week history? Either can preserve the result. They feel different when you're playing. In the example above, returning to the save and reopening the recap is enough. If I want the game to reopen it automatically, that belongs in the brief before someone spends time building it.

## Start with the awkward step

When I have five minutes to write a brief, I start with the step most likely to make the fix fall apart. Reload after the result. Return to the earlier week. Try again from the same save. Those are cheap to write down and easy to forget when the first run looks good.

By the time a pull request comes back, I want to be able to open the game and start at step one. If I'm still deciding what I should see in step three, there's a product decision left to make.
