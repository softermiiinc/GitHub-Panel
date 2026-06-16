import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { getAllSettings, setSetting } from "@/lib/settings";
import { logAction } from "@/lib/audit";
import { apiError, safeJson } from "@/lib/api-error";

// GET /api/settings — get all panel settings
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  try {
    const settings = await getAllSettings();
    return NextResponse.json(settings);
  } catch (err: unknown) {
    return apiError(err, "Failed to load settings");
  }
}

// PUT /api/settings — update a setting (owner only)
export async function PUT(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "owner");
  if (roleError) return roleError;

  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;
  const { key, value } = body;

  if (!key || typeof key !== "string") {
    return NextResponse.json({ error: "Key required" }, { status: 400 });
  }

  try {
    const stringValue = typeof value === "string" ? value : JSON.stringify(value);
    await setSetting(key, stringValue);

    await logAction({
      action: "update_setting",
      target: key,
      details: { value: stringValue },
      status: "success",
      panelUserId: session.user.id,
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return apiError(err, "Failed to update setting");
  }
}
