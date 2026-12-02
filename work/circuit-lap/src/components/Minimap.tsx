import { useEffect, useRef } from "react";
import type { MinimapData } from "@/race/minimap";

interface Props {
  data: MinimapData | null;
}

const SIZE = 140;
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
    const panel = ctx.createLinearGradient(0, 0, 0, SIZE);
    panel.addColorStop(0, "rgba(22, 34, 52, 0.92)");
    panel.addColorStop(1, "rgba(10, 16, 26, 0.94)");
    ctx.fillStyle = panel;
    ctx.strokeStyle = "rgba(140, 190, 255, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(0.5, 0.5, SIZE - 1, SIZE - 1, 10);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    const first = data.outline[0]!;
    ctx.moveTo(mapX(first.x), mapY(first.z));
    for (let i = 1; i < data.outline.length; i++) {
      const p = data.outline[i]!;
      ctx.lineTo(mapX(p.x), mapY(p.z));
    }
    ctx.closePath();
    ctx.fillStyle = "rgba(45, 92, 62, 0.55)";
    ctx.fill();
    ctx.clip();

    ctx.fillStyle = "rgba(55, 62, 72, 0.85)";
    ctx.beginPath();
    ctx.moveTo(mapX(first.x), mapY(first.z));
    for (let i = 1; i < data.outline.length; i++) {
      const p = data.outline[i]!;
      ctx.lineTo(mapX(p.x), mapY(p.z));
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = "rgba(235, 240, 248, 0.4)";
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(mapX(first.x), mapY(first.z));
    for (let i = 1; i < data.outline.length; i++) {
      const p = data.outline[i]!;
      ctx.lineTo(mapX(p.x), mapY(p.z));
    }
    ctx.closePath();
    ctx.stroke();

    for (const r of data.racers) {
      if (r.isPlayer) continue;
      const px = mapX(r.x);
      const py = mapY(r.z);
      ctx.fillStyle = r.color;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const player = data.racers.find((r) => r.isPlayer);
    if (player) {
      const px = mapX(player.x);
      const py = mapY(player.z);
      const ang = player.heading;
      const tipX = px + Math.sin(ang) * 9;
      const tipY = py + Math.cos(ang) * 9;
      ctx.shadowColor = player.color;
      ctx.shadowBlur = 8;
      ctx.strokeStyle = player.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = player.color;
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }
  }, [data]);

  if (!data) return null;

  return (
    <div className="cl-minimap-wrap" aria-hidden="true">
      <canvas ref={canvasRef} className="cl-minimap" width={SIZE} height={SIZE} />
      <span className="cl-minimap-label">Track map</span>
    </div>
  );
}