import { connection, NextResponse } from "next/server";
import { requireOrgSession } from "@/lib/watchr/auth";
import { pollProviderConnectionsForOrg } from "@/lib/watchr/provider-connections";
import { getWatchrService } from "@/lib/watchr/store";

export async function GET() {
  await connection();
  try {
    const session = await requireOrgSession();
    await pollProviderConnectionsForOrg(session.orgId).catch(() => undefined);
    const state = await getWatchrService(session.orgId).getState();
    return NextResponse.json(state, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    const status = message === "Unauthorized" ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
