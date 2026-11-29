export interface NearbyPlace {
  name: string;
  lat: number;
  lon: number;
  population?: number;
}

const OVERPASS = "https://overpass-api.de/api/interpreter";

/** Community OSM places with optional population — context dots only, not density raster. */
export async function fetchNearbyPlaces(lat: number, lon: number, radiusM = 80_000): Promise<NearbyPlace[]> {
  const query = `
    [out:json][timeout:15];
    (
      node(around:${radiusM},${lat},${lon})["place"~"city|town|village"];
    );
    out body 40;
  `;
  const res = await fetch(OVERPASS, {
    method: "POST",
    body: query,
    headers: { "Content-Type": "text/plain", Accept: "application/json" },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    elements?: { lat: number; lon: number; tags?: { name?: string; population?: string } }[];
  };
  return (data.elements ?? [])
    .filter((el) => el.tags?.name)
    .map((el) => ({
      name: el.tags!.name!,
      lat: el.lat,
      lon: el.lon,
      population: el.tags?.population ? Number(el.tags.population.replace(/[^\d]/g, "")) : undefined,
    }))
  .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
}

export type PlacesFeatureCollection = {
  type: "FeatureCollection";
  features: {
    type: "Feature";
    properties: { name: string; population: number | null };
    geometry: { type: "Point"; coordinates: [number, number] };
  }[];
};

export function placesToGeoJSON(places: NearbyPlace[]): PlacesFeatureCollection {
  return {
    type: "FeatureCollection",
    features: places.map((p) => ({
      type: "Feature",
      properties: { name: p.name, population: p.population ?? null },
      geometry: { type: "Point", coordinates: [p.lon, p.lat] },
    })),
  };
}