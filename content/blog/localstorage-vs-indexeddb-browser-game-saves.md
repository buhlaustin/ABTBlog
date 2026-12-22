---
title: "localStorage Is Fine Until Your Game Has Two Tabs Open"
seoTitle: "localStorage vs IndexedDB for Browser Game Saves"
slug: localstorage-vs-indexeddb-browser-game-saves
date: 2026-12-22
description: "localStorage is the easy place to keep a browser game save. Here's where it breaks (a 5 MiB cap, synchronous writes, no transactions) and how IndexedDB fixes cross-tab overwrites."
author: Austin Buhl
tags:
  - browser-storage
  - indexeddb
  - localstorage
  - games
  - engineering
categories:
  - "Software Engineering"
  - "Games & Simulations"
---

Most browser games save the same way at first. Serialize the state to JSON, call `localStorage.setItem`, and read it back with `JSON.parse` on the next visit. I recommended exactly that in [an earlier post on taking browser prototypes to production](/blog/prototype-to-production-in-the-browser/), and for a small game it's still the right call. It's one line, it's synchronous, and it works.

It stops working once the save gets big and players start opening the game in more than one tab. I ran into both problems in [Studio Empire](/work/studio-empire/), the movie studio simulator in the Lab, and moved its saves to IndexedDB this week. Here's what actually differs between the two, and the parts that are easy to get wrong.

## What localStorage gives you

