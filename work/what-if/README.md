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
npm run build
```

Deployed under `/play/what-if/` via the site prebuild.