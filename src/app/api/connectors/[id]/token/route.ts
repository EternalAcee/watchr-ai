import { NextResponse, type NextRequest } from "next/server";
import { requireOrgManager } from "@/lib/watchr/auth";
import { generateConnectorToken, sha256Hex } from "@/lib/watchr/connectors";
import { getWatchrService } from "@/lib/watchr/store";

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
    const token = generateConnectorToken();
    await service.pairConnector(id, sha256Hex(token), connector.name);
    return NextResponse.json({
      ok: true,
      token,
      connectorId: connector.id,
      connectorName: connector.name,
      mode: connector.mode,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}
