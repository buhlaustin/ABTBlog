import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { defaultScenario } from "../src/engine/scenario/defaults";
import { REAL_WEAPON_PRESETS, weaponScenarioDefaults } from "../src/engine/scenario/realWeapons";
import { normalizeScenarioConfig } from "../src/engine/scenario/normalize";
import { runSimulation } from "../src/engine/simulation/runSimulation";
import { compareResults } from "../src/engine/simulation/compare";
import { parseScenarioFile } from "../src/utils/scenarioIo";
import {
  encodeScenarioSharePayload,
  configFromSharePayload,
  buildScenarioShareUrl,
} from "../src/utils/shareUrl";
import { exposureZoneKeys } from "../src/engine/simulation/populationExposure";
import { falloutPlume, downwindBearingDeg } from "../src/engine/geography/falloutShape";
import { fireballRadiusKm, overpressureRadiusKm } from "../src/engine/scientific/glasstoneScaling";

function fail(msg: string): never {
  console.error(`ground-zero sim smoke: ${msg}`);
  process.exit(1);
}

const base = defaultScenario();
base.location = { lat: 40.7128, lon: -74.006, label: "NYC (test)" };

const a = runSimulation({ ...base, yieldKt: 15, mode: "scientific", timelinePhase: 2 });
if (!a.ok) fail(`15 kt scientific: ${a.errors.join("; ")}`);
if (!a.ok) fail(a.errors.join("; "));
const b = runSimulation({ ...base, yieldKt: 100, mode: "scientific", timelinePhase: 2 });
if (!b.ok) fail(b.errors.join("; "));

const moderateA = a.result.zones.find((z) => z.key === "moderateBlast")!;
const moderateB = b.result.zones.find((z) => z.key === "moderateBlast")!;
if (moderateB.radiusKm <= moderateA.radiusKm) fail("expected larger yield → larger moderate blast radius");

const cmp = compareResults(a.result, b.result);
if (cmp.layerDeltas.length < 3) fail("expected layer deltas");

const visual = runSimulation({ ...base, mode: "visual", timelinePhase: 2 });
if (!visual.ok) fail("visual mode failed");

const io = parseScenarioFile(
  JSON.stringify({
    disclaimer: "test",
    config: { ...base, yieldKt: 20 },
  })
);
if (!io.config || io.errors.length) fail("scenario io import failed");

const encoded = encodeScenarioSharePayload({ ...base, yieldKt: 42 });
if (!encoded) fail("share encode failed");
const decoded = configFromSharePayload(encoded);
if (!decoded || decoded.yieldKt !== 42) fail("share decode failed");
if (decoded.windDirectionDeg !== base.windDirectionDeg) fail("share should round-trip wind");
if (decoded.windSpeedKmh !== base.windSpeedKmh) fail("share should round-trip wind speed");

