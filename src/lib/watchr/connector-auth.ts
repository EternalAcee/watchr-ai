import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { sha256Hex } from "./connectors";
import type { ConnectorContext, ConnectorMode, WatchPreferences } from "./types";
import { allWatchPreferences } from "./types";

export function tokenFromRequest(request: Request): string {
  const authorization = request.headers.get("authorization") ?? "";
  return (
    authorization.replace(/^Bearer\s+/i, "").trim() ||
    request.headers.get("x-watchr-token")?.trim() ||
    ""
  );
}

export async function resolveConnectorToken(
  token: string,
): Promise<ConnectorContext | null> {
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
        mode: ConnectorMode;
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
