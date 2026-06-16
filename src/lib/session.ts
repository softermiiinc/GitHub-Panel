import { NextResponse } from "next/server";
import type { Session } from "next-auth";
import { auth } from "@/lib/auth";
import { getUserRole, meetsMinRole, type PanelRole } from "@/lib/roles";
import { prisma } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";

interface AuthenticatedSession {
  session: Session & { userRole: PanelRole };
  error: null;
}

interface UnauthenticatedSession {
  session: null;
  error: NextResponse;
}

/**
 * Get authenticated session with role.
 * Checks: JWT valid → user active in DB → rate limit → resolve role.
 */
export async function getAuthenticatedSession(): Promise<AuthenticatedSession | UnauthenticatedSession> {
  const session = await auth();

  if (!session?.user?.id) {
    return {
      session: null,
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  // Session revocation: check user is still active in DB
  const panelUser = await prisma.panelUser.findUnique({
    where: { id: session.user.id },
    select: { active: true },
  });

  if (!panelUser || !panelUser.active) {
    return {
      session: null,
      error: NextResponse.json({ error: "Account deactivated" }, { status: 403 }),
    };
  }

  // Rate limiting
  const rateCheck = checkRateLimit(session.user.id);
  if (!rateCheck.allowed) {
    return {
      session: null,
      error: NextResponse.json(
        { error: "Too many requests. Please wait a moment." },
        { status: 429 }
      ),
    };
  }

  const userRole = await getUserRole(session.user.githubUsername);

  return {
    session: Object.assign(session, { userRole }),
    error: null,
  };
}

/**
 * Check if session meets minimum role. Returns 403 response if not.
 */
export function assertMinRole(
  userRole: PanelRole,
  minRole: PanelRole
): NextResponse | null {
  if (!meetsMinRole(userRole, minRole)) {
    return NextResponse.json(
      { error: `Requires ${minRole} role or higher` },
      { status: 403 }
    );
  }
  return null;
}

/**
 * Billing access gate: GitHub org owners OR users explicitly listed in
 * AUTO_ADMIN_USERS env var. Independent of the panel RBAC — owner-promoted
 * admins via the Panel Users UI do NOT get billing access unless their
 * username is in AUTO_ADMIN_USERS.
 */
export function hasBillingAccess(
  githubUsername: string,
  userRole: PanelRole
): boolean {
  if (userRole === "owner") return true;
  const autoAdminUsers = (process.env.AUTO_ADMIN_USERS || "")
    .split(",")
    .map((u) => u.trim().toLowerCase())
    .filter(Boolean);
  return autoAdminUsers.includes(githubUsername.toLowerCase());
}

/**
 * Returns 403 response if the session doesn't meet billing access criteria.
 */
export function assertBillingAccess(
  githubUsername: string,
  userRole: PanelRole
): NextResponse | null {
  if (!hasBillingAccess(githubUsername, userRole)) {
    return NextResponse.json(
      { error: "Billing access denied" },
      { status: 403 }
    );
  }
  return null;
}
