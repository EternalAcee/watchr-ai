# Watchr AI

Real-time security agent for companies and IT admins, powered by Nexus.

Watchr watches real security events, explains risk in plain English, pauses only risky actions for an admin to allow or stop, and logs every step. URLs are one signal, not the product.

**Live app:** https://watchr-ai.vercel.app

## Stack

- **App:** Next.js 16 App Router, React, TypeScript, Tailwind CSS
- **Data:** Supabase Postgres, Auth, Row Level Security, Realtime
- **Hosting:** GitHub + Vercel Hobby
- **Agent:** Nexus adapter + optional Gemini free-tier explainer, with deterministic fallback
- **Connector:** Node.js log-file collector + replay script
- **Checks:** Vitest, Playwright, GitHub Actions

## Local demo (no accounts needed)

```bash
npm install
npm run dev
```

Open http://localhost:3000/admin. Without Supabase environment variables the app runs in an in-memory demo mode and shows a **Local demo · memory** badge.

Useful scripts:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Playwright needs Chromium once:

```bash
npx playwright install chromium
```

If the browser is stored inside the project folder, set `PLAYWRIGHT_BROWSERS_PATH` to that folder before running `npm run test:e2e`.

## Run with Supabase

1. Create a Supabase project.
2. Open the SQL editor and run `supabase/migrations/0001_init.sql`.
3. In Supabase Auth, create one admin user with email and password.
4. Copy the user's UUID from Authentication → Users and run:

```sql
insert into public.organization_members (org_id, user_id, role)
values (
  '00000000-0000-4000-8000-000000000001',
  '<paste-auth-user-uuid>',
  'admin'
)
on conflict (org_id, user_id) do update set role = 'admin';
```

5. Copy `.env.example` to `.env.local` and fill in:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=
WATCHR_CONNECTOR_TOKEN=
```

6. Restart `npm run dev` and sign in at `/login`.

Never put the Supabase secret/service-role key or connector token in a `NEXT_PUBLIC_` variable. Never commit `.env.local`.

## Connect a real log source

The collector watches a file for new lines and posts them to the authenticated event endpoint:

```bash
npm run collector -- \
  --file "C:\path\to\auth.log" \
  --url "http://localhost:3000" \
  --token "your-connector-token" \
  --source "auth-service"
```

For a one-time import, add `--once`. JSON lines with an `eventType` field are accepted directly; plain text lines become `log_note` events.

Replay the demo scenarios through the same ingestion endpoint:

```bash
npm run replay -- --scenario attack --url "http://localhost:3000" --token "your-connector-token"
```

Available scenarios: `normal`, `attack`, `phishing`, `injection`.

## API

| Route | Method | Purpose |
|---|---|---|
| `/api/health` | GET | Health and configured mode |
| `/api/events` | POST | Connector ingestion (`Authorization: Bearer <token>`) |
| `/api/state` | GET | Admin dashboard state |
| `/api/actions/[id]/decision` | POST | Admin Allow / Stop decision |
| `/api/demo` | POST | Admin demo scenarios and reset |

## More documentation

- [Stack and setup decisions](docs/stack-and-setup.md)
- [Implementation plan](docs/implementation-plan.md)
- [Setup and verification checklist](docs/setup-checklist.md)
