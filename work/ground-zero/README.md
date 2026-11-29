# Ground Zero

Educational geospatial simulator for **hypothetical** nuclear effects — Austin Buhl Tech Lab.

## Not operational software

This app does **not** predict real-world outcomes, target weapons, or replace emergency planning. All scenarios are user-configured thought experiments.

## Development

```bash
npm install
npm run dev      # Vite dev server
npm run build    # production bundle → dist/
npm run smoke:sim
```

Production hosting path: `/play/ground-zero/` (see root `scripts/copy-work-assets.mjs`).

## Architecture

| Area | Role |
|------|------|
| `src/engine/` | Scenario validation, visual & scientific models, GeoJSON geometry |
| `src/services/geocoding/` | Nominatim (swappable provider config) |
| `src/services/geographic-data/` | Layer styles, OSM population & place context |
| `src/store/` | Zustand scenario + results state |
| `src/components/map/` | OpenLayers map, overlays, legend |

## Data sources

- **Map tiles & attribution:** © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors
- **Geocoding:** [Nominatim](https://nominatim.org/) (usage policy applies)
- **Population / places:** Overpass API reading OSM tags only when present — never invented

## Scientific models (in-repo)

1. **Glasstone educational** — cube-root yield scaling from published reference distances  
2. **FEMA planning proxy** — emergency-planning distance framework (educational)

Additional models implement `EffectModel` in `engine/scientific/modelRunner.ts`.