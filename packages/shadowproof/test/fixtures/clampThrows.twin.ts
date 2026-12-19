import { defineTwin, fc } from "shadowproof";

export default defineTwin({
  target: "./math.ts#clampThrows",
  summary: "The result is x, pulled into [lo, hi].",
  inputs: fc.tuple(fc.integer({ min: -1000, max: 1000 }), fc.integer({ min: -10, max: 0 }), fc.integer({ min: 0, max: 10 })),
  oracle: (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x),
  contract: {
    in_range: ([, lo, hi], r) => r >= lo && r <= hi,
  },
});
