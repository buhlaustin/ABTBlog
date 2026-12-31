---
title: "UTC Can't Tell You What a Date Means"
seoTitle: "UTC Can't Tell You What a Date Means: Storing Dates with Temporal"
slug: utc-cant-tell-you-what-a-date-means
date: 2026-12-31
description: "Safari now supports Temporal, JavaScript's new date and time API. UTC is still right for recording what happened, but due dates and future appointments lose meaning when you force them into a timestamp."
author: Austin Buhl
tags:
  - javascript
  - temporal
  - time-zones
  - web-development
  - databases
categories:
  - "Software Engineering"
---

If your app has a date picker, try entering January 1, 2027, saving it the way your code does now, and displaying it in Eastern Time. If the form value went through `new Date("2027-01-01")`, JavaScript reads it as midnight in Coordinated Universal Time (UTC), which is still December 31 in New York. Your user's New Year's Day is now New Year's Eve. [MDN documents this parsing rule](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/parse), and [WebKit](https://webkit.org/blog/18661/webkit-features-for-safari-27-3/) uses the same kind of off-by-one-day bug to explain why JavaScript needed a new date API.

That API is Temporal. Firefox shipped it in May 2025 and Chrome in January 2026, and [Safari 27.3 added it on December 14](https://github.com/tc39/proposal-temporal). [MDN now lists Temporal](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal) as working across the latest versions of the major browsers. It's a good moment to retire a rule I've heard for years: store everything in UTC.

Half of that rule is right. When a payment goes through, a message is sent, or a user signs in, record the exact moment. UTC is perfect for that, because you can sort and compare those records without asking where anyone was sitting. But a due date and a future appointment aren't records of something that happened. I'd keep UTC for things that have already happened and stop using it as the only format for everything else.

## Three values that look alike in a database

The old `Date` object represents a single moment. It doesn't have a way to represent a calendar date or a wall-clock time without a time zone, and it can't hold an arbitrary named time zone, as [MDN's overview](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal) explains. Temporal splits the job up. For most apps, three of its types cover what you need:

- `Temporal.Instant` is an exact moment. Use it for an event log or the time an order was paid.
- `Temporal.PlainDate` is a day on the calendar. Use it for a birthday, a holiday, or an invoice due date that depends on the day alone.
- `Temporal.ZonedDateTime` combines a moment with a named time zone. Use it to work with an appointment scheduled at a particular place.

The useful part of this migration happens before you change any JavaScript. Go through every date field in your database and ask what the user actually entered. If they picked a day, save `2027-01-01`. If you convert that day to midnight and save the resulting timestamp, you've added information the user never gave you, and every later piece of code has to guess how to remove it.

## A day isn't always 24 hours

The difference gets more expensive with recurring events. In the US, daylight saving time starts at 2 a.m. on the second Sunday in March, when clocks jump to 3 a.m., according to [NIST](https://www.nist.gov/pml/time-and-frequency-division/popular-links/daylight-saving-time-dst). Next year that's March 14.

```javascript
const meeting = Temporal.ZonedDateTime.from("2027-03-13T09:00[America/New_York]");

meeting.add({ days: 1 });   // 2027-03-14T09:00:00-04:00[America/New_York]
meeting.add({ hours: 24 }); // 2027-03-14T10:00:00-04:00[America/New_York]
```

Both answers are correct. A daily 9 a.m. meeting should stay at 9 a.m. A timer that runs for 24 hours shouldn't care what the clock on the wall says. [Temporal's addition rules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/ZonedDateTime/add) treat calendar units and elapsed time differently, so the unit you choose tells it which one you meant. This example follows the one in [WebKit's release post](https://webkit.org/blog/18661/webkit-features-for-safari-27-3/).

There's a similar trap in storage. Saving a time with an offset like `-05:00` identifies one moment, but the offset doesn't say which time zone produced it. [TC39's Temporal cookbook](https://tc39.es/proposal-temporal/docs/cookbook.html) points out that you need the time zone name to keep that information. The [IANA time zone database](https://www.iana.org/time-zones) also changes. Its October 27, 2026 release noted that Cuba wouldn't set its clocks back on November 1, 2026.

So for a future appointment, I'd store the local date and time plus a named zone such as `America/New_York`, and calculate the UTC moment from those when you need to sort events or send reminders. If the zone's rules change, you still have the original promise you made to the user. A meeting scheduled for 9 a.m. in New York is a promise about New York.

## Defaults are product decisions

Temporal won't make every decision for you, and its defaults can hide the ones it makes.

Say a customer signs up for a monthly plan on January 31, 2027. By default, if the target month doesn't have that day, adding a month gives you the last day of the target month. You can pass `overflow: "reject"` to throw an error instead ([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/PlainDate/add)).

```javascript
const start = Temporal.PlainDate.from("2027-01-31");

const feb = start.add({ months: 1 }); // 2027-02-28
const mar = feb.add({ months: 1 });   // 2027-03-28

start.add({ months: 2 });             // 2027-03-31
```

If each renewal is calculated from the previous one, this customer now renews on the 28th from then on. If you calculate every renewal from the original start date, March goes back to the 31st. That's how [Stripe handles monthly billing](https://docs.stripe.com/billing/subscriptions/billing-cycle): a subscription anchored to January 31 bills on the last day of February and then on March 31. Neither calculation throws an error. The customer is the one who'll notice.

Clock changes create another choice. On March 14, 2027, 2:30 a.m. won't exist in New York. By default, Temporal moves that time forward to 3:30 a.m. When clocks go back in November and 1:30 a.m. happens twice, it picks the first one. You can instead choose the earlier time, the later time, or `disambiguation: "reject"` ([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/ZonedDateTime/from)). For a booking form, I'd reject both kinds of time and ask the person to choose, or tell them exactly which time they'll get. For a background job, a documented default is usually enough.

## How I'd migrate

I wouldn't rewrite a working app just to replace `Date`. Browser support also doesn't mean every server supports it. [TC39 lists Node.js 26](https://github.com/tc39/proposal-temporal) as the version where Node shipped Temporal, and it lists polyfills for environments that don't have it. [MDN notes](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal) that Temporal might not work in older browsers or devices either.

Start with one field that users care about, like a due date or a recurring meeting. Decide which kind of value it is, change the stored format and the API contract together, and write tests around the last day of a month and both daylight saving transitions. Before migrating old data, figure out which ambiguous values you can actually recover. A column of midnight timestamps won't tell you whether someone meant a calendar day or an exact moment.

Replacing one `Date` call with one Temporal call won't get you much. The benefit comes from keeping the meaning of each date in your data, all the way from the form to the database and back.
