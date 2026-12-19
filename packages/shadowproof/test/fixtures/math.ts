export function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

export function clampThrows(x: number, lo: number, hi: number): number {
  if (x > 900) throw new RangeError("too big");
  return Math.min(hi, Math.max(lo, x));
}
