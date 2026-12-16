import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  resolveConnectorToken,
  tokenFromRequest,
} from "@/lib/watchr/connector-auth";
import { getWatchrService } from "@/lib/watchr/store";

const ackSchema = z.object({
  outcome: z.enum(["delivered", "failed"]),
  error: z.string().max(500).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const token = tokenFromRequest(request);
    const connector = await resolveConnectorToken(token);
    if (!connector) {
      return NextResponse.json({ error: "Invalid connector token." }, { status: 401 });
    }
    const parsed = ackSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid acknowledgement." }, { status: 400 });
    }
    const { id } = await context.params;
    const action = await getWatchrService(connector.orgId).acknowledgeDelivery(
      id,
      connector.connectorId,
      parsed.data.outcome,
      parsed.data.error,
    );
    return NextResponse.json({ ok: true, action });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
