import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { isRateLimited, recordRequest, resetRateLimitStore } from "./rateLimit";

beforeEach(() => {
  resetRateLimitStore();
  vi.setSystemTime(new Date("2026-08-25T00:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("rate limiting", () => {
  it("is not limited before any requests", () => {
    expect(isRateLimited("1.2.3.4")).toBe(false);
  });

  it("limits after 3 requests in the same day", () => {
    recordRequest("1.2.3.4");
    recordRequest("1.2.3.4");
    recordRequest("1.2.3.4");
    expect(isRateLimited("1.2.3.4")).toBe(true);
  });

  it("does not limit a different ip", () => {
    recordRequest("1.2.3.4");
    recordRequest("1.2.3.4");
    recordRequest("1.2.3.4");
    expect(isRateLimited("5.6.7.8")).toBe(false);
  });

  it("resets the count on a new day", () => {
    recordRequest("1.2.3.4");
    recordRequest("1.2.3.4");
    recordRequest("1.2.3.4");
    vi.setSystemTime(new Date("2026-08-26T00:00:00Z"));
    expect(isRateLimited("1.2.3.4")).toBe(false);
  });
});
