// Simple in-memory sliding window rate limiter
const windowMs = 60 * 1000; // 1 minute window
const maxRequests = 60; // 60 requests per minute per user

interface WindowEntry {
  timestamps: number[];
}

const windows = new Map<string, WindowEntry>();

// Clean up old entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of windows) {
    entry.timestamps = entry.timestamps.filter((t) => now - t < windowMs);
    if (entry.timestamps.length === 0) windows.delete(key);
  }
}, 5 * 60 * 1000);

function checkLimit(key: string, max: number): { allowed: boolean; remaining: number } {
  const now = Date.now();
  let entry = windows.get(key);

  if (!entry) {
    entry = { timestamps: [] };
    windows.set(key, entry);
  }

  entry.timestamps = entry.timestamps.filter((t) => now - t < windowMs);

  if (entry.timestamps.length >= max) {
    return { allowed: false, remaining: 0 };
  }

  entry.timestamps.push(now);
  return { allowed: true, remaining: max - entry.timestamps.length };
}

/** Rate limit authenticated users: 60 req/min per user ID */
export function checkRateLimit(userId: string): { allowed: boolean; remaining: number } {
  return checkLimit(`user:${userId}`, maxRequests);
}

/** Rate limit by IP for unauthenticated routes: 20 req/min per IP */
export function checkIpRateLimit(ip: string): { allowed: boolean; remaining: number } {
  return checkLimit(`ip:${ip}`, 20);
}

// Note: Failed login tracking is handled by IP rate limiting in middleware.ts
// The middleware limits auth routes to 20 req/min per IP, preventing brute-force.
