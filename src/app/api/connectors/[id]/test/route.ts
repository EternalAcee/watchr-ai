import { NextResponse, type NextRequest } from "next/server";
import { requireOrgManager } from "@/lib/watchr/auth";
import { getWatchrService } from "@/lib/watchr/store";
import { allWatchPreferences } from "@/lib/watchr/types";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireOrgManager();
    const { id } = await context.params;
    const service = getWatchrService(session.orgId);
    const state = await service.getState();
    const connector = state.connectors.find((item) => item.id === id);
    if (!connector) {
      return NextResponse.json({ error: "Connector not found." }, { status: 404 });
    }
    const result = await service.ingest(
      [
        {
          connector: connector.name,
          connectorId: connector.id,
          source: "watchr-test",
          eventType: "login_succeeded",
          actor: session.email,
          ip: "203.0.113.50",
          target: "Watchr connection test",
          severity: "low",
          message: "Watchr connection test event. This confirms your source is wired correctly.",
        },
      ],
      {
        orgId: session.orgId,
        connectorId: connector.id,
        connectorName: connector.name,
        mode: connector.mode,
        watchPreferences: allWatchPreferences(true),
      },
    );
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}
