export type Token = { text: string; changed: boolean };

const TOKEN = /-?\d+(?:\.\d+)?(?:e[+-]?\d+)?|"(?:[^"\\]|\\.)*"|[A-Za-z_$][\w$]*|\s+|./g;

function tokens(s: string): string[] {
  return s.match(TOKEN) ?? [];
}

/**
 * Marks the parts of `actual` that differ from `expected`. Values printed by
 * fast-check line up token for token when only some numbers differ, which is
 * the common case; when they don't line up, the whole value is marked.
 */
export function diff(expected: string | undefined, actual: string): Token[] {
  if (expected === undefined) return [{ text: actual, changed: false }];
  const a = tokens(actual);
  const e = tokens(expected);
  if (a.length !== e.length) return [{ text: actual, changed: actual !== expected }];
  return a.map((text, i) => ({ text, changed: text !== e[i] }));
}
