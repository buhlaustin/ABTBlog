import { useEffect, useRef } from "react";
import type { MinimapData } from "@/race/minimap";

interface Props {
  data: MinimapData | null;
}

const SIZE = 132;
const PAD = 10;

export function Minimap({ data }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data || data.outline.length < 2) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of data.outline) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    }
    for (const r of data.racers) {
      minX = Math.min(minX, r.x);
      maxX = Math.max(maxX, r.x);
      minZ = Math.min(minZ, r.z);
      maxZ = Math.max(maxZ, r.z);
    }
    const spanX = maxX - minX || 1;
    const spanZ = maxZ - minZ || 1;
    const inner = SIZE - PAD * 2;
    const scale = inner / Math.max(spanX, spanZ);
    const ox = (SIZE - spanX * scale) / 2;
    const oz = (SIZE - spanZ * scale) / 2;

    const mapX = (x: number) => ox + (x - minX) * scale;
    const mapY = (z: number) => oz + (z - minZ) * scale;

    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.fillStyle = "rgba(12, 18, 28, 0.82)";
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(0, 0, SIZE, SIZE, 8);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "rgba(90, 100, 112, 0.95)";
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    const first = data.outline[0]!;
    ctx.moveTo(mapX(first.x), mapY(first.z));
    for (let i = 1; i < data.outline.length; i++) {
      const p = data.outline[i]!;
      ctx.lineTo(mapX(p.x), mapY(p.z));
    }
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = "rgba(180, 190, 200, 0.35)";
    ctx.lineWidth = 2;
    ctx.stroke();

    for (const r of data.racers) {
      const px = mapX(r.x);
      const py = mapY(r.z);
      const tipLen = r.isPlayer ? 7 : 5;
      const ang = r.heading;
      const tipX = px + Math.sin(ang) * tipLen;
      const tipY = py + Math.cos(ang) * tipLen;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.isPlayer ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(px, py, r.isPlayer ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
      if (r.isPlayer) {
        ctx.strokeStyle = "rgba(255,255,255,0.85)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }, [data]);

  if (!data) return null;

  return (
    <div className="cl-minimap-wrap" aria-hidden="true">
      <canvas ref={canvasRef} className="cl-minimap" width={SIZE} height={SIZE} />
      <span className="cl-minimap-label">Map</span>
    </div>
  );
}