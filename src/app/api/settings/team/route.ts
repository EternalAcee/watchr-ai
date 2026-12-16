import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireOrgManager } from "@/lib/watchr/auth";
import { addTeammate } from "@/lib/watchr/workspace";
import { jobRoleOptions } from "@/lib/watchr/types";

const schema = z.object({
  email: z.string().email(),
  displayName: z.string().trim().min(1).max(100),
  jobRole: z.enum(jobRoleOptions),
  accessLevel: z.enum(["admin", "member"]),
});

export async function POST(request: NextRequest) {
  try {
    const session = await requireOrgManager();
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Check the teammate details." }, { status: 400 });
    }
    const result = await addTeammate({
      orgId: session.orgId,
      ...parsed.data,
    });
    return NextResponse.json({
      ok: true,
      email: parsed.data.email,
      temporaryPassword: result.temporaryPassword,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}
