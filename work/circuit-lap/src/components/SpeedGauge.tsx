import { useEffect, useRef } from "react";
import { arcadeGear, fakeRpm, SPEED_MAX_KMH } from "@/lib/arcadeDash";

interface Props {
  speedKmh: number;
  throttle: number;
  braking: boolean;
}

const SIZE = 152;
const R = 62;

export function SpeedGauge({ speedKmh, throttle, braking }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gear = arcadeGear(speedKmh);
  const rpm = fakeRpm(speedKmh, gear);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cx = SIZE / 2;
    const cy = SIZE / 2 + 4;
    const start = Math.PI * 0.78;
    const end = Math.PI * 2.22;
    const ratio = Math.min(1, speedKmh / SPEED_MAX_KMH);
    const needle = start + (end - start) * ratio;
    const rpmRatio = Math.min(1, (rpm - 800) / (6400 - 800));
    const rpmNeedle = start + (end - start) * rpmRatio;

    ctx.clearRect(0, 0, SIZE, SIZE);

    const ring = ctx.createLinearGradient(0, 0, SIZE, SIZE);
    ring.addColorStop(0, "rgba(12, 18, 28, 0.94)");
    ring.addColorStop(1, "rgba(6, 10, 18, 0.96)");
    ctx.fillStyle = ring;
    ctx.strokeStyle = "rgba(120, 200, 255, 0.32)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(cx, cy, R + 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(40, 55, 78, 0.95)";
    ctx.beginPath();
    ctx.arc(cx, cy, R, start, end);
    ctx.stroke();

    const sweep = ctx.createConicGradient(start, cx, cy);
    sweep.addColorStop(0, "#1ee6ff");
    sweep.addColorStop(0.45, "#ff4fd8");
    sweep.addColorStop(0.85, "#ff8844");
    sweep.addColorStop(1, "#ff2233");
    ctx.strokeStyle = sweep;
    ctx.beginPath();
    ctx.arc(cx, cy, R, start, needle);
    ctx.stroke();

    ctx.lineWidth = 2.25;
    ctx.strokeStyle = "rgba(255, 220, 255, 0.85)";
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(needle) * (R - 4), cy + Math.sin(needle) * (R - 4));
    ctx.stroke();

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(130, 180, 255, 0.55)";
    ctx.beginPath();
    ctx.moveTo(cx, cy + 2);
    ctx.lineTo(cx + Math.cos(rpmNeedle) * (R - 18), cy + 2 + Math.sin(rpmNeedle) * (R - 18));
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.textAlign = "center";
    ctx.font = "bold 26px system-ui, sans-serif";
    ctx.fillText(String(speedKmh), cx, cy + 2);
    ctx.font = "600 9px system-ui, sans-serif";
    ctx.fillStyle = "rgba(180, 210, 255, 0.75)";
    ctx.fillText("km/h", cx, cy + 14);

    ctx.font = "bold 20px system-ui, sans-serif";
    ctx.fillStyle = "#7cf4ff";
    ctx.fillText(String(gear), cx - 44, cy + 30);
    ctx.font = "600 8px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fillText("GEAR", cx - 44, cy + 40);

    ctx.font = "600 11px ui-monospace, monospace";
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.textAlign = "right";
    ctx.fillText(`${(rpm / 1000).toFixed(1)}k`, cx + 48, cy + 34);

    if (throttle > 0.12) {
      ctx.textAlign = "center";
      ctx.font = "600 7px system-ui";
      ctx.fillStyle = "rgba(80, 255, 170, 0.9)";
      ctx.fillText("PWR", cx + 44, cy + 42);
    }
    if (braking) {
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255, 120, 140, 0.95)";
      ctx.fillText("BRK", cx - 44, cy + 50);
    }
  }, [speedKmh, throttle, braking, gear, rpm]);

  return (
    <div className="cl-speed-gauge-wrap" aria-hidden="true">
      <canvas ref={canvasRef} className="cl-speed-gauge" width={SIZE} height={SIZE} />
    </div>
  );
}