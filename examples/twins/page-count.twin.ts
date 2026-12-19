import { defineTwin, fc } from "shadowproof";

export default defineTwin({
  target: "../src/billing.ts#pageCount",
  summary: "Enough pages for every item, and no empty page at the end.",
  inputs: fc.tuple(fc.integer({ min: 0, max: 1_000_000 }), fc.integer({ min: 1, max: 500 })),
  oracle: (total, size) => Math.floor((total + size - 1) / size),
  contract: {
    covers: ([total, size], pages) => pages * size >= total,
    no_empty_page: ([total, size], pages) => pages === 0 || (pages - 1) * size < total,
  },
  rattle: "page-count",
});
