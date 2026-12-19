import { defineTwin, fc } from "shadowproof";

export default defineTwin({
  target: "../src/billing.ts#splitInvoice",
  summary: "One share per weight, the shares add up to the total, and each is within a cent of its exact proportion.",
  inputs: fc.tuple(fc.integer({ min: 0, max: 10_000_000 }), fc.array(fc.integer({ min: 1, max: 100 }), { minLength: 1, maxLength: 8 })),
  // Floor every share, then give the cents that are left, one each, to the
  // shares that rounding cut short, in order. There are never more cents left
  // than such shares, so no share moves a whole cent from its exact value.
  oracle: (total, weights) => {
    const sum = weights.reduce((a, b) => a + b, 0);
    const shares = weights.map((w) => Math.floor((total * w) / sum));
    let left = total - shares.reduce((a, b) => a + b, 0);
    for (let i = 0; i < weights.length && left > 0; i++) {
      if ((total * weights[i]!) % sum !== 0) {
        shares[i]! += 1;
        left -= 1;
      }
    }
    return shares;
  },
  contract: {
    count: ([, weights], shares) => shares.length === weights.length,
    adds_up: ([total], shares) => shares.reduce((a, b) => a + b, 0) === total,
    near_exact: ([total, weights], shares) => {
      const sum = weights.reduce((a, b) => a + b, 0);
      return shares.every((s, i) => Math.abs(s * sum - total * weights[i]!) < sum);
    },
  },
  rattle: "split-invoice",
});
