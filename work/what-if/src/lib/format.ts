import type { Stats } from "@/engine/types";

export function formatMoney(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);
}

export function statLabel(key: keyof Stats): string {
  const labels: Record<keyof Stats, string> = {
    money: "Savings",
    education: "Education",
    career: "Career",
    wellbeing: "Wellbeing",
    social: "Social",
    growth: "Growth",
  };
  return labels[key];
}