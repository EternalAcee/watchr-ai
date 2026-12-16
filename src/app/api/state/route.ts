import { connection, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/watchr/auth";
import { getWatchrService } from "@/lib/watchr/store";

export async function GET() {
  await connection();
  try {
    await requireAdminSession();
    const state = await getWatchrService().getState();
    return NextResponse.json(state, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    const status = message === "Unauthorized" ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
