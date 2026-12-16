import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/watchr/auth";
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
    const session = await requireAdminSession();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = decisionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid decision payload.", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const result = await getWatchrService().decideAction(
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
