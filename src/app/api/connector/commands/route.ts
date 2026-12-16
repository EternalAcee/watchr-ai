import { NextResponse, type NextRequest } from "next/server";
import {
  resolveConnectorToken,
  tokenFromRequest,
} from "@/lib/watchr/connector-auth";
import { getWatchrService } from "@/lib/watchr/store";

export async function GET(request: NextRequest) {
  try {
    const token = tokenFromRequest(request);
    const connector = await resolveConnectorToken(token);
    if (!connector) {
      return NextResponse.json({ error: "Invalid connector token." }, { status: 401 });
    }
    const service = getWatchrService(connector.orgId);
    await service.ingest([], connector);
    const actions = await service.queuedActionsForConnector(connector.connectorId);
    return NextResponse.json({
      ok: true,
      mode: connector.mode,
      actions: actions.map((action) => ({
        id: action.id,
        actionType: action.actionType,
        target: action.target,
        incidentId: action.incidentId,
        rationale: action.rationale,
      })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
