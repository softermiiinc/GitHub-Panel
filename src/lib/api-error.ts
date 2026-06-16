import { NextRequest, NextResponse } from "next/server";
import { SafetyError } from "./safety";

/**
 * Safely parse JSON body from request.
 * Returns parsed body or a 400 error response.
 */
export async function safeJson(
  req: NextRequest | Request
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<{ data: any; error?: never } | { data?: never; error: NextResponse }> {
  try {
    const data = await req.json();
    return { data };
  } catch {
    return { error: NextResponse.json({ error: "Invalid JSON body" }, { status: 400 }) };
  }
}

/**
 * Sanitize error for client response.
 * - SafetyError messages are safe to show (we wrote them)
 * - Everything else gets a generic message to avoid leaking internals
 */
export function apiError(err: unknown, fallback = "An error occurred"): NextResponse {
  if (err instanceof SafetyError) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }

  const message = err instanceof Error ? err.message : String(err);

  // Log full error server-side
  console.error("API error:", message);

  // Check for known safe error patterns
  if (message.includes("already exists")) {
    return NextResponse.json({ error: message }, { status: 409 });
  }
  if (message.includes("not found") || message.includes("Not Found")) {
    return NextResponse.json({ error: "Resource not found" }, { status: 404 });
  }
  if (message.includes("Cannot")) {
    return NextResponse.json({ error: message }, { status: 400 });
  }

  // Generic error — don't expose internals
  return NextResponse.json({ error: fallback }, { status: 500 });
}
