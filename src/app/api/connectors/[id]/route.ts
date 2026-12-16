import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireOrgManager } from "@/lib/watchr/auth";
import { getWatchrService } from "@/lib/watchr/store";
import {
  connectorModes,
  connectorStatuses,
  watchPreferencesSchema,
} from "@/lib/watchr/types";

const patchSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  mode: z.enum(connectorModes).optional(),
  status: z.enum(connectorStatuses).optional(),
  watchPreferences: watchPreferencesSchema.optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireOrgManager();
    const { id } = await context.params;
    const parsed = patchSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid connector update." }, { status: 400 });
    }
    const connector = await getWatchrService(session.orgId).updateConnector(
      id,
      parsed.data,
    );
    return NextResponse.json({ ok: true, connector });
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
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireOrgManager();
    const { id } = await context.params;
    await getWatchrService(session.orgId).deleteConnector(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}
