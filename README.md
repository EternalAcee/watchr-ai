# Watchr AI

<img src="public/watchr-icon.png" alt="Watchr AI logo" width="96" />

**Watchr AI is an open-source, real-time security agent for companies and IT admins.** It watches real company security events, explains risk in plain English, pauses risky actions for an admin to allow or stop, and records everything.

**Live app:** https://watchr-ai.vercel.app

> **Provider support status:** Only **Supabase** and **Firebase** automatic provider connections are live. **Vercel, Netlify, Cloudflare, and other hosting-provider connections are not active yet.** Their choices appear in the onboarding UI, but those branches do not connect or ingest logs. **Connect with AI is live and working**, along with Watchr Connect and the own-server helper. Use Supabase, Firebase, Connect with AI, Watchr Connect, or the own-server helper for real monitoring.

## What works

- **Public sign-up** with searchable company role and industry/niche (including Blockchain & Crypto)
- **Google sign-in** on login and sign-up through Supabase Auth; new Google users finish a short workspace setup step
- **Separate company workspace** for every new user, with Row Level Security so companies cannot see each other's data
- **Beginner onboarding**: sign-up and every later sign-in go to **Connect your app** until an app is connected. **Connect automatically** asks where the app lives—Supabase, Firebase, website hosting, or own computer/server—or offers an “I’m not sure” helper. The dashboard opens immediately when the app connects, even before the first event arrives.
- **Separate control-room sections**: Overview, Live Events, Incidents, Approvals, Audit Trail, Connectors, Safe List, Settings, and a separate Demo Lab sandbox
- **Watchr Connect** server-side package (`packages/watchr-connect`) that pairs with a short code, sends real events from any backend, and runs the app's Protect-mode `onAction` handler for real blocks/locks
- **Provider connections**: Supabase and Firebase OAuth sign-in → project picker → Connect. Watchr polls the selected project's logs API through encrypted server-side tokens and ingests real security events. Scheduled polling runs through GitHub Actions.
- **Own computer/server**: the downloadable Watchr Connect agent reads the selected app folder, detects a Node/Next app, starts it with a local HTTP hook, and sends real login/download/firewall events. No `.log` file is required; log files are still watched when present.
- **Supabase & Firebase adapters first**: ready examples in `examples/supabase` and `examples/firebase`; Node/Next example in `examples/node-backend`
- **Advanced log-file connector** (`public/watchr-connector.mjs`) remains available for servers that only expose log files
- **Nexus agent adapter** with deterministic rules fallback (no Gemini key needed)
- **Expanded deterministic detections**: brute force, password spraying/credential-stuffing bursts, suspicious sign-in after failures, export/download spikes, dangerous privileged-access changes, SQL injection/XSS/path traversal payloads, and blocked-request/API-abuse bursts
- **Incident operations**: searchable/filterable events and incidents, searchable audit trail, and CSV export for events, incidents, and audit records
- **Watchr logo** in lime/dark brand colors with a transparent background across the landing page, authentication, onboarding, control room, favicon, and Apple icon
- **Privacy and terms pages** at `/privacy` and `/terms` for OAuth branding; review them before commercial launch
- **Action Guard**: auto-allows low-risk reversible actions, pauses high-risk actions, denies trusted targets, and records admin overrides
- **Settings**: company profile, industry, timezone, default response mode, personal profile, password change, team members with roles/access, and teammate temporary-password invites
- **Workspace deletion**: owner-only Danger Zone inside Settings with typed workspace-name confirmation
- **Project ownership guard**: a Supabase or Firebase project can belong to one workspace; other accounts are told to request an admin invite instead of connecting the same project again
- **Settings and team audit entries**: company/profile updates and teammate add/update/remove actions are written to the Audit Trail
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
4. `supabase/migrations/0004_allow_duplicate_connector_names.sql`
5. `supabase/migrations/0005_provider_connections.sql`
6. `supabase/migrations/0006_provider_project_claims.sql`

## Connect an app with Watchr Connect

1. Sign up at `/signup` or sign in. Until an app is connected, Watchr always returns to **Connect your app**.
2. Choose **Connect automatically**. Watchr shows a short pairing code and asks where the app lives:
   - **Supabase** (live): sign in to Supabase, choose your project, click **Connect**. The dashboard opens immediately.
   - **Firebase** (live OAuth client): sign in with Google, choose your Firebase project, click **Connect**. Watchr reads Firebase/Google Cloud logs through the official APIs. The Google OAuth app is published to production; Google may still show its standard unverified-app notice while branding/scopes are unverified.
- **Website hosting (Vercel / Netlify / Cloudflare)**: the choices and sign-in steps are present, but these branches are **not active**. Vercel project and monitoring permissions are still in private beta on the Watchr account; Netlify's public API does not expose runtime security logs; Cloudflare is not implemented. Use Supabase, Firebase, Watchr Connect, or Connect with AI for now.
   - **My own computer/server**: download Watchr Connect, open it, and choose the app folder. It reads the folder, detects a Node/Next app, starts it with the local hook, and pairs with Watchr. No `.log` file is required.
   - **I’m not sure**: two plain-language choices point to the right provider or folder method.
3. As soon as the app connects, the control room opens. It may be empty; Watchr starts operating when events arrive.
4. **Connect with AI** and collapsed **Developer setup** remain available for mobile backends, unsupported app types, or developers who prefer the SDK/terminal.

In **Monitor** mode, actions stay simulated. In **Protect** mode, approved or auto-allowed `block_ip`, `block_domain`, and `lock_account` actions are queued for Watchr Connect. The connector calls your backend's `onAction(action)` handler, where the app performs the real block/lock, then acknowledges delivery back to Watchr. If no handler is provided, it falls back to local blocklist/locked-account files. The old log-file terminal connector remains under **Advanced**.

## Nexus Auto agent

Watchr uses **Nexus Auto** through the Fireworks Responses API when `FIREWORKS_API_KEY` is configured (`NEXUS_AGENT_MODEL=auto`). A custom `NEXUS_AGENT_URL` + `NEXUS_AGENT_TOKEN` is also supported. If the Nexus call fails or is unset, the deterministic rules agent runs and is shown as `Agent · rules`, so the security loop never depends on the model being available.

## Docs

- [Stack and setup decisions](docs/stack-and-setup.md)
- [Implementation plan](docs/implementation-plan.md)
- [Judge walkthrough](docs/judge-walkthrough.md)
- [Setup and verification checklist](docs/setup-checklist.md)
- [Submission start here](docs/submission/00-start-here.md)
- [Submission guide](docs/submission/01-submission-guide.md)
- [Form answers](docs/submission/02-form-answers.md)
- [Demo video walkthrough](docs/submission/03-demo-video-walkthrough.md)
- [Nexus proof screenshots](docs/submission/04-nexus-proof-screenshots.md)
- [Project overview and limitations](docs/submission/05-project-overview.md)
- [MIT License](LICENSE)
