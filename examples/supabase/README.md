# Supabase adapter (start here)

Use a Supabase Edge Function to forward real security events to Watchr and to apply Protect-mode actions to a Supabase table.

1. Create a `watchr_actions` table:

```sql
create table if not exists public.watchr_actions (
  id text primary key,
  action_type text not null,
  target text not null,
  handled_at timestamptz not null default now()
);
```

2. Deploy the example function from `examples/supabase/functions/watchr/index.ts`:

```bash
supabase functions deploy watchr --no-verify-jwt
```

3. Set the secrets in Supabase (copy the token from the Watchr pairing step):

```bash
supabase secrets set WATCHR_CONNECTOR_TOKEN=your_connector_token WATCHR_URL=https://watchr-ai.vercel.app
```

4. Send an event to the function:

```bash
curl -X POST "https://YOUR_PROJECT_REF.supabase.co/functions/v1/watchr" \
  -H "Content-Type: application/json" \
  -d '{"eventType":"login_failed","actor":"user@example.com","ip":"198.51.100.20"}'
```

For Supabase Database Webhooks, point the webhook at the same function URL. The example maps `record.event_type` / `record.eventType` fields to Watchr events.
