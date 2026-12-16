import { connection } from "next/server";
import { NextResponse } from "next/server";
import { isDemoMode, isSupabaseConfigured } from "@/lib/supabase/config";
import { getWatchrService } from "@/lib/watchr/store";

export async function GET() {
  await connection();
  const base = {
    status: "ok",
    service: "watchr-ai",
    timestamp: new Date().toISOString(),
    mode: isDemoMode() ? "memory" : "supabase",
    supabaseConfigured: isSupabaseConfigured(),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    nexusConfigured: Boolean(process.env.NEXUS_AGENT_URL),
  };

  try {
    const state = await getWatchrService().getState();
    return NextResponse.json({
      ...base,
      mode: state.mode,
      database: "ok",
      organization: state.org.name,
    });
  } catch {
    return NextResponse.json(
      {
        ...base,
        status: "degraded",
        database: "unavailable",
      },
      { status: 503 },
    );
  }
}
