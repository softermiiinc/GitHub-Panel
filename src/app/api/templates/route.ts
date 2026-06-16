import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { getSetting, setSetting } from "@/lib/settings";
import { addTeamMember } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";
import { apiError, safeJson } from "@/lib/api-error";

export interface OnboardingTemplate {
  id: string;
  name: string;
  description: string;
  teams: { slug: string; role: "member" | "maintainer" }[];
}

async function getTemplates(): Promise<OnboardingTemplate[]> {
  const raw = await getSetting("onboarding_templates");
  if (!raw) return [];
  try { return JSON.parse(raw); } catch { return []; }
}

async function saveTemplates(templates: OnboardingTemplate[]) {
  await setSetting("onboarding_templates", JSON.stringify(templates));
}

// GET /api/templates — list all onboarding templates
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  try {
    const templates = await getTemplates();
    return NextResponse.json(templates);
  } catch (err: unknown) {
    return apiError(err, "Failed to load templates");
  }
}

// POST /api/templates — create or apply a template
export async function POST(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;

  try {
    // Apply template to a user
    if (body.action === "apply") {
      const { templateId, username } = body;
      if (!templateId || !username) {
        return NextResponse.json({ error: "templateId and username required" }, { status: 400 });
      }

      const templates = await getTemplates();
      const template = templates.find((t) => t.id === templateId);
      if (!template) {
        return NextResponse.json({ error: "Template not found" }, { status: 404 });
      }

      let success = 0, failed = 0;
      for (const team of template.teams) {
        try {
          await addTeamMember(team.slug, username, team.role);
          success++;
        } catch { failed++; }
      }

      await logAction({
        action: "apply_onboarding_template",
        target: username,
        details: { template: template.name, teams: template.teams.length, success, failed },
        status: "success",
        panelUserId: session.user.id,
      });

      await notifyOwner(
        `${session.user.githubUsername} applied template "${template.name}" to ${username} (${success} teams added)`,
        "apply_onboarding_template",
        username
      );

      return NextResponse.json({ success, failed, total: template.teams.length });
    }

    // Create/update template
    const { name, description, teams } = body;
    if (!name || !teams?.length) {
      return NextResponse.json({ error: "name and teams[] required" }, { status: 400 });
    }

    const templates = await getTemplates();
    const newTemplate: OnboardingTemplate = {
      id: Date.now().toString(36),
      name,
      description: description || "",
      teams,
    };
    templates.push(newTemplate);
    await saveTemplates(templates);

    return NextResponse.json(newTemplate);
  } catch (err: unknown) {
    return apiError(err, "Failed to process template");
  }
}

// DELETE /api/templates — delete a template
export async function DELETE(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { data: body, error: jsonError2 } = await safeJson(req);
  if (jsonError2) return jsonError2;
  const { templateId } = body;
  if (!templateId) {
    return NextResponse.json({ error: "templateId required" }, { status: 400 });
  }

  try {
    const templates = await getTemplates();
    const filtered = templates.filter((t) => t.id !== templateId);
    await saveTemplates(filtered);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return apiError(err, "Failed to delete template");
  }
}
