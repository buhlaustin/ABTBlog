import type { GeocodeResult } from "@/types";

const NOMINATIM = "https://nominatim.openstreetmap.org";

export interface GeocoderConfig {
  baseUrl: string;
  email: string;
}

export const defaultGeocoderConfig: GeocoderConfig = {
  baseUrl: NOMINATIM,
  email: "groundzero@austinbuhltech.com",
};

export async function searchPlaces(
  query: string,
  config: GeocoderConfig = defaultGeocoderConfig
): Promise<GeocodeResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const url = new URL(`${config.baseUrl}/search`);
  url.searchParams.set("q", q);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "6");
  url.searchParams.set("addressdetails", "0");
  const res = await fetch(url.toString(), {
    headers: {
      Accept: "application/json",
      "User-Agent": `GroundZero-Education/1.0 (${config.email})`,
    },
  });
  if (!res.ok) throw new Error(`Geocoder error ${res.status}`);
  const data = (await res.json()) as { display_name: string; lon: string; lat: string }[];
  return data.map((row) => ({
    displayName: row.display_name,
    lon: Number(row.lon),
    lat: Number(row.lat),
  }));
}

export async function reverseGeocode(
  lat: number,
  lon: number,
  config: GeocoderConfig = defaultGeocoderConfig
): Promise<string | null> {
  const url = new URL(`${config.baseUrl}/reverse`);
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lon));
  url.searchParams.set("format", "json");
  const res = await fetch(url.toString(), {
    headers: {
      Accept: "application/json",
      "User-Agent": `GroundZero-Education/1.0 (${config.email})`,
    },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { display_name?: string };
  return data.display_name ?? null;
}