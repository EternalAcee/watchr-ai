import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  generateConnectorToken,
  hashPairingCode,
  normalizePairingCode,
  sha256Hex,
} from "@/lib/watchr/connectors";
import { getWatchrService } from "@/lib/watchr/store";
import type { ConnectorMode, WatchPreferences } from "@/lib/watchr/types";
import { allWatchPreferences } from "@/lib/watchr/types";

const pairSchema = z.object({ code: z.string().min(4).max(20) });

export async function POST(request: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: "Connector pairing requires Supabase. Use the hosted app." },
        { status: 503 },
      );
    }
    const parsed = pairSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a valid pairing code." }, { status: 400 });
    }
    const code = normalizePairingCode(parsed.data.code);
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("connectors")
      .select("id,org_id,name,pairing_expires_at,mode,watch_preferences")
      .eq("pairing_code_hash", hashPairingCode(code))
      .limit(1)
      .maybeSingle<{
        id: string;
        org_id: string;
        name: string;
        pairing_expires_at: string | null;
        mode: ConnectorMode;
        watch_preferences: WatchPreferences | null;
      }>();
    if (!data) {
      return NextResponse.json(
        { error: "That pairing code is invalid or was already used." },
        { status: 400 },
      );
    }
    if (data.pairing_expires_at && new Date(data.pairing_expires_at).getTime() < Date.now()) {
      return NextResponse.json(
        { error: "That pairing code expired. Generate a new one in Watchr." },
        { status: 400 },
      );
    }
    const token = generateConnectorToken();
    await getWatchrService(data.org_id).pairConnector(
      data.id,
      sha256Hex(token),
      data.name,
    );
    return NextResponse.json({
      ok: true,
      connectorId: data.id,
      connectorName: data.name,
      orgId: data.org_id,
      token,
      mode: data.mode,
      watchPreferences: { ...allWatchPreferences(true), ...(data.watch_preferences ?? {}) },
      apiBaseUrl: request.nextUrl.origin,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
