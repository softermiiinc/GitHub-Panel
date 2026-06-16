import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { listMembers, listMembersWithout2FA, updateOrgSettings } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";
import { apiError, safeJson } from "@/lib/api-error";

// GET /api/security/2fa — 2FA compliance stats
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  try {
    const [allMembers, nonCompliant] = await Promise.all([
      listMembers(),
      listMembersWithout2FA(),
    ]);

    const total = allMembers.length;
    const nonCompliantCount = nonCompliant.length;
    const compliantCount = total - nonCompliantCount;
    const compliancePercent = total > 0 ? Math.round((compliantCount / total) * 100) : 100;

    return NextResponse.json({
      total,
      compliant: compliantCount,
      nonCompliant: nonCompliantCount,
      compliancePercent,
      nonCompliantMembers: nonCompliant.map((m) => ({
        login: m.login,
        avatar_url: m.avatar_url,
      })),
    });
  } catch (err: unknown) {
    return apiError(err, "Failed to fetch 2FA compliance data");
  }
}

// POST /api/security/2fa — toggle org 2FA requirement (owner only)
export async function POST(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "owner");
  if (roleError) return roleError;

  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;
  const { enabled } = body;

  if (typeof enabled !== "boolean") {
    return NextResponse.json({ error: "enabled (boolean) is required" }, { status: 400 });
  }

  try {
    await updateOrgSettings({ two_factor_requirement_enabled: enabled });

    await logAction({
      action: enabled ? "enable_2fa_requirement" : "disable_2fa_requirement",
      target: "organization",
      status: "success",
      panelUserId: session.user.id,
    });

    await notifyOwner(
      `${session.user.githubUsername} ${enabled ? "enabled" : "disabled"} 2FA requirement for the organization`,
      enabled ? "enable_2fa_requirement" : "disable_2fa_requirement",
      "organization"
    );

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return apiError(err, "Failed to update 2FA requirement");
  }
}
