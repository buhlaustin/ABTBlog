export interface Rng {
  next(): number;
  int(min: number, max: number): number;
  chance(p: number): boolean;
  fork(): Rng;
}

export function createRng(seed: number, step = 0): Rng {
  let s = (seed ^ (step * 2654435761)) >>> 0;
  let localStep = step;
  const api: Rng = {
    next() {
      s = (s * 1664525 + 1013904223) >>> 0;
      localStep += 1;
      return s / 0x100000000;
    },
    int(min: number, max: number) {
      return Math.floor(api.next() * (max - min + 1)) + min;
    },
    chance(p: number) {
      return api.next() < p;
    },
    fork() {
      return createRng(seed, localStep);
    },
  };
  return api;
}