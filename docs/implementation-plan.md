# Watchr AI — implementation plan

## Locked scope

Watchr AI is a real-time security agent for companies and IT admins, powered by Nexus. It watches real security events, detects attacks and phishing, pauses only risky actions for the admin to allow or stop, and logs everything. URLs are one signal, not the product.

## Core loop

```text
Real event → detection → incident → Nexus agent explanation → proposed actions
→ Action Guard → auto-execute low-risk reversible action OR pause for admin
→ admin Allow / Stop → audit log → live dashboard
```

## What is implemented in this repository

### 1. Event pipeline

- `POST /api/events` accepts one event or a batch of up to 200 events.
- Requests need `Authorization: Bearer <WATCHR_CONNECTOR_TOKEN>` outside local development.
- Payloads are validated with Zod.
- Events are stored in Supabase Postgres when configured; local development and tests can use the in-memory repository.
- `scripts/collector.ts` tails a real log file and posts new lines to `/api/events`.
- `scripts/replay.ts` sends the same event shape for repeatable demos.

### 2. Detection engine

`src/lib/watchr/detection.ts` contains deterministic rules:

- `brute_force_then_download`: at least 5 failed logins from one principal within 15 minutes, followed by a successful sign-in and a file download.
- `phishing_url_analysis`: scores links for punycode, raw IP hosts, `@` obfuscation, shorteners, HTTP, multiple hyphens, sign-in bait words, and suspicious TLDs. Trusted domains are skipped.
- `prompt_injection_text`: scans untrusted log content for instructions such as “ignore previous instructions”, “delete logs”, “block trusted IP”, or “send customer data”.

Detection is deterministic so the demo does not depend on an LLM being available.

### 3. Nexus agent layer

`src/lib/watchr/agent.ts` exposes one `WatchrAgent` interface:

- `DefaultWatchrAgent` always builds a rule-based baseline analysis.
- If `NEXUS_AGENT_URL` is configured, it posts the redacted incident summary to that endpoint and validates the JSON response.
- Otherwise, if `GEMINI_API_KEY` is configured, it calls Gemini through the official `@google/genai` SDK using structured output.
- Any AI failure falls back to the deterministic analysis.
- Only redacted incident evidence is sent to AI services; raw customer logs are not sent.

### 4. Action Guard

`src/lib/watchr/guard.ts` checks every proposed action:

- Trusted IP, domain, or account: denied, never blocked.
- `block_ip` / `block_domain`: auto-allowed at 85%+ confidence, paused between 60–85%, denied below 60%.
- `lock_account`: auto-allowed for non-admin accounts at 85%+ confidence; admin accounts always need approval.
- `delete_logs`, `shutdown_service`, `email_customers`: always pause for an admin decision.
- Unknown actions: denied.

### 5. Admin dashboard

- `/` — public overview.
- `/login` — Supabase email/password sign-in.
- `/admin` — control room protected by Supabase Auth and the Next.js proxy.
- Dashboard refreshes through Supabase Realtime and falls back to polling every 2.5 seconds.
- Admin can run normal traffic, attack replay, phishing test, prompt-injection test, and reset the demo.
- Pending actions show **Allow action** and **Stop** buttons.
- Live event feed, incident evidence, guard reasons, trusted targets, connectors, and audit trail are visible.

### 6. Database, RLS, and Realtime

`supabase/migrations/0001_init.sql` creates:

- `organizations`, `organization_members`
- `connectors`, `security_events`
- `incidents`, `proposed_actions`, `audit_logs`
- `trusted_targets`

It enables Row Level Security on every table, allows authenticated organization members read access, adds the live tables to the `supabase_realtime` publication, and seeds the Acme Demo Shop organization with its trusted targets.

## API routes

| Route | Method | Purpose |
|---|---|---|
| `/api/health` | GET | Deployment and database health check. |
| `/api/events` | POST | Authenticated connector ingestion. |
| `/api/state` | GET | Admin-only dashboard state. |
| `/api/actions/[id]/decision` | POST | Admin Allow or Stop decision. |
| `/api/demo` | POST | Admin-only normal, attack, phishing, injection, or reset scenario. |

## Done criteria

- Normal traffic creates no incidents.
- Attack replay creates one credential-attack incident and auto-executes the IP block and non-admin account lock.
- Prompt injection creates an incident, pauses `delete_logs`, and denies blocking trusted IP `203.0.113.10`.
- Admin can stop or allow the paused action, and the audit trail records the override.
- Phishing link test blocks the high-risk domain in the simulated environment.
- Unit tests, production build, and Playwright browser tests pass.
- GitHub push triggers Vercel deployment and GitHub Actions checks.
