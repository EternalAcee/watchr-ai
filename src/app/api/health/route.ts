import { connection, NextResponse } from "next/server";
import { isDemoMode, isSupabaseConfigured } from "@/lib/supabase/config";
import { getWatchrService } from "@/lib/watchr/store";
import { DEMO_ORG_ID } from "@/lib/watchr/types";

export async function GET() {
  await connection();
  const base = {
    status: "ok",
    service: "watchr-ai",
    timestamp: new Date().toISOString(),
    mode: isDemoMode() ? "memory" : "supabase",
    supabaseConfigured: isSupabaseConfigured(),
    nexusConfigured: Boolean(
      process.env.NEXUS_AGENT_URL ||
        process.env.FIREWORKS_API_KEY ||
        process.env.NEXUS_AGENT_TOKEN,
    ),
  };

  try {
    const state = await getWatchrService(DEMO_ORG_ID).getState();
    return NextResponse.json({
      ...base,
      mode: state.mode,
      database: "ok",
      organization: state.org.name,
    });
  } catch {
    return NextResponse.json(
      { ...base, status: "degraded", database: "unavailable" },
      { status: 503 },
    );
  }
}
