import { NextResponse } from "next/server";
import { requireOrgSession } from "@/lib/watchr/auth";
import { hasConnectedApp } from "@/lib/watchr/connection-state";
import { getWatchrService } from "@/lib/watchr/store";

export async function POST() {
  try {
    const session = await requireOrgSession();
    const service = getWatchrService(session.orgId);
    const state = await service.getState();
    if (!hasConnectedApp(state)) {
      return NextResponse.json(
        { error: "Connect your app first." },
        { status: 409 },
      );
    }
    await service.updateOnboardingCompleted();
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}
