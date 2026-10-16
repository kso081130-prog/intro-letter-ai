import { describe, it, expect, beforeEach } from "vitest";
import { getSessionId } from "./session";

describe("getSessionId", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("creates a new id and persists it", () => {
    const id = getSessionId();
    expect(id).toBeTruthy();
    expect(window.localStorage.getItem("intro-letter-ai:session-id")).toBe(id);
  });

  it("returns the same id on repeated calls", () => {
    const first = getSessionId();
    const second = getSessionId();
    expect(second).toBe(first);
  });
});
