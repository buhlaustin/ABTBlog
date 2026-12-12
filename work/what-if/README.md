# What If?

Fictional butterfly-effect life simulator (Marlowe University → age 30). Vite + React + TypeScript.

- Narrative data: `src/data/scenes.ts`, `randomEvents.ts` (tokens like `{hometown}`, `{rm}`, `{j_he}` are filled per run by `src/lib/tokens.ts`)
- Six endings (`src/engine/endings.ts`), including "The One Who Stayed", earned only through the full Jordan arc
- Female/male paths chosen at creation: roommate Nadia (she/her) or Nate (he/him); Jordan is he/him or she/her respectively
- Engine: `src/engine/`
- Saves: `localStorage` key `what-if-save-v1`

```bash
npm ci
npm run dev
npm test
npm run test:playthrough   # real turn-by-turn engine playthroughs (see below)
npm run build
```

Deployed under `/play/what-if/` via the site prebuild.

## Testing

- `src/engine/playthrough.test.ts` + `playthroughDriver.ts`: **full-engine playthroughs**. They start at character creation and advance only via `resolveNextScene` / `applySceneChoice` (the same loop as `gameStore`), with no scene-jumping or flag injection, through age 30. Covered: male and female protagonists earning "The One Who Stayed" (all four Jordan beats reached naturally, save/reload mid-run), high career + romance together, hedging at the lease, fading during the distance year, and a 384-run sweep over seeds, majors, hometowns and genders.
- `src/engine/endings.test.ts`, `engine.test.ts`, `content.test.ts`: unit and content tests. Some deliberately call `applySceneChoice` on named scenes to test ending rules in isolation; they are not playthroughs.
- `node scripts/what-if-smoke.mjs` (repo root) runs all of the above plus a typecheck, then a static string check of the built bundle. It does not drive the browser UI.
