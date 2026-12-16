import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/watchr/auth";
import { scenarioNames } from "@/lib/watchr/scenarios";
import { getWatchrService } from "@/lib/watchr/store";

const demoBodySchema = z.object({
  scenario: z.enum([...scenarioNames, "reset"]),
});

export async function POST(request: NextRequest) {
  try {
    await requireAdminSession();
    const body = await request.json();
    const parsed = demoBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Unknown demo scenario.", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const service = getWatchrService();
    if (parsed.data.scenario === "reset") {
      await service.resetDemo();
      return NextResponse.json({ ok: true, reset: true });
    }

    const result = await service.runScenario(parsed.data.scenario);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}
