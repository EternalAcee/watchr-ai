import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireOrgManager } from "@/lib/watchr/auth";
import { getWatchrService } from "@/lib/watchr/store";
import { connectorModes, industryOptions } from "@/lib/watchr/types";

const schema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  industry: z.enum(industryOptions).optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
  defaultMode: z.enum(connectorModes).optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireOrgManager();
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Check the company settings." }, { status: 400 });
    }
    const service = getWatchrService(session.orgId);
    const org = await service.updateOrganization(parsed.data);
    const fields = Object.keys(parsed.data).filter(
      (key) => parsed.data[key as keyof typeof parsed.data] !== undefined,
    );
    if (fields.length) {
      await service.recordAudit({
        actor: session.email,
        eventType: "settings.company_updated",
        message: `Company settings updated: ${fields.join(", ")}.`,
        metadata: { fields, changes: parsed.data },
      });
    }
    return NextResponse.json({ ok: true, org });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}
