import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getAdminSession } from "@/lib/watchr/auth";
import { pollAllProviderConnections, pollProviderConnectionsForOrg } from "@/lib/watchr/provider-connections";

function pollSecretOk(request: NextRequest): boolean {
  const expected = process.env.WATCHR_POLL_SECRET?.trim();
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!expected || !supplied) return false;
  const left = Buffer.from(expected);
  const right = Buffer.from(supplied);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request: NextRequest) {
  if (pollSecretOk(request)) {
    const result = await pollAllProviderConnections();
    return NextResponse.json({ ok: true, ...result });
  }
  const session = await getAdminSession();
  if (!session?.orgId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await pollProviderConnectionsForOrg(session.orgId, true);
  return NextResponse.json({ ok: true, ...result });
}
