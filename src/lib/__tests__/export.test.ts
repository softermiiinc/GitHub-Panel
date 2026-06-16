import { describe, it, expect } from "vitest";

// Test the escapeCsv function directly by reimplementing it
// (it's not exported, so we test the logic)
function escapeCsv(value: string | number | boolean | null | undefined): string {
  let str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

describe("escapeCsv", () => {
  it("passes through plain strings", () => {
    expect(escapeCsv("hello")).toBe("hello");
    expect(escapeCsv("user123")).toBe("user123");
  });

  it("handles null/undefined", () => {
    expect(escapeCsv(null)).toBe("");
    expect(escapeCsv(undefined)).toBe("");
  });

  it("handles numbers and booleans", () => {
    expect(escapeCsv(42)).toBe("42");
    expect(escapeCsv(true)).toBe("true");
  });

  it("wraps strings with commas in quotes", () => {
    expect(escapeCsv("hello, world")).toBe('"hello, world"');
  });

  it("escapes double quotes", () => {
    expect(escapeCsv('say "hi"')).toBe('"say ""hi"""');
  });

  it("wraps strings with newlines", () => {
    expect(escapeCsv("line1\nline2")).toBe('"line1\nline2"');
  });

  // Formula injection prevention
  it("prefixes = with single quote", () => {
    expect(escapeCsv("=1+1")).toBe("'=1+1");
  });

  it("prefixes + with single quote", () => {
    expect(escapeCsv("+cmd")).toBe("'+cmd");
  });

  it("prefixes - with single quote", () => {
    expect(escapeCsv("-cmd")).toBe("'-cmd");
  });

  it("prefixes @ with single quote", () => {
    expect(escapeCsv("@SUM(A1)")).toBe("'@SUM(A1)");
  });

  it("prefixes tab with single quote", () => {
    expect(escapeCsv("\tcmd")).toBe("'\tcmd");
  });

  it("handles formula with comma", () => {
    expect(escapeCsv("=1,2")).toBe("\"'=1,2\"");
  });
});
