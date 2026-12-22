# Sandbox

Sandbox uses the career engine. A mode marker and settings travel with the snapshot. Use a separate autosave and three separate manual slots. Conversion clones a Career snapshot into Sandbox storage. Keep scenario templates separate from world snapshots.

Apply modifiers at normal validation, scheduling and settlement points. Unlimited funds are capital contributions recorded outside film income. Cost-free services waive specific debits. Accelerating a timed stage settles its remaining obligations through the ordinary tick. Casting still requires a director and two actors. Outcome direction is prospective. Set a result before the relevant vote, premiere or box office week so the engine can post one consistent result without rewriting settled contracts or history.

## Operator guide

Choose Sandbox Mode on the founding screen. Pick a template, change its settings, and use Save preset to create a separate template on this device. Every preset starts with 800 actors, 400 directors and 300 writers. Blank Slate removes rival studios only. An industry of custom companies can be built from this preset. Custom studios use the same release scheduler as generated companies. Capital, reputation and intensity affect their project scale.

Sandbox Controls adjusts the current simulation. The duration setting applies when starting timed work. Existing commitments retain their cost and calendar. Auto-casting respects available preferred actors on linked plans and otherwise uses low-fee talent. Stage skips use a six-week writer agreement, a seven-week photography plan and a basic finishing allocation where decisions are missing. Incident decisions and release booking remain explicit. Overlapping work is optional. Disabling it prevents new conflicting hires until ongoing work completes.

For a directed run, enter grosses in thousands. A list entered before release starts with the opening week. During release it starts with the next week. If the total exceeds the scheduled weeks, the remaining value settles on the following week. Conflicting totals and votes outside the film or performer’s eligibility are rejected. Awards overrides require a submitted release and must precede the nominations. A dagger marks directed results.

Slots 0–3 store Career games and 4–7 store Sandbox games. The first slot of each group is automatic. Browser storage is local to the origin and shared across both modes. Keep manual saves before replacing an autosave. Unreadable slots are identified separately. Copy to Sandbox writes only to the Sandbox autosave.

## Regression checks

Run from the repository root.

```sh
node --test scripts/{studio-empire,hollywood,sandbox,studio-audit}.test.mjs
export CHROMIUM_PATH=/usr/bin/chromium
for suite in studio-empire hollywood sandbox studio-audit; do
  node scripts/$suite-smoke.mjs
done
```

The audit covers changing booking rules during overlapping work, retiring the last writer, waived compensation, calendar changes and paused competitors, rights expiry, directed weekly receipts and ballot integrity. The scenario matrix exercises all six presets against six seeds each. Browser checks include editing scenarios, converting and reloading saves, narrow-screen navigation and recovering an intact slot alongside an unreadable one.

### Autosave conflicts

Before writing progress, a running game compares its last saved snapshot to the current autosave in browser storage. If another tab has changed it, the game keeps the local play session in memory and warns you. Open Saved games and save into an empty manual slot before reloading. Explicitly loading a manual slot or founding a new studio can still replace the autosave after confirmation. Two browser processes writing at exactly the same time can still race.

Run `CHROMIUM_PATH=/usr/bin/chromium node scripts/studio-storage-smoke.mjs` to check two tabs, manual recovery and an incomplete neighboring save.
