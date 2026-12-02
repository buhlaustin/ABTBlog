export type QaMode = {
  enabled: boolean;
  aiOnly: boolean;
  timeScale: number;
  freezePlayer: boolean;
  logFinishes: boolean;
};

export function parseQaMode(search = globalThis.location?.search ?? ""): QaMode {
  const params = new URLSearchParams(search);
  if (params.get("qa") !== "1") {
    return { enabled: false, aiOnly: false, timeScale: 1, freezePlayer: false, logFinishes: false };
  }
  const speed = Number(params.get("speed") ?? "1");
  const aiOnly = params.get("ai") === "1" || params.get("aionly") === "1";
  return {
    enabled: true,
    aiOnly,
    timeScale: Number.isFinite(speed) && speed > 0 ? Math.min(8, speed) : 1,
    freezePlayer: aiOnly || params.get("freeze") === "1",
    logFinishes: true,
  };
}