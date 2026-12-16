import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/watchr/auth";
import { getWatchrService } from "@/lib/watchr/store";
import { DEMO_ORG_ID } from "@/lib/watchr/types";

const decisionSchema = z.object({ decision: z.enum(["approve", "stop"]) });

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAdminSession();
    const parsed = decisionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid decision." }, { status: 400 });
    }
    const { id } = await context.params;
    const result = await getWatchrService(DEMO_ORG_ID).decideAction(
      id,
      parsed.data.decision,
      session.email,
    );
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}
