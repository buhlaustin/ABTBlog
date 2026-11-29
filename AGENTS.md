<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## This repo (austinbuhltech.com)

- **Site:** Next.js **16** App Router, React **19**, `output: "export"` (static). Production build: `next build --webpack`.
- **Hosted Lab apps:** Vite (or legacy) packages under `work/*`, built in `prebuild`, copied to `public/play/` via `scripts/copy-work-assets.mjs`. Next app pages in `src/app/work/<slug>/` embed those entries.
- **Do not edit** the marked Next.js block above; add project rules here (below the markers) so `next dev` can refresh the managed section without clobbering them.

### User-facing copy (sim UI, `/play`, embedded work frames)

Primary audience: visitors on **austinbuhltech.com** with **no repo access and no assumed technical background** (educators, students, casual players—not engineers reviewing a PR).

**In live app UI** (`work/*/src/components`, game shells, map chrome, tooltips, buttons, zone labels):

- Write what the control or result **means**, not how we built it.
- **Never** surface PR/agent/engineering notes: “in-repo,” “registry,” “lineage,” “out of scope,” “not a forecast” on every control, license essays in side panels, or stack names used as disclaimers.
- **One** short footer disclaimer is enough for sensitive sims (education only; not emergency planning). Data **attribution** belongs on the map or one credit line—not repeated on every layer name.
- **Uncertainty** in one results area (e.g. Scientific mode), not on presets, timeline tabs, and titles.

**Elsewhere (technical/meta is fine):** blog and dev writeups, `README.md`, code comments, PRs, commits, downloadable exports (stronger disclaimers OK).

**Guardrail before merging UI strings:** *Would this make sense to someone using only the public site, with no access to our repo and no special technical knowledge?* If it only explains the implementation to a developer, rewrite or move it to README/export.

| Avoid in UI | Prefer |
|-------------|--------|
| “Hypothetical — 100 kt (not a prediction)” | “100 kt · city scale” |
| “Fallout (illustrative)” | “Fallout” |
| “Visual mode — not validated science” | “Visual mode — simplified bands” |