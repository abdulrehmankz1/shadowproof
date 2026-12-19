import * as fc from "fast-check";

/** A property of the function's result, checked for one input. Returns true when it holds. */
export type Property<A extends unknown[], R> = (args: A, result: R) => boolean;

/**
 * A proved twin of one function in your code.
 *
 * `oracle` is the twin's code in TypeScript; it follows the same steps as the
 * Rattle crate in `rattle`, whose contract the Rattle compiler proves.
 * `contract` restates that crate's `ensures` clauses as checks, so ShadowProof
 * can test your function against them even where the two disagree on details.
 */
export interface Twin<A extends unknown[] = unknown[], R = unknown> {
  /** The function under test, as `path/to/file.ts#exportName`, relative to the twin file. */
  target: string;
  /** What the function promises, in one sentence. */
  summary: string;
  /** Inputs to try. Keep them inside the function's documented domain (the crate's `requires`). */
  inputs: fc.Arbitrary<A>;
  /** The twin's implementation. */
  oracle: (...args: A) => R;
  /** The crate's `ensures` clauses as checks, keyed by clause name. */
  contract: Record<string, Property<A, R>>;
  /** How to compare results. Defaults to structural equality. */
  equals?: (actual: R, expected: R) => boolean;
  /** The Rattle crate for this twin, relative to the twin file. */
  rattle?: string;
}

/** Declares a twin. The type parameters are inferred from `inputs` and `oracle`. */
export function defineTwin<A extends unknown[], R>(twin: Twin<A, R>): Twin<A, R> {
  return twin;
}

export { fc };
