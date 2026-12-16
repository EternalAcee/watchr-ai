import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireOrgManager } from "@/lib/watchr/auth";
import {
  connectorDownloadCommand,
  generatePairingCode,
  hashPairingCode,
} from "@/lib/watchr/connectors";
import { getWatchrService } from "@/lib/watchr/store";
import {
  connectorModes,
  watchPreferencesSchema,
} from "@/lib/watchr/types";

const createSchema = z.object({
  name: z.string().trim().min(1).max(80),
  mode: z.enum(connectorModes).default("monitor"),
  watchPreferences: watchPreferencesSchema,
});

export async function POST(request: NextRequest) {
  try {
    const session = await requireOrgManager();
    const parsed = createSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Check the connector details." }, { status: 400 });
    }
    const code = generatePairingCode();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const connector = await getWatchrService(session.orgId).createConnector({
      name: parsed.data.name,
      sourceType: "app-server",
      status: "waiting",
      mode: parsed.data.mode,
      watchPreferences: parsed.data.watchPreferences,
      pairingCodeHash: hashPairingCode(code),
      pairingExpiresAt: expiresAt,
    });
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
    return NextResponse.json({
      ok: true,
      connector,
      pairingCode: code,
      pairingExpiresAt: expiresAt,
      command: connectorDownloadCommand(code, baseUrl),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}
