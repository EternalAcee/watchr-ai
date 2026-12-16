import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { eventPayloadSchema } from "@/lib/watchr/types";
import { getWatchrService } from "@/lib/watchr/store";

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function isAuthorized(request: NextRequest): { ok: boolean; status?: number; error?: string } {
  const expected = process.env.WATCHR_CONNECTOR_TOKEN?.trim();
  if (!expected) {
    if (process.env.NODE_ENV !== "production") {
      return { ok: true };
    }
    return {
      ok: false,
      status: 503,
      error: "Connector ingestion is not configured. Set WATCHR_CONNECTOR_TOKEN.",
    };
  }

  const authorization = request.headers.get("authorization") ?? "";
  const bearer = authorization.replace(/^Bearer\s+/i, "").trim();
  const headerToken = request.headers.get("x-watchr-token")?.trim() ?? "";
  const provided = bearer || headerToken;

  if (!provided || !safeEqual(provided, expected)) {
    return { ok: false, status: 401, error: "Invalid connector token." };
  }

  return { ok: true };
}

export async function POST(request: NextRequest) {
  const auth = isAuthorized(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = eventPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid event payload.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const events = "events" in parsed.data ? parsed.data.events : [parsed.data];

  try {
    const result = await getWatchrService().ingest(events);
    return NextResponse.json({ ok: true, ...result }, { status: 202 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown ingestion error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
