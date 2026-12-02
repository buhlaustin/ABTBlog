/**
 * Bakes the procedural hero coupe into public/models/hero-car.glb (free, in-repo asset).
 * Run: npm run bake:hero
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

class NodeFileReader {
  result: ArrayBuffer | null = null;
  onload: ((ev: { target: { result: ArrayBuffer } }) => void) | null = null;
  onloadend: (() => void) | null = null;
  readAsArrayBuffer(blob: Blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = buf;
      this.onload?.({ target: { result: buf } });
      this.onloadend?.();
    });
  }
}
(globalThis as unknown as { FileReader: typeof NodeFileReader }).FileReader =
  NodeFileReader as unknown as typeof FileReader;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, "..", "public", "models");
const outFile = path.join(outDir, "hero-car.glb");

async function exportGlb(group: THREE.Group): Promise<ArrayBuffer> {
  const exporter = new GLTFExporter();
  const result = await exporter.parseAsync(group, { binary: true });
  if (!(result instanceof ArrayBuffer)) throw new Error("Expected binary GLB");
  return result;
}

async function main() {
  const { buildRealisticCar } = await import("../src/race/carMesh.ts");
  const { group } = buildRealisticCar(
    { color: 0xd8dde6, blueprint: "gt_coupe" },
    { forExport: true }
  );
  group.name = "HeroCar";
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if ("map" in m && m.map instanceof THREE.Texture) m.map = null;
      }
    }
  });
  const buffer = await exportGlb(group);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outFile, Buffer.from(buffer));
  console.log(`Wrote ${outFile} (${buffer.byteLength} bytes)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});