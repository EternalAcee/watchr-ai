import { NextResponse, type NextRequest } from "next/server";
import { requireOrgSession } from "@/lib/watchr/auth";
import { listProviderProjects } from "@/lib/watchr/provider-connections";
import { isProviderId } from "@/lib/watchr/providers";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  const { provider } = await context.params;
  try {
    if (!isProviderId(provider)) {
      return NextResponse.json({ error: "Unknown provider." }, { status: 400 });
    }
    const session = await requireOrgSession();
    const connectorId = request.nextUrl.searchParams.get("connectorId");
    if (!connectorId) {
      return NextResponse.json({ error: "Connector is missing." }, { status: 400 });
    }
    const result = await listProviderProjects(session.orgId, connectorId);
    if (result.provider !== provider) {
      return NextResponse.json({ error: "Provider does not match." }, { status: 400 });
    }
    return NextResponse.json({ ok: true, projects: result.projects });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not load projects." },
      { status: 400 },
    );
  }
}
