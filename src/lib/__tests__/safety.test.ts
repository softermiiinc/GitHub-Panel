import { describe, it, expect } from "vitest";
import { assertNotPromotingToOwner, assertRepoPermissionAllowed, SafetyError } from "../safety";

describe("assertNotPromotingToOwner", () => {
  it("throws on admin role", () => {
    expect(() => assertNotPromotingToOwner("admin")).toThrow(SafetyError);
  });

  it("does not throw on member role", () => {
    expect(() => assertNotPromotingToOwner("member")).not.toThrow();
  });

  it("does not throw on empty string", () => {
    expect(() => assertNotPromotingToOwner("")).not.toThrow();
  });
});

describe("assertRepoPermissionAllowed", () => {
  it("allows pull for admin role", () => {
    expect(assertRepoPermissionAllowed("pull", "admin")).toBe("pull");
  });

  it("allows push for admin role", () => {
    expect(assertRepoPermissionAllowed("push", "admin")).toBe("push");
  });

  it("allows triage for admin role", () => {
    expect(assertRepoPermissionAllowed("triage", "admin")).toBe("triage");
  });

  it("allows maintain for admin role", () => {
    expect(assertRepoPermissionAllowed("maintain", "admin")).toBe("maintain");
  });

  it("admin cannot set admin permission", () => {
    expect(() => assertRepoPermissionAllowed("admin", "admin")).toThrow(SafetyError);
    expect(() => assertRepoPermissionAllowed("admin", "admin")).toThrow("Only owners");
  });

  it("owner CAN set admin permission", () => {
    expect(assertRepoPermissionAllowed("admin", "owner")).toBe("admin");
  });

  it("owner can set any permission", () => {
    expect(assertRepoPermissionAllowed("pull", "owner")).toBe("pull");
    expect(assertRepoPermissionAllowed("push", "owner")).toBe("push");
    expect(assertRepoPermissionAllowed("maintain", "owner")).toBe("maintain");
    expect(assertRepoPermissionAllowed("admin", "owner")).toBe("admin");
  });

  it("throws on invalid permission for any role", () => {
    expect(() => assertRepoPermissionAllowed("superadmin", "owner")).toThrow(SafetyError);
    expect(() => assertRepoPermissionAllowed("superadmin", "admin")).toThrow(SafetyError);
  });

  it("throws on empty string", () => {
    expect(() => assertRepoPermissionAllowed("", "admin")).toThrow(SafetyError);
  });

  it("defaults to admin role when no role specified", () => {
    expect(assertRepoPermissionAllowed("push")).toBe("push");
    expect(() => assertRepoPermissionAllowed("admin")).toThrow(SafetyError);
  });
});
