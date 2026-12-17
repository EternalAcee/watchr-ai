# Watchr AI

**Watchr AI is an open-source, real-time security agent for companies and IT admins.** It watches real company security events, explains risk in plain English, pauses risky actions for an admin to allow or stop, and records everything.

**Live app:** https://watchr-ai.vercel.app

## What works

- **Public sign-up** with searchable company role and industry/niche (including Blockchain & Crypto)
- **Separate company workspace** for every new user, with Row Level Security so companies cannot see each other's data
- **Beginner onboarding**: choose what to watch → create a one-time pairing code → run the Watchr Connector → send test event → choose Monitor or Protect
- **Separate control-room sections**: Overview, Live Events, Incidents, Approvals, Audit Trail, Connectors, Safe List, Settings, and a separate Demo Lab sandbox
- **Watchr Connector** (standalone Node.js script) that pairs with a short code, tails a log file, sends real events, and applies approved blocks/locks in Protect mode
- **Nexus agent adapter** with deterministic rules fallback (no Gemini key needed)
- **Action Guard**: auto-allows low-risk reversible actions, pauses high-risk actions, denies trusted targets, and records admin overrides
- **Settings**: company profile, industry, timezone, default response mode, personal profile, password change, team members with roles/access, and teammate temporary-password invites
- **Safe List**: never-block IPs, domains, and accounts

## Stack

- Next.js 16 App Router, React, TypeScript, Tailwind CSS
- Supabase Postgres, Auth, Row Level Security, Realtime
- GitHub + Vercel Hobby
- Vitest, Playwright, GitHub Actions
- MIT License

## Local development

```bash
npm install
npm run dev
```

Without Supabase environment variables, the app runs in an in-memory demo mode. With Supabase configured, copy `.env.example` to `.env.local` and fill in the project URL, publishable key, server service-role key, and connector token. Never commit `.env.local`.

Run checks:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

## Database migrations

Apply in order with `supabase db push --remote --yes` or the Supabase SQL editor:

1. `supabase/migrations/0001_init.sql`
2. `supabase/migrations/0002_multitenant_onboarding.sql`
3. `supabase/migrations/0003_connector_status.sql`

## Connect a real app/server

1. Sign up at `/signup`.
2. Complete onboarding and create a pairing code in **Connectors**.
3. On the computer/server where the app runs, run the copyable command from Watchr (downloads `watchr-connector.mjs` and starts pairing).
4. Enter the short pairing code when asked, then choose the log file to watch.
5. Append or write JSON events (or plain-text log lines) to that file. Watchr shows them in **Live Events**.

In **Monitor** mode, actions stay simulated. In **Protect** mode, approved or auto-allowed `block_ip`, `block_domain`, and `lock_account` actions are queued for the connector. The connector writes them to `watchr-blocklist.txt` or `watchr-locked-accounts.txt` in its working folder, and acknowledges delivery back to Watchr. Other destructive action types are never executed automatically by the connector.

## Nexus Auto agent

Watchr uses **Nexus Auto** through the Fireworks Responses API when `FIREWORKS_API_KEY` is configured (`NEXUS_AGENT_MODEL=auto`). A custom `NEXUS_AGENT_URL` + `NEXUS_AGENT_TOKEN` is also supported. If the Nexus call fails or is unset, the deterministic rules agent runs and is shown as `Agent · rules`, so the security loop never depends on the model being available.

## Docs

- [Stack and setup decisions](docs/stack-and-setup.md)
- [Implementation plan](docs/implementation-plan.md)
- [Setup and verification checklist](docs/setup-checklist.md)
- [HackerSquad submission overview](docs/submission/hackersquad-overview.md)
- [Human-speaker demo recording kit](docs/submission/demo-recording-kit.md)
- [MIT License](LICENSE)
