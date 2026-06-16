import { describe, it, expect } from "vitest";

// Test escapeMarkdown logic (not exported, reimplemented)
function escapeMarkdown(text: string): string {
  return text.replace(/[*_~`|\\]/g, (ch) => `\\${ch}`);
}

describe("escapeMarkdown", () => {
  it("escapes asterisks", () => {
    expect(escapeMarkdown("**bold**")).toBe("\\*\\*bold\\*\\*");
  });

  it("escapes underscores", () => {
    expect(escapeMarkdown("_italic_")).toBe("\\_italic\\_");
  });

  it("escapes backticks", () => {
    expect(escapeMarkdown("`code`")).toBe("\\`code\\`");
  });

  it("escapes pipes", () => {
    expect(escapeMarkdown("a|b")).toBe("a\\|b");
  });

  it("escapes backslashes", () => {
    expect(escapeMarkdown("a\\b")).toBe("a\\\\b");
  });

  it("escapes tildes", () => {
    expect(escapeMarkdown("~~strike~~")).toBe("\\~\\~strike\\~\\~");
  });

  it("passes through normal text", () => {
    expect(escapeMarkdown("hello world 123")).toBe("hello world 123");
  });

  it("handles empty string", () => {
    expect(escapeMarkdown("")).toBe("");
  });

  it("handles mixed special characters", () => {
    expect(escapeMarkdown("*_~`|\\")).toBe("\\*\\_\\~\\`\\|\\\\");
  });
});

describe("sendDiscordWebhook", () => {
  it("returns ok:true on successful fetch", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response("ok", { status: 200 });

    const { sendDiscordWebhook } = await import("@/lib/notify");
    const result = await sendDiscordWebhook("https://example.com/webhook", "test");
    expect(result.ok).toBe(true);

    globalThis.fetch = originalFetch;
  });

  it("returns ok:false with error on HTTP failure", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response("error", { status: 500 });

    const { sendDiscordWebhook } = await import("@/lib/notify");
    const result = await sendDiscordWebhook("https://example.com/webhook", "test");
    expect(result.ok).toBe(false);
    expect(result.error).toBe("HTTP 500");

    globalThis.fetch = originalFetch;
  });

  it("returns ok:false with error on network failure", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => { throw new Error("Network error"); };

    const { sendDiscordWebhook } = await import("@/lib/notify");
    const result = await sendDiscordWebhook("https://example.com/webhook", "test");
    expect(result.ok).toBe(false);
    expect(result.error).toBe("Network error");

    globalThis.fetch = originalFetch;
  });
});
