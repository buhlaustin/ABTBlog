# Ground Zero

Map-based nuclear effects simulator — Austin Buhl Tech Lab.

## Not operational software

This app does not predict real-world outcomes or replace emergency planning. It uses published **scaling relationships** and **planning proxies** for education.

## Development

```bash
npm install
npm run dev
npm run build
npm run smoke:sim
```

Hosted at `/play/ground-zero/` (root `scripts/copy-work-assets.mjs`).

## Models

| Mode | Implementation |
|------|----------------|
| **Scientific → Glasstone** | Per-effect formulas in `engine/scientific/glasstoneScaling.ts` (fireball Y^0.4; blast/thermal/radiation Y^(1/3); surface fallout major axis) |
| **Scientific → FEMA** | Planning-style anchors in `engine/scientific/femaScaling.ts` |
| **Visual** | Glasstone anchors + legibility factor in `engine/visual/visualScaling.ts` |

Timeline phase applies **per-effect multipliers** (`engine/simulation/timelineCurves.ts`). Wind (degrees) rotates fallout ellipses. Airburst height presets adjust blast/thermal for air bursts.

## Population

WorldPop counts use the **same polygons** as the map (`engine/geography/zoneGeometry.ts`). Rows cover every active zone with radius &gt; 0 (including radiation and surface fallout).

## Regression

`scripts/golden-radii.json` is checked by `npm run smoke:sim` (tolerance ±30 m on key radii).

## Data sources

- OpenStreetMap (tiles, Nominatim, Overpass context)
- WorldPop API v3 (CC BY 4.0)
- CIESIN GPWv4 1 km WMS (CC BY 4.0)