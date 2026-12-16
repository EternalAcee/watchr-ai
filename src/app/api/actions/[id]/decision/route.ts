import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireOrgSession } from "@/lib/watchr/auth";
import { getWatchrService } from "@/lib/watchr/store";

const decisionSchema = z.object({
  decision: z.enum(["approve", "stop"]),
  reason: z.string().max(500).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireOrgSession();
    const { id } = await context.params;
    const parsed = decisionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid decision payload." }, { status: 400 });
    }
    const result = await getWatchrService(session.orgId).decideAction(
      id,
      parsed.data.decision,
      session.email,
      parsed.data.reason,
    );
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    const status =
      message === "Unauthorized"
        ? 401
        : message.includes("not found") || message.includes("no longer waiting")
          ? 404
          : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
