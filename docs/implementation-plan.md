# Watchr AI — implementation plan

## Locked scope

Watchr AI is an open-source, Nexus-powered real-time security agent for companies and IT admins. It watches real company security events, detects attacks and phishing, pauses risky actions for an admin to allow or stop, and logs everything.

## Current implementation

### Public sign-up and multi-company workspaces

- `/signup` creates a real Supabase Auth user, company organization, and owner membership.
- Role and industry/niche are searchable dropdowns. Industries include **Blockchain & Crypto**.
- Every query and mutation is scoped to the signed-in user's organization.
- Row Level Security only lets authenticated members read their own organization's rows.
- Each new workspace starts empty; Acme Demo Shop is only in the separate Demo Lab sandbox.

### Onboarding and the connected-app gate

`/onboarding` is the “Connect your app” screen. Sign-up and every later sign-in without a connected app redirect there. The gate is a connected connector, not the first event:

1. **Connect automatically** (recommended): Watchr shows a pairing code and asks where the app lives:
   - **Supabase** (live): OAuth sign-in → project list → Connect. The connector is marked connected immediately.
   - **Firebase** (live OAuth client): Google sign-in → Firebase project list → Connect → Cloud Logging polling. The Google OAuth app is published to production; Google's unverified-app notice and any verification requirements are controlled by Google.
   - **Website hosting (Vercel / Netlify / Cloudflare)**: the chooser and provider steps are built, but these branches are not active. Vercel project and monitoring permissions are still private beta on the Watchr account; Netlify's public API does not expose runtime security logs.
   - **My own computer/server**: download Watchr Connect, choose the app folder, scan for a Node/Next app, start it with the local HTTP hook, and pair. No `.log` file is required.
   - **I’m not sure**: plain-language helper routes to the right choice.
2. **Connect with AI**: one copyable prompt with the pairing code, URL, event list, and Protect `onAction` requirements.
3. **Developer setup**: collapsed at the bottom; keeps the SDK, platform snippets, and advanced terminal connector.

When an app connects, `/api/onboarding/complete` succeeds and the control room opens immediately—even with zero events. Watchr starts operating when real events arrive. Demo Lab remains a sample-data sandbox and never marks a workspace connected.

### Control room sections

- **Overview** — summary and items needing attention.
- **Live Events** — searchable, filterable real event feed.
- **Incidents** — evidence-backed alerts and agent explanations.
- **Approvals** — only actions paused for an Allow/Stop decision.
- **Audit Trail** — who did what, when, and why.
- **Connectors** — connect another app with the same automatic/AI/developer choices, plus watch preferences, mode switches, and removal.
- **Safe List** — never-block IPs, domains, and accounts.
- **Settings** — company profile, industry, timezone, default mode, personal profile/password, team members, access levels, teammate temporary-password invites.
- **Demo Lab** — separate Acme Demo Shop sandbox with attack, phishing, prompt-injection, password-spray, SQL-injection, admin-change, normal, and reset scenarios.

### Connector pairing and real event ingestion

- `POST /api/connectors` creates a connector and hashed one-time pairing code.
- `POST /api/connectors/pair` exchanges a valid unexpired code for a long-lived connector token; only its hash is stored.
- `POST /api/connectors/[id]/token` issues a server token for Supabase/Firebase serverless setups.
- `packages/watchr-connect` is the universal server-side connector package. It pairs with a code or uses a token, sends events to `/api/events`, polls `/api/connector/commands`, calls the app's `onAction` handler, and acknowledges delivery. Hosted copies are at `/watchr-connect.tgz` and `/watchr-connect.mjs`.
- `public/watchr-connect-agent.mjs` is the local agent behind the downloadable launcher: it reads the chosen app folder, detects Node/Next projects, starts them with `public/watchr-node-hook.mjs` (which observes real HTTP request outcomes without reading request bodies), tails any `.log` files as a bonus, and sends events through Watchr Connect.
- `provider_connections` stores encrypted OAuth tokens for Supabase and Firebase connections. `GET/POST /api/provider-connections/[provider]/*` handle OAuth start, callback, project listing, and Connect. `GET /api/state` polls the current company's connected providers (throttled); `.github/workflows/provider-poll.yml` polls all connections every five minutes with `WATCHR_POLL_SECRET`.
- `examples/supabase`, `examples/firebase`, and `examples/node-backend` show real integrations, including real Protect-mode action handlers.
- `public/watchr-connector.mjs` remains the Advanced log-file connector for servers.
- `POST /api/events` authenticates the connector token, applies its watch preferences, and stores events under that connector's organization.

### Protect mode delivery

- In Monitor mode, actions stay simulated.
- In Protect mode, auto-allowed or admin-approved `block_ip`, `block_domain`, and `lock_account` actions are queued for Watchr Connect.
- `watchr-connect` calls the backend's `onAction(action)` handler (real firewall/auth/database logic in the app), then acknowledges delivered or failed.
- Without an `onAction` handler, it falls back to local `watchr-blocklist.txt` / `watchr-locked-accounts.txt` files.
- Other high-impact actions are not executed automatically by the connector.

### Nexus agent

- Deterministic detection and guard rules always run.
- Detection rules cover credential attack + download, brute force without download, password spraying/credential-stuffing bursts, suspicious sign-in after failures, download/export spikes, dangerous admin changes, SQL injection/XSS/path traversal, phishing links, prompt injection, and request-abuse bursts.
- `NEXUS_AGENT_URL` optionally lets Nexus provide the incident explanation and proposed actions.
- Gemini was removed from the app, dependencies, environment variables, and health checks.

## Core loop

```text
Real company event → detection → incident → Nexus/rules explanation → proposed actions
→ Action Guard → auto-execute low-risk reversible action OR pause for admin
→ admin Allow / Stop → queued to connector in Protect mode → delivered → audit trail
```

## Verification goals

- Public sign-up creates separate companies.
- A real connector pairs with a one-time code and sends real events.
- Attack events create an incident and queue Protect-mode actions.
- Prompt injection pauses `delete_logs` and denies blocking trusted IPs.
- Two companies cannot see each other's events, incidents, connectors, or safe list.
- Settings, team roles, safe list, Demo Lab, and mobile layout work.
- CI and Vercel production deployment pass.
