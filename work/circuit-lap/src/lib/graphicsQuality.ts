export type GraphicsQuality = "high" | "balanced" | "mobile";

const STORAGE_KEY = "circuit-lap-quality";

export interface QualityProfile {
  label: string;
  pixelRatioCap: number;
  shadowMapSize: number;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
  colorGrade: boolean;
  useSsr: boolean;
  reflectorStride: number;
  reflectorTexture: number;
  buildingCap: number;
  straightCorridor: boolean;
  streetLamps: number;
  neonLightStride: number;
  palmCount: number;
  puddleCount: number;
}

export const QUALITY_PROFILES: Record<GraphicsQuality, QualityProfile> = {
  high: {
    label: "High",
    pixelRatioCap: 2,
    shadowMapSize: 2048,
    bloomStrength: 0.42,
    bloomRadius: 0.62,
    bloomThreshold: 0.78,
    colorGrade: true,
    useSsr: true,
    reflectorStride: 0,
    reflectorTexture: 1024,
    buildingCap: 64,
    straightCorridor: true,
    streetLamps: 32,
    neonLightStride: 2,
    palmCount: 22,
    puddleCount: 0,
  },
  balanced: {
    label: "Balanced",
    pixelRatioCap: 1.5,
    shadowMapSize: 1536,
    bloomStrength: 0.28,
    bloomRadius: 0.5,
    bloomThreshold: 0.82,
    colorGrade: true,
    useSsr: false,
    reflectorStride: 10,
    reflectorTexture: 512,
    buildingCap: 44,
    straightCorridor: true,
    streetLamps: 22,
    neonLightStride: 3,
    palmCount: 14,
    puddleCount: 18,
  },
  mobile: {
    label: "Mobile",
    pixelRatioCap: 1.1,
    shadowMapSize: 1024,
    bloomStrength: 0.12,
    bloomRadius: 0.35,
    bloomThreshold: 0.9,
    colorGrade: false,
    useSsr: false,
    reflectorStride: 0,
    reflectorTexture: 256,
    buildingCap: 28,
    straightCorridor: false,
    streetLamps: 12,
    neonLightStride: 5,
    palmCount: 6,
    puddleCount: 0,
  },
};

export function defaultGraphicsQuality(): GraphicsQuality {
  if (typeof window === "undefined") return "balanced";
  const touch =
    window.matchMedia("(pointer: coarse)").matches ||
    navigator.maxTouchPoints > 1;
  const narrow = window.innerWidth < 720;
  if (touch || narrow) return "mobile";
  return "balanced";
}

export function loadGraphicsQuality(): GraphicsQuality {
  if (typeof localStorage === "undefined") return defaultGraphicsQuality();
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === "high" || raw === "balanced" || raw === "mobile") return raw;
  return defaultGraphicsQuality();
}

export function saveGraphicsQuality(q: GraphicsQuality): void {
  localStorage.setItem(STORAGE_KEY, q);
}

export function profileFor(q: GraphicsQuality): QualityProfile {
  return QUALITY_PROFILES[q];
}