import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { sha256Hex } from "@/lib/watchr/connectors";
import { getWatchrService } from "@/lib/watchr/store";
import {
  DEMO_ORG_ID,
  eventPayloadSchema,
  type ConnectorContext,
  type WatchPreferences,
} from "@/lib/watchr/types";
import { allWatchPreferences } from "@/lib/watchr/types";

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function getToken(request: NextRequest): string {
  const authorization = request.headers.get("authorization") ?? "";
  return (
    authorization.replace(/^Bearer\s+/i, "").trim() ||
    request.headers.get("x-watchr-token")?.trim() ||
    ""
  );
}

async function resolveConnectorContext(token: string): Promise<ConnectorContext | null> {
  if (!token || !isSupabaseConfigured()) return null;
  try {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("connectors")
      .select("id,org_id,name,mode,watch_preferences")
      .eq("token_hash", sha256Hex(token))
      .limit(1)
      .maybeSingle<{
        id: string;
        org_id: string;
        name: string;
        mode: "monitor" | "protect";
        watch_preferences: WatchPreferences | null;
      }>();
    if (!data) return null;
    return {
      orgId: data.org_id,
      connectorId: data.id,
      connectorName: data.name,
      mode: data.mode,
      watchPreferences: { ...allWatchPreferences(true), ...(data.watch_preferences ?? {}) },
    };
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  const token = getToken(request);
  if (!token) {
    return NextResponse.json({ error: "Connector token is required." }, { status: 401 });
  }

  const connector = await resolveConnectorContext(token);
  const legacyToken = process.env.WATCHR_CONNECTOR_TOKEN?.trim();
  const legacyOk = Boolean(legacyToken && safeEqual(token, legacyToken));

  if (!connector && !legacyOk) {
    return NextResponse.json({ error: "Invalid connector token." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = eventPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid event payload.", issues: parsed.error.issues },
      { status: 400 },
    );
  }
  const events = "events" in parsed.data ? parsed.data.events : [parsed.data];

  try {
    const service = getWatchrService(connector?.orgId ?? DEMO_ORG_ID);
    const result = await service.ingest(events, connector ?? undefined);
    return NextResponse.json({ ok: true, ...result }, { status: 202 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown ingestion error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
