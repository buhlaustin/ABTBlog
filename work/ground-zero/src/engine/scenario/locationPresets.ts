import type { GeoPoint } from "@/types";

/** Named coordinates for quick education — always hypothetical when paired with any yield. */
export const QUICK_LOCATIONS: (GeoPoint & { id: string })[] = [
  {
    id: "nyc",
    label: "New York City, US",
    lat: 40.7128,
    lon: -74.006,
  },
  {
    id: "london",
    label: "London, UK",
    lat: 51.5074,
    lon: -0.1278,
  },
  {
    id: "geneva",
    label: "Geneva, CH (humanitarian hub)",
    lat: 46.2044,
    lon: 6.1432,
  },
  {
    id: "hiroshima-peace",
    label: "Hiroshima Peace Park (memorial context)",
    lat: 34.3924,
    lon: 132.452,
  },
  {
    id: "dc",
    label: "Washington, DC, US",
    lat: 38.9072,
    lon: -77.0369,
  },
];