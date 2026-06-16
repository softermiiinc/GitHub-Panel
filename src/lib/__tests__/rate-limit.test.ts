import { describe, it, expect } from "vitest";
import { checkRateLimit } from "../rate-limit";

describe("checkRateLimit", () => {
  it("allows first request", () => {
    const result = checkRateLimit("test-user-1");
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(59);
  });

  it("allows up to 60 requests", () => {
    const userId = "test-user-60";
    for (let i = 0; i < 59; i++) {
      checkRateLimit(userId);
    }
    const result = checkRateLimit(userId);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(0);
  });

  it("blocks 61st request", () => {
    const userId = "test-user-61";
    for (let i = 0; i < 60; i++) {
      checkRateLimit(userId);
    }
    const result = checkRateLimit(userId);
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it("different users have independent limits", () => {
    const userA = "test-independent-a";
    const userB = "test-independent-b";

    for (let i = 0; i < 60; i++) {
      checkRateLimit(userA);
    }

    const resultA = checkRateLimit(userA);
    const resultB = checkRateLimit(userB);

    expect(resultA.allowed).toBe(false);
    expect(resultB.allowed).toBe(true);
  });
});
