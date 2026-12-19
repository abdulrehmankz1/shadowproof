import { describe, expect, it } from "vitest";
import { diff } from "./diff";

describe("diff", () => {
  it("marks only the numbers that differ", () => {
    const marked = diff("[620856,269037,517379]", "[620855,269037,517379]").filter((t) => t.changed);
    expect(marked.map((t) => t.text)).toEqual(["620855"]);
  });

  it("marks the whole value when the shapes differ", () => {
    expect(diff("[1,2]", "[1,2,3]")).toEqual([{ text: "[1,2,3]", changed: true }]);
  });

  it("marks nothing without an expected value", () => {
    expect(diff(undefined, "throws RangeError")).toEqual([{ text: "throws RangeError", changed: false }]);
  });
});