localStorage is a key/value store where both keys and values are strings, as [MDN's localStorage reference](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) puts it, in UTF-16. Anything else has to be serialized first, which is why every localStorage save starts with `JSON.stringify`.

Three properties matter more than the API shape:

It's synchronous. MDN's [Web Storage API page](https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API) says localStorage and sessionStorage operations block other JavaScript until they finish, and that this can hurt responsiveness when a lot of data is involved. An autosave that writes a multi-megabyte string after every turn does that work on the main thread.

It has a small, fixed cap. The [WHATWG Storage Standard](https://storage.spec.whatwg.org/) lists a quota of 5 mebibytes for localStorage, and [MDN's quota guide](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) says browsers allow up to 5 MiB of local storage per origin. When you go over, [`setItem` throws a `QuotaExceededError`](https://developer.mozilla.org/en-US/docs/Web/API/Storage/setItem). The spec sets that quota in bytes, and values are stored as UTF-16, so don't assume you get 5 million characters of JSON.

It has no transactions. A read followed by a write is two separate operations, and nothing stops another tab from writing in between.

## The two-tab problem

This is the bug that actually loses progress, and it's easy to miss because it needs two tabs to show up.

Say a player opens the game in tab A and tab B, and both load the autosave at week 10. Tab A advances four weeks and autosaves week 14. Tab B advances one week and autosaves week 11, built on the week 10 state it loaded earlier. Tab B's write succeeds. Tab A's four weeks are gone, and nobody saw an error.

localStorage does tell other tabs that something changed. The [`storage` event](https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event) fires in other same-origin tabs when one tab updates localStorage. That's useful for showing a notice, but it arrives after the write, and it doesn't make the read-then-write sequence atomic. You can detect the overwrite. You can't prevent it with localStorage alone.

## What IndexedDB changes

IndexedDB is asynchronous, it stores structured-cloneable values instead of only strings, and every read or write happens inside a transaction. The [IndexedDB specification](https://www.w3.org/TR/IndexedDB/) describes a transaction as "an atomic and durable set of data access and data mutation operations," and it says multiple `readwrite` transactions can't run at the same time when their scopes overlap, "since that would mean that they can modify each other's data in the middle of the transaction."

That scheduling rule is what fixes the two-tab case. If each tab reads the current save, compares it to the version it last saw, and writes only if they match, and all three steps happen inside one `readwrite` transaction, then a second tab's transaction can't slip in between the comparison and the write.

The quota is also much larger. MDN's quota guide says IndexedDB is managed by each browser's storage system rather than the fixed Web Storage cap. In Firefox, a best-effort origin can use the smaller of 10% of disk size or 10 GiB. Chromium-based browsers allow an origin up to 60% of total disk size. Since macOS 14 and iOS 17, WebKit browser apps allow each origin around 60% of disk. Those are ceilings, not promises, but they're a different order of magnitude from 5 MiB.

## The pattern, in simplified form

Here's the core of what Studio Empire does, trimmed down. The real version is in [`saves.js`](https://github.com/buhlaustin/ABTBlog/blob/main/work/studio-empire/saves.js).

```js
function writeSlot(db, slot, raw, expected) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("slots", "readwrite");
    const store = tx.objectStore("slots");
    const request = store.get(slot);

    tx.oncomplete = () => resolve(raw);
    tx.onabort = () => reject(tx.error || new Error("Save aborted"));

    request.onsuccess = () => {
      const current = request.result ?? null;
      if (expected !== undefined && current !== expected) {
        reject(new SaveConflict("Save changed in another tab."));
        tx.abort();
        return;
      }
      store.put(raw, slot);
    };
  });
}
```

Each tab remembers the exact string it last read or wrote, and passes it back as `expected`. If the stored value no longer matches, another tab has written since, so the save is rejected with a conflict instead of silently replacing newer progress. In the game, the stale tab tells the player the autosave changed in another tab and suggests saving to a manual slot to keep its version.

A few details make this hold up:

Keep the comparison and the write in the same transaction. An IndexedDB transaction stays active only while requests are pending on it, and it commits once control returns to the event loop with nothing outstanding, as [MDN's transaction reference](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction) explains. If you read in one transaction, `await` something unrelated, and write in a second transaction, you've rebuilt the localStorage race with more code.

This is a common trap with promise wrappers around IndexedDB. Awaiting an IndexedDB request keeps the chain going through its success event, but awaiting a `fetch`, a timer, or anything else that isn't part of the transaction lets it go inactive before your write runs.

Serialize actions within a tab too. Studio Empire chains player actions through a single promise so one action's autosave finishes before the next one starts. Cross-tab protection doesn't help if a single tab races itself.

Compare something stable. Comparing the stored string works because the encoding is deterministic. If you store objects, a revision number written alongside the data does the same job.

## Keeping old saves working

Switching storage engines shouldn't strand existing players. Studio Empire kept its original localStorage key names, and on read, if a slot isn't in IndexedDB yet, it checks the old localStorage key. If it finds a save there, it copies it into IndexedDB inside the same transaction. Only after that transaction completes does it remove the localStorage copy, and only if the localStorage value hasn't changed in the meantime. If the copy fails, the original stays where it was.

The game also still falls back to localStorage when `indexedDB` isn't available. That fallback keeps the version check, but without transactions it can't guarantee the same cross-tab protection.

## Size still matters

IndexedDB gives you room, but a long-running simulation still grows. Studio Empire keeps 50 annual reports and hundreds of in-game news articles in a 50-year save, and it shrinks the stored form in a few ways: repeated award records and ledger types are stored once and referenced by index, finished rival films' weekly results are packed into flat rows, and saves over a size threshold are compressed. None of that changes the game state. It's only the on-disk representation, and loading expands it back.

If your save grows with play time, measure it at the long end, not after the tutorial.

## What IndexedDB doesn't fix

Browser storage is still browser storage. MDN notes that storage is best-effort by default, and browsers can evict an origin's data under storage pressure. Safari also proactively deletes script-written storage for origins with no user interaction in the last seven days of browser use. A site can ask for persistent storage with [`navigator.storage.persist()`](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist), but the browser decides whether to grant it. If a save matters to players, give them an export.

## A short checklist

1. If your save is small and the game is usually open in one tab, localStorage is fine.
2. Wrap every `setItem` in `try...catch`, because a full quota throws.
3. If players might open two tabs, don't trust a read followed by a write. Use one IndexedDB `readwrite` transaction that reads, compares and writes.
4. Keep that transaction free of unrelated `await`s.
5. When migrating, copy first, verify the commit, and only then delete the old copy.
6. Offer an export if losing the save would hurt.

localStorage isn't broken. It's a small synchronous string store, and it's good at that. The trouble starts when a save turns into long-lived player data that several tabs might touch. That's the point where transactions matter more than convenience.