const badLocB64 = btoa(
  JSON.stringify({
    v: 1,
    mode: "visual",
    yieldKt: 15,
    burst: "air",
    scientificModelId: "glasstone-educational-v1",
    location: { lat: 95, lon: 0 },
    layers: base.layers,
    windDirectionDeg: 45,
    airburstHeight: "optimal",
    windSpeedKmh: 24,
  })
).replace(/\+/g, "-").replace(/\//g, "_");
if (configFromSharePayload(badLocB64)) fail("share should reject invalid lat");

const invalidPayload = configFromSharePayload("!!!");
if (invalidPayload) fail("share should reject garbage payload");

const huge = "a".repeat(15_000);
if (configFromSharePayload(huge)) fail("share should reject oversized payload");

const autoRunUrl = buildScenarioShareUrl(
  { ...base, yieldKt: 20 },
  { autoRun: true, origin: "https://austinbuhltech.com/play/ground-zero/" }
);
if (!autoRunUrl?.includes("run=1")) fail("share url should include run=1 when requested");

const legacyStored = normalizeScenarioConfig({
  yieldKt: 50,
  burst: "surface",
  location: { lat: 40, lon: -74 },
  windDirectionDeg: 90,
});
if (legacyStored.windSpeedKmh !== defaultScenario().windSpeedKmh) {
  fail("normalize should default wind speed for legacy saves");
}

const surfaceRun = runSimulation({
  ...base,
  burst: "surface",
  yieldKt: 100,
  timelinePhase: 3,
});
if (!surfaceRun.ok) fail("surface burst failed");
if (!exposureZoneKeys(surfaceRun.result).includes("fallout")) {
  fail("expected fallout in exposure zone keys for surface burst");
}
if (!exposureZoneKeys(surfaceRun.result).includes("radiation")) {
  fail("expected radiation in exposure zone keys");
}

if (Math.abs(fireballRadiusKm(15) - 0.148) > 0.01) fail("fireball formula drift");
if (Math.abs(overpressureRadiusKm(15, 5) - 0.863) > 0.02) fail("5 psi formula drift");

const goldenPath = join(dirname(fileURLToPath(import.meta.url)), "golden-radii.json");
const golden = JSON.parse(readFileSync(goldenPath, "utf-8")) as {
  toleranceKm: number;
  cases: Array<{
    modelId: string;
    yieldKt: number;
    burst: "air" | "surface";
    timelinePhase: number;
    zones: Record<string, number>;
  }>;
};

for (const c of golden.cases) {
  const out = runSimulation({
    ...base,
    mode: "scientific",
    scientificModelId: c.modelId,
    yieldKt: c.yieldKt,
    burst: c.burst,
    timelinePhase: c.timelinePhase,
  });
  if (!out.ok) fail(`golden case yield ${c.yieldKt}: ${out.errors.join("; ")}`);
  for (const [key, expected] of Object.entries(c.zones)) {
    const z = out.result.zones.find((zz) => zz.key === key);
    if (!z) fail(`golden missing zone ${key}`);
    if (Math.abs(z.radiusKm - expected) > golden.toleranceKm) {
      fail(`golden ${c.modelId} ${c.yieldKt}kt ${key}: got ${z.radiusKm.toFixed(3)} want ${expected}`);
    }
  }
}

const mega = runSimulation({ ...base, yieldKt: 15_000, mode: "visual", timelinePhase: 2 });
if (!mega.ok) fail("15 Mt run failed");
const mod15 = mega.result.zones.find((z) => z.key === "moderateBlast");
const mod15kt = a.ok ? a.result.zones.find((z) => z.key === "moderateBlast") : null;
if (!mod15 || !mod15kt || mod15.radiusKm <= mod15kt.radiusKm * 5) {
  fail(`15 Mt should dwarf 15 kt moderate blast: got ${mod15?.radiusKm} vs ${mod15kt?.radiusKm}`);
}

for (const w of REAL_WEAPON_PRESETS) {
  const d = weaponScenarioDefaults(w);
  const out = runSimulation({
    ...base,
    mode: "scientific",
    yieldKt: d.yieldKt,
    burst: d.burst,
    airburstHeight: d.airburstHeight,
    timelinePhase: 2,
  });
  if (!out.ok) fail(`weapon ${w.id}: ${out.errors.join("; ")}`);
  if (out.result.config.yieldKt !== w.yieldKt) fail(`weapon ${w.id} yield mismatch`);
}

const plume = falloutPlume({ lat: 40, lon: -74 }, 40, 0);
const ring = plume.features[0]?.geometry.coordinates[0] ?? [];
const lats = ring.map((c) => c[1]);
const south = Math.min(...lats);
const north = Math.max(...lats);
const down = downwindBearingDeg(0);
if (down !== 180) fail(`wind from north should blow south, got bearing ${down}`);
if (!(south < 40 - 0.25 && north < 40 + 0.05)) {
  fail(`fallout plume should extend south of GZ when wind from north: lats ${south.toFixed(2)}..${north.toFixed(2)}`);
}

console.log("ground-zero sim smoke ok");