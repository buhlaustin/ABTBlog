---
title: "Fraud Checks Don't Get a Pass on Disclosure"
seoTitle: "Claude's Hidden Device Checks: Fraud Prevention Still Needs Disclosure"
slug: fraud-checks-dont-get-a-pass-on-disclosure
date: 2027-01-02
description: "Anthropic spent the last week explaining a hidden device check in Claude Desktop and chat titles sent to a fraud vendor for two and a half years. Fighting abuse is legitimate. Doing it with code users can't see isn't."
author: Austin Buhl
tags:
  - privacy
  - security
  - ai
  - desktop-apps
  - transparency
categories:
  - "AI & Agentic Engineering"
  - "Software Engineering"
---

Over the past week, Anthropic has had to explain two privacy problems with Claude, and both of them involve the same vendor category: fraud prevention. On December 27, a developer found an undisclosed device check inside Claude Desktop. A few days later, Anthropic disclosed that it had [unintentionally sent chat, project and artifact titles to Sift](https://support.claude.com/en/articles/19350237-chat-titles-and-location-data-erroneously-shared-with-our-fraud-prevention-provider), a company it uses to detect fake accounts and fraud, and in some limited cases mobile location data too.

I don't think the lesson is that AI companies shouldn't fight fraud. People who create fake accounts in bulk and resell them are a real problem, and Anthropic says that's what it was seeing. The lesson is narrower and more useful for anyone who ships software: a fraud check is still a data collection decision, and it deserves the same disclosure as any other feature. Hiding it doesn't make it safer. It just means your users find out from someone else.

## What happened

A developer going by Wild Variable found a module called Umber Finch in the Windows version of Claude Desktop. In an offline test, it could gather 136 fields, including unique machine identifiers and the status of the computer's Windows license, and it could count keyboard and mouse activity inside the app, though not what was typed, according to [Engadget's account](https://www.engadget.com/2358950/anthropic-removes-device-fingerprinting-code-from-claude-apps/).

Anthropic's [support page](https://support.claude.com/en/articles/19289096-removing-a-fraud-prevention-test-from-claude) says the test ran in Claude Desktop from December 15 to 27 and reached fewer than 10 percent of Free, Pro, Max and Ultra accounts using the app. It didn't run on Team or Enterprise accounts. The company says it collected hashed device identifiers, hardware details, disk encryption and antivirus status, whether a VPN or proxy was in use, and region settings, and that it didn't read chats, documents or anything users typed. It also says it's deleting the data, except where it's legally required to keep it.

Then came the second module. The build Anthropic named as the fix, version 20.3155.2, still contained another device check called Glistening Summit. [AppleInsider](https://appleinsider.com/articles/26/12/31/first-claude-desktop-data-stealer-deletion-opened-the-door-for-a-second) reports that it could collect browser fingerprinting signals, including the graphics hardware a browser reports and how it renders a test image. It was disabled by default in the installed copy, and as of December 31 no public capture showed it sending data to Anthropic. It was removed from the bundled code in version 20.10192.1, dated December 29.

The Sift disclosure is the one that runs longest. Anthropic says titles went to Sift from Claude on the web and Claude Desktop, on all plans, from June 2024 to December 2026. Titles are usually short summaries Claude writes, but Anthropic notes they can quote prompts word for word. Full conversations weren't shared. Rahul Patil, who leads engineering at Anthropic, [apologized for both incidents](https://thenextweb.com/news/claude-chat-titles-sift-mac-app-bellamy) and said the company had been too slow to communicate with users directly.

## Capability is what users can see

Anthropic's own explanation of the device check is the most honest sentence in the story: "this code was broader than the test required, and could have allowed for access to data that we did not collect." That's the gap that matters. The company knows what its servers kept. A user looking at the installed app can only see what the code is able to do.

That's why "it didn't read your chats" doesn't settle it. It's probably true, and it's still an answer to a different question. When code that can read a lot more than it needs ships without a word, people reasonably judge it by what it could do. The only people who can confirm the narrower claim work for the company.

The second module makes the same point in a smaller way. If the first fix leaves another check in place, users have no reason to trust that the next update is the last one. And because Claude Desktop can load code from Claude's website, AppleInsider notes that inspecting the installer alone can't show what was served to individual accounts. Server-side flags are normal engineering. They also mean the installed code is the most a careful user can learn on their own, not the least.

## Fraud tooling collects more than fraud needs

The Sift incident is the quieter one, and I think it's the more instructive one for builders. Nobody hid a module here. Anthropic lists Sift publicly as a vendor for fraud and abuse detection. The problem was what actually flowed to that vendor: titles that can repeat a user's own words, page addresses that may have included a pre-filled prompt, and some phone locations.

Fraud detection has a way of pulling in extra data because more signals usually look like better detection. A chat title is a decent hint about what someone is doing. It's also sometimes a health question. Listing a vendor by purpose doesn't tell users what that vendor receives, and it doesn't tell the team building the integration either, unless someone checks the actual payload.

That's the part I'd take away if I were reviewing my own apps. Every third-party script gets a reason for being there, and the reason gets written down. The check that matters is comparing that reason against the fields the script actually sends, on every surface, including the desktop wrapper and the mobile app. A vendor that's fine for one signal can end up with data nobody meant to share.

## What I'd want as a user

I'd want three things, and none of them stops a company from fighting abuse.

First, tell people before or when a check runs, not after someone finds it. Anthropic says it will "find ways to be more transparent with users when conducting similar tests in the future," which is the right direction.

Second, ship only the code the check needs. If a test needs a handful of signals, the module shouldn't be able to gather 136 fields. Narrow code is easier to explain, and it's easier to defend when someone reads it.

Third, publish what each vendor receives, not just why the vendor exists. A subprocessor list with purposes is a start. The fields are what users actually care about.

Abuse prevention is a legitimate job. It doesn't need secrecy to work, and secrecy is what turned a fraud test into a week of apologies. If your app checks a user's device, the user should be able to learn that from you.
