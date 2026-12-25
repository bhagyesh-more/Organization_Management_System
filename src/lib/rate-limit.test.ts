import { beforeEach, describe, expect, it } from "vitest";
import { checkRateLimit, clearRateLimitBuckets } from "./rate-limit";

describe("checkRateLimit", () => {
  beforeEach(() => clearRateLimitBuckets());

  it("allows requests within window and blocks once limit is reached", () => {
    const now = 1_000_000;
    expect(checkRateLimit("ip:1", 2, 10_000, now).allowed).toBe(true);
    expect(checkRateLimit("ip:1", 2, 10_000, now + 100).allowed).toBe(true);
    expect(checkRateLimit("ip:1", 2, 10_000, now + 200).allowed).toBe(false);
    // Resets after window elapses
    expect(checkRateLimit("ip:1", 2, 10_000, now + 10_001).allowed).toBe(true);
  });
});
