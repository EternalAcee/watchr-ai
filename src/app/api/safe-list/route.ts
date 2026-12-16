import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireOrgManager } from "@/lib/watchr/auth";
import { getWatchrService } from "@/lib/watchr/store";

const bodySchema = z.object({
  kind: z.enum(["ip", "domain", "account"]),
  value: z.string().trim().min(1).max(200),
  label: z.string().trim().min(1).max(120),
});

export async function POST(request: NextRequest) {
  try {
    const session = await requireOrgManager();
    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Check the safe-list entry." }, { status: 400 });
    }
    const target = await getWatchrService(session.orgId).addTrustedTarget(parsed.data);
    return NextResponse.json({ ok: true, target });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}
