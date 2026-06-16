import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

// In-memory IP rate limiter for middleware (Edge runtime compatible)
const ipWindows = new Map<string, number[]>();
const IP_WINDOW_MS = 60 * 1000;
const IP_MAX_REQUESTS = 20;

function checkIpRate(ip: string): boolean {
  const now = Date.now();
  let timestamps = ipWindows.get(ip) || [];
  timestamps = timestamps.filter((t) => now - t < IP_WINDOW_MS);
  if (timestamps.length >= IP_MAX_REQUESTS) return false;
  timestamps.push(now);
  ipWindows.set(ip, timestamps);
  return true;
}

// Clean up every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, timestamps] of ipWindows) {
    const valid = timestamps.filter((t) => now - t < IP_WINDOW_MS);
    if (valid.length === 0) ipWindows.delete(key);
    else ipWindows.set(key, valid);
  }
}, 5 * 60 * 1000);

export async function middleware(request: NextRequest) {
  const response = NextResponse.next();

  // Security headers
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-XSS-Protection", "1; mode=block");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  response.headers.set("Cross-Origin-Resource-Policy", "same-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  );
  const isDev = process.env.NODE_ENV === "development";
  response.headers.set(
    "Content-Security-Policy",
    isDev
      ? "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' https://avatars.githubusercontent.com data:; connect-src 'self' ws://localhost:*"
      : "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' https://avatars.githubusercontent.com data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
  );

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

  // IP rate limiting on login/OAuth routes (not session checks)
  const isPublicRoute =
    request.nextUrl.pathname === "/" ||
    request.nextUrl.pathname.startsWith("/login") ||
    request.nextUrl.pathname.startsWith("/api/auth");

  const isRateLimitedRoute =
    request.nextUrl.pathname.startsWith("/login") ||
    (request.nextUrl.pathname.startsWith("/api/auth") &&
      !request.nextUrl.pathname.endsWith("/session"));

  if (!isDev && isRateLimitedRoute) {
    if (!checkIpRate(ip)) {
      return NextResponse.json(
        { error: "Too many requests. Try again later." },
        { status: 429 }
      );
    }
  }

  // Origin validation on mutation requests (non-GET)
  if (!isDev && request.method !== "GET" && request.method !== "HEAD") {
    const origin = request.headers.get("origin");
    const host = request.headers.get("host");
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== host) {
          return NextResponse.json(
            { error: "Cross-origin request rejected" },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json(
          { error: "Invalid origin" },
          { status: 403 }
        );
      }
    }
  }

  // Auth check — redirect unauthenticated to login
  if (!isPublicRoute) {
    // Behind proxies/CDN, cookie security inference can be wrong.
    // Try secure cookie first (production HTTPS), then fallback.
    let token = await getToken({
      req: request,
      secret: process.env.AUTH_SECRET,
      secureCookie: process.env.NODE_ENV === "production",
    });
    if (!token) {
      token = await getToken({
        req: request,
        secret: process.env.AUTH_SECRET,
        secureCookie: false,
      });
    }
    if (!token) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
