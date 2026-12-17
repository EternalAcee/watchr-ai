import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireOrgManager } from "@/lib/watchr/auth";
import { connectProviderProject } from "@/lib/watchr/provider-connections";
import { isProviderId } from "@/lib/watchr/providers";

const bodySchema = z.object({
  connectorId: z.string().uuid(),
  projectId: z.string().min(1).max(200),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  const { provider } = await context.params;
  try {
    if (!isProviderId(provider)) {
      return NextResponse.json({ error: "Unknown provider." }, { status: 400 });
    }
    const session = await requireOrgManager();
    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Choose a project first." }, { status: 400 });
    }
    const connector = await connectProviderProject({
      orgId: session.orgId,
      connectorId: parsed.data.connectorId,
      projectId: parsed.data.projectId,
    });
    return NextResponse.json({ ok: true, connector });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not connect project." },
      { status: 400 },
    );
  }
}
