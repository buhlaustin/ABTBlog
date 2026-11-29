import type { PopulationContext } from "@/types";

const OVERPASS = "https://overpass-api.de/api/interpreter";

export interface OsmPlacePopulation {
  name: string;
  population: number;
  osmType: string;
  osmId: number;
}

/** Query OSM for nearby places with a population tag (community-maintained; may be absent). */
export async function fetchNearbyOsmPopulation(
  lat: number,
  lon: number,
  radiusM = 30_000
): Promise<OsmPlacePopulation | null> {
  const query = `
    [out:json][timeout:12];
    (
      node(around:${radiusM},${lat},${lon})["population"];
      way(around:${radiusM},${lat},${lon})["population"];
      relation(around:${radiusM},${lat},${lon})["population"];
    );
    out tags 12;
  `;
  const res = await fetch(OVERPASS, {
    method: "POST",
    body: query,
    headers: { "Content-Type": "text/plain", Accept: "application/json" },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    elements?: { type: string; id: number; tags?: { name?: string; population?: string } }[];
  };
  const elements = data.elements ?? [];
  let best: OsmPlacePopulation | null = null;
  for (const el of elements) {
    const pop = Number(el.tags?.population?.replace(/[^\d]/g, ""));
    if (!Number.isFinite(pop) || pop <= 0) continue;
    if (!best || pop > best.population) {
      best = {
        name: el.tags?.name ?? "Unnamed place",
        population: pop,
        osmType: el.type,
        osmId: el.id,
      };
    }
  }
  return best;
}

export async function buildPopulationContext(
  lat: number,
  lon: number,
  moderateAreaKm2: number
): Promise<PopulationContext> {
  try {
    const place = await fetchNearbyOsmPopulation(lat, lon);
    if (!place) {
      return {
        available: false,
        headline: "No tagged places nearby",
        detail: "No OpenStreetMap population tags within about 30 km of this point.",
      };
    }
    return {
      available: true,
      headline: `${place.name}: ${place.population.toLocaleString()} (OSM tag)`,
      detail: `"${place.name}" is tagged with about ${place.population.toLocaleString()} people in OpenStreetMap. Mapped moderate blast area is about ${moderateAreaKm2.toFixed(0)} km².`,
      source: "OpenStreetMap (Overpass API)",
    };
  } catch {
    return {
      available: false,
      headline: "Population query unavailable",
      detail:
        "Could not reach the Overpass API. No population figures are shown. Try again later or consult official census data for your region.",
    };
  }
}