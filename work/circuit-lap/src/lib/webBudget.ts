/** Single web target — tuned for embedded /play and mobile browsers. */
export const WEB_BUDGET = {
  /** Fixed sim/render cadence (saves GPU/CPU vs vsync on 60–120 Hz displays). */
  targetFps: 30,
  /** Cap DPR so a 2× display does not 4× fill-rate. */
  pixelRatioCap: 1.25,
  shadowMapSize: 768,
  buildingCap: 26,
  streetLamps: 8,
  palmCount: 6,
  straightCorridorStep: 6,
  straightCorridorRows: 2,
} as const;