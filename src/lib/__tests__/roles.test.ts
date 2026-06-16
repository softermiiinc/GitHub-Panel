import { describe, it, expect } from "vitest";
import { meetsMinRole } from "../roles";

describe("meetsMinRole", () => {
  it("owner meets owner", () => {
    expect(meetsMinRole("owner", "owner")).toBe(true);
  });

  it("owner meets admin", () => {
    expect(meetsMinRole("owner", "admin")).toBe(true);
  });

  it("owner meets viewer", () => {
    expect(meetsMinRole("owner", "viewer")).toBe(true);
  });

  it("admin meets admin", () => {
    expect(meetsMinRole("admin", "admin")).toBe(true);
  });

  it("admin meets viewer", () => {
    expect(meetsMinRole("admin", "viewer")).toBe(true);
  });

  it("admin does NOT meet owner", () => {
    expect(meetsMinRole("admin", "owner")).toBe(false);
  });

  it("viewer meets viewer", () => {
    expect(meetsMinRole("viewer", "viewer")).toBe(true);
  });

  it("viewer does NOT meet admin", () => {
    expect(meetsMinRole("viewer", "admin")).toBe(false);
  });

  it("viewer does NOT meet owner", () => {
    expect(meetsMinRole("viewer", "owner")).toBe(false);
  });
});
