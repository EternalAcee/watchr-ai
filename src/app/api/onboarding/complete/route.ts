import { NextResponse } from "next/server";
import { requireOrgSession } from "@/lib/watchr/auth";
import { getWatchrService } from "@/lib/watchr/store";

export async function POST() {
  try {
    const session = await requireOrgSession();
    await getWatchrService(session.orgId).updateOnboardingCompleted();
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}
