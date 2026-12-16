import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/watchr/auth";
import { scenarioNames } from "@/lib/watchr/scenarios";
import { getWatchrService } from "@/lib/watchr/store";
import { DEMO_ORG_ID } from "@/lib/watchr/types";

const demoBodySchema = z.object({
  scenario: z.enum([...scenarioNames, "reset"]),
});

export async function POST(request: NextRequest) {
  try {
    await requireAdminSession();
    const parsed = demoBodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Unknown demo scenario." }, { status: 400 });
    }
    const service = getWatchrService(DEMO_ORG_ID);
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
