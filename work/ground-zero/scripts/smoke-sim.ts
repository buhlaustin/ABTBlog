import { defaultScenario } from "../src/engine/scenario/defaults";
import { runSimulation } from "../src/engine/simulation/runSimulation";
import { compareResults } from "../src/engine/simulation/compare";

function fail(msg: string): never {
  console.error(`ground-zero sim smoke: ${msg}`);
  process.exit(1);
}

const base = defaultScenario();
base.location = { lat: 40.7128, lon: -74.006, label: "NYC (test)" };

const a = runSimulation({ ...base, yieldKt: 15, mode: "scientific" });
if (!a.ok) fail(a.errors.join("; "));
const b = runSimulation({ ...base, yieldKt: 100, mode: "scientific" });
if (!b.ok) fail(b.errors.join("; "));

const moderateA = a.result.zones.find((z) => z.key === "moderateBlast")!;
const moderateB = b.result.zones.find((z) => z.key === "moderateBlast")!;
if (moderateB.radiusKm <= moderateA.radiusKm) fail("expected larger yield → larger moderate blast radius");

const cmp = compareResults(a.result, b.result);
if (cmp.layerDeltas.length < 3) fail("expected layer deltas");

const visual = runSimulation({ ...base, mode: "visual" });
if (!visual.ok) fail("visual mode failed");

import { parseScenarioFile } from "../src/utils/scenarioIo";
import { encodeScenarioSharePayload, configFromSharePayload } from "../src/utils/shareUrl";
import { exposureZoneKeys } from "../src/engine/simulation/populationExposure";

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

const surfaceRun = runSimulation({ ...base, burst: "surface", yieldKt: 100 });
if (!surfaceRun.ok) fail("surface burst failed");
const surfaceKeys = exposureZoneKeys(surfaceRun.result, "surface");
if (!surfaceKeys.includes("fallout")) fail("expected fallout in exposure zone keys for surface burst");

console.log("ground-zero sim smoke ok");