import { describe, it, expect } from "vitest";
import { apiError } from "../api-error";
import { SafetyError } from "../safety";

describe("apiError", () => {
  it("returns SafetyError message with 400", async () => {
    const response = apiError(new SafetyError("Cannot remove owner"), "fallback");
    const body = await response.json();
    expect(response.status).toBe(400);
    expect(body.error).toBe("Cannot remove owner");
  });

  it("returns generic fallback for unknown errors", async () => {
    const response = apiError(new Error("internal db failure"), "Something went wrong");
    const body = await response.json();
    expect(response.status).toBe(500);
    expect(body.error).toBe("Something went wrong");
    expect(body.error).not.toContain("internal db failure");
  });

  it("returns 404 for not found errors", async () => {
    const response = apiError(new Error("Resource not found"));
    const body = await response.json();
    expect(response.status).toBe(404);
    expect(body.error).toBe("Resource not found");
  });

  it("returns 409 for already exists errors", async () => {
    const response = apiError(new Error("A pending approval already exists for remove_member on user1"));
    expect(response.status).toBe(409);
    const body = await response.json();
    expect(body.error).toContain("already exists");
  });

  it("returns message for Cannot errors (approval blocks)", async () => {
    const response = apiError(new Error("Cannot approve your own request"));
    const body = await response.json();
    expect(response.status).toBe(400);
    expect(body.error).toBe("Cannot approve your own request");
  });

  it("handles non-Error objects", async () => {
    const response = apiError("string error", "fallback");
    const body = await response.json();
    expect(response.status).toBe(500);
    expect(body.error).toBe("fallback");
  });
});
