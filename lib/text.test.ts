import { describe, it, expect } from "vitest";
import { trimToCharLimit } from "./text";

describe("trimToCharLimit", () => {
  it("returns the text unchanged when it is under the limit", () => {
    expect(trimToCharLimit("짧은 문장입니다.", 500)).toBe("짧은 문장입니다.");
  });

  it("returns the text unchanged when it is exactly at the limit", () => {
    const text = "가".repeat(500);
    expect(trimToCharLimit(text, 500)).toBe(text);
  });

  it("trims an over-length text down to the limit", () => {
    const trimmed = trimToCharLimit("가".repeat(600), 500);
    expect(trimmed).toHaveLength(500);
    expect(trimmed).toBe("가".repeat(500));
  });

  it("slices by code point so surrogate pairs are not cut in half", () => {
    // Each emoji is one code point but two UTF-16 units; a naive .slice(0, 3)
    // would leave a lone surrogate.
    const trimmed = trimToCharLimit("😀😀😀😀", 3);
    expect([...trimmed]).toHaveLength(3);
    expect(trimmed).toBe("😀😀😀");
  });
});
