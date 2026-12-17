---
title: "An Off Switch That Doesn't Take the Product With It"
seoTitle: "Google's School AI Settlement: Build the Off Switch"
slug: school-ai-off-switch-google-settlement
date: 2026-12-17
description: "Google will let schools keep Search and turn off its AI features after a $1B FTC settlement. What edtech builders should learn about defaults and off switches."
author: Austin Buhl
tags:
  - edtech
  - k-12
  - product
  - google
  - privacy
categories:
  - "EdTech"
  - "Software Engineering"
---

On Wednesday, Google said it will let K-12 administrators choose a version of Search without AI Overviews, AI Mode or Lens, and parents will be able to do the same for their kids' accounts through Family Link. The announcement came with a settlement with the Federal Trade Commission that includes a $1 billion civil penalty, which the FTC says is the largest ever under the Children's Online Privacy Protection Rule.

The headline number is the money, and most of the debate is about AI in classrooms. What I keep coming back to is narrower, and it's a product decision. For months, a district that didn't want AI answers in front of its students couldn't turn them off and keep Search. Now it can. The lesson for anyone who builds software that schools adopt is that a feature a school can't decline without losing the product isn't a feature the school chose, and the off switch is part of the product.

## What actually changed

Google's [own post](https://blog.google/products-and-platforms/products/education/ai-products-controls/), from Chris Phillips, its VP and general manager for education, says that in the coming months administrators can pick a Search that drops AI Overviews, AI Mode and Lens but keeps the Web, Images, Videos, News and Books tabs. Administrators will be able to set this for student groups they've defined, such as a grade level. Google also says it still believes student-appropriate AI in Search can help learning, and that it's piloting Guided Learning, which walks students through homework problems step by step.

The [proposed stipulated order](https://www.heise.de/downloads/18/5/2/2/1/1/6/8/2423011-Alphabet-StipulatedOrder.pdf), filed December 16 in the Northern District of California, is more specific than the blog post. It defines "Google Search Web Mode" as results shown as links to web pages with snippets and previews, without the conversational AI modes. Google has to make the control available for school-provisioned child accounts by the compliance date, which is 120 days after the order is entered, and keep it for five years after that. It also can't charge higher prices to, retaliate against, or threaten to retaliate against a parent or school because they chose Web Mode.

Two caveats matter. The judge's signature line on the filed order is blank, so it isn't in force yet. And Google gets to leave features out of Web Mode that exist in other modes without that counting as retaliation, so "same Search, minus AI" is the promise to watch once it ships.

## How we got here

In early November, [WIRED reported](https://www.wired.com/story/google-is-forcing-ai-overviews-in-classrooms-schools-are-searching-for-a-way-out/) that Google was declining to give schools a way to disable AI Overviews, and that starting the next year, schools would have to block Search entirely to get rid of them. Google's public response was that schools would have "more choice, not less," because Search, Gemini and Gemini Notebook would be off by default and administrators could turn on any combination. That was true about which services were on. It didn't answer the question districts were asking, which was whether they could have Search without the AI answers inside it.

[Education Week](https://www.edweek.org/technology/schools-win-google-lets-districts-disable-ai-without-losing-search/2026/12) describes what districts did in the meantime. Some built their own Chrome extensions to hide AI Overviews on school devices. Some looked at switching to Bing or DuckDuckGo. Parents from eight states sued on December 1, more than 36,000 people signed a Common Sense Media petition, and earlier this month more than 50 education groups, including both national teachers' unions, sent Google a letter saying it had "eroded trust."

The LAUSD board member Nick Melvoin told Education Week that Google's attempt to tie AI to Search was "a bit coercive," and pointed out why leaving wasn't simple: the district relies on Chromebooks as its cheapest devices, and teachers use Google Search every day.

## The bundling is the story

I spent seven years at Stride, so I've watched districts make technology decisions from closer than most vendors do. Districts are accountable to parents and school boards for what students see, and they plan around tools their teachers already know. When a vendor changes a product those teachers depend on, the district doesn't get a clean choice. It gets a trade.

That's why the retaliation clause stands out to me more than the penalty. A switch that exists but costs you something, in price, in lost features you actually needed, or in a support relationship that gets worse, isn't really a switch. The order tries to close that gap, with the carve-out I mentioned above.

Bree Dusseault of the Center on Reinventing Public Education put the broader point well in Education Week: "Do schools retain meaningful choices in how AI shows up in the technology they already use?"

## What I'd take from this as a builder

I build software that runs inside district environments, launched from the LMS, on whatever devices the district manages. Here's what I'm taking from this week. This is my own list, not a reading of the order.

Make new behavior something an administrator can turn off without losing the core workflow. If a district wants the live class but not some new assistant layered on top, it should be able to say that in its admin settings and keep the class.

Decide the default on purpose, and write down why. Google's trouble with the FTC started, according to the complaint as described by [Law News](https://www.lawnews.co.uk/international/google-to-pay-record-1bn-to-settle-ftc-claims-it-switched/), with Gemini being on by default for children under 13. Defaults are product decisions that districts inherit, and someone will eventually ask who made them.

Give districts notice before a widely used behavior changes. Google pledged advance notice of changes to tools like Search and Gemini. Even without a settlement, a district tech team that finds out about a change from a teacher is a district tech team that trusts you less.

Test on the devices districts actually run. Districts responded to the old policy by building Chrome extensions and changing browser settings. Managed Chromebooks don't behave like a developer's laptop, which is the same lesson as my post on [LTI launches failing on district devices](/blog/lti-launch-cookies-district-devices/).

None of this means schools should avoid new features. It means the school should be the one deciding. Google says the choice will belong to schools. For the rest of us building for them, the cheaper time to make that true is before anyone has to ask.
