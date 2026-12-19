import { defineTwin, fc } from "shadowproof";

export default defineTwin({
  target: "../src/billing.ts#medianDays",
  summary: "The median lies between the smallest and largest value, with as many values at or below it as at or above it.",
  inputs: fc.tuple(fc.array(fc.integer({ min: 0, max: 60 }), { minLength: 1, maxLength: 9 })),
  oracle: (days) => {
    const sorted = [...days].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
  },
  contract: {
    in_range: ([days], m) => m >= Math.min(...days) && m <= Math.max(...days),
    balanced: ([days], m) => 2 * days.filter((d) => d <= m).length >= days.length && 2 * days.filter((d) => d >= m).length >= days.length,
  },
  rattle: "median-days",
});
