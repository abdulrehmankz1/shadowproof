// A small billing module with the kind of bugs that pass code review.
// ShadowProof's examples run against this file; none of these bugs is planted
// in a way the tests in a normal project would catch.

/** Splits an invoice between cost centres in proportion to their weights. Amounts in cents. */
export function splitInvoice(totalCents: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => Math.round((totalCents * w) / sum));
}

/** Takes a percentage off a price in cents, rounding half up to the cent. */
export function applyDiscount(priceCents: number, percent: number): number {
  const dollars = priceCents / 100;
  const discounted = dollars * (1 - percent / 100);
  return Math.round(discounted * 100);
}

/** How many pages a list of `total` items needs at `pageSize` items a page. */
export function pageCount(total: number, pageSize: number): number {
  return Math.floor(total / pageSize) + 1;
}

/** The median delivery time, in days, of a non-empty list of orders. */
export function medianDays(days: number[]): number {
  const sorted = [...days].sort();
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}
