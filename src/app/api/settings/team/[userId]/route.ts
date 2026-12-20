import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireOrgManager } from "@/lib/watchr/auth";
import { getWatchrService } from "@/lib/watchr/store";
import { jobRoleOptions } from "@/lib/watchr/types";

const patchSchema = z.object({
  jobRole: z.enum(jobRoleOptions).optional(),
  accessLevel: z.enum(["owner", "admin", "member"]).optional(),
  displayName: z.string().trim().min(1).max(100).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> },
) {
  try {
    const session = await requireOrgManager();
    const { userId } = await context.params;
    const parsed = patchSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid member update." }, { status: 400 });
    }
    const service = getWatchrService(session.orgId);
    const member = await service.updateMember(userId, parsed.data);
    const fields = Object.keys(parsed.data).filter(
      (key) => parsed.data[key as keyof typeof parsed.data] !== undefined,
    );
    if (fields.length) {
      await service.recordAudit({
        actor: session.email,
        eventType: "team.member_updated",
        message: `Team member ${member.email} updated: ${fields.join(", ")}.`,
        metadata: { userId, email: member.email, fields, changes: parsed.data },
      });
    }
    return NextResponse.json({ ok: true, member });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ userId: string }> },
) {
  try {
    const session = await requireOrgManager();
    const { userId } = await context.params;
    if (userId === session.id) {
      return NextResponse.json({ error: "You cannot remove yourself." }, { status: 400 });
    }
    const service = getWatchrService(session.orgId);
    const state = await service.getState();
    const target = state.members.find((item) => item.userId === userId);
    if (target?.accessLevel === "owner") {
      return NextResponse.json({ error: "The company owner cannot be removed." }, { status: 400 });
    }
    await service.removeMember(userId);
    await service.recordAudit({
      actor: session.email,
      eventType: "team.member_removed",
      message: `Removed ${target?.email ?? userId} from the team.`,
      metadata: { userId, email: target?.email ?? null },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}
