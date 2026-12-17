import { connectWatchr } from "https://watchr-ai.vercel.app/watchr-connect.mjs";

const baseUrl = Deno.env.get("WATCHR_URL") ?? "https://watchr-ai.vercel.app";
const token = Deno.env.get("WATCHR_CONNECTOR_TOKEN");
const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

function mapWebhookToEvent(body: Record<string, unknown>) {
  if (Array.isArray(body.events)) return body.events;
  if (typeof body.eventType === "string") return [body];
  const record = (body.record ?? body) as Record<string, unknown>;
  const eventType = record.event_type ?? record.eventType ?? "log_note";
  return [
    {
      eventType,
      actor: record.actor ?? record.email ?? undefined,
      ip: record.ip ?? record.ip_address ?? undefined,
      target: record.target ?? record.file ?? undefined,
      url: record.url ?? undefined,
      message: record.message ?? JSON.stringify(record),
      source: "supabase",
    },
  ];
}

Deno.serve(async (req) => {
  if (!token) return new Response("WATCHR_CONNECTOR_TOKEN is not set", { status: 500 });
  const watchr = await connectWatchr({
    token,
    baseUrl,
    autoPoll: false,
    onAction: async (action: { id: string; actionType: string; target: string }) => {
      if (!supabaseUrl || !serviceKey) return false;
      const response = await fetch(`${supabaseUrl}/rest/v1/watchr_actions`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          authorization: `Bearer ${serviceKey}`,
          "content-type": "application/json",
          prefer: "resolution=merge-duplicates",
        },
        body: JSON.stringify({
          id: action.id,
          action_type: action.actionType,
          target: action.target,
        }),
      });
      return response.ok;
    },
  });
  const body = (await req.json()) as Record<string, unknown>;
  const events = mapWebhookToEvent(body);
  const result = await watchr.sendEvents(events);
  await watchr.pollOnce();
  return Response.json({ ok: true, result });
});
