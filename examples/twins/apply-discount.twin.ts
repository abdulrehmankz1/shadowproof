import { defineTwin, fc } from "shadowproof";

export default defineTwin({
  target: "../src/billing.ts#applyDiscount",
  summary: "The discounted price is the exact price rounded half up to the cent, and never more than the original.",
  inputs: fc.tuple(fc.integer({ min: 0, max: 100_000_00 }), fc.integer({ min: 0, max: 100 })),
  // Whole cents only: price × (100 − percent) is exact, then round half up.
  oracle: (price, percent) => Math.floor((price * (100 - percent) + 50) / 100),
  contract: {
    not_above_price: ([price], result) => result <= price,
    half_up: ([price, percent], result) => {
      const exact = price * (100 - percent);
      return result * 100 - exact <= 50 && exact - result * 100 < 50;
    },
  },
  rattle: "apply-discount",
});
