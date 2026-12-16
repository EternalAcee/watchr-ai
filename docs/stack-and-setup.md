# Watchr AI — stack, accounts, and setup

Saved on December 16, 2026 after checking the official docs and pricing pages.

## One-sentence scope

**Watchr AI is a Nexus-powered real-time security agent for companies and IT admins. It watches real security events, detects attacks and phishing, pauses only risky actions for the admin to allow or stop, and logs everything. URLs are one signal, not the product.**

## Recommended stack

| Layer | Pick | Everyday comparison | Why it fits |
|---|---|---|---|
| Frontend | Next.js 16 App Router + React + TypeScript + Tailwind CSS | Dining room and menu of a restaurant | One project builds the admin dashboard and backend routes. TypeScript catches mistakes early. Tailwind gives consistent UI blocks. |
| Backend | Next.js Route Handlers + Server Actions, Zod validation | Kitchen and security desk | No separate backend server. Zod checks every incoming event before it reaches the database or guard. |
| Database, auth, realtime | Supabase Free — Postgres + Auth + Row Level Security + Realtime | Secure warehouse with an ID checker and intercom | Stores events, incidents, actions, and audit logs. Auth checks admin identity. RLS protects rows. Realtime pushes live changes to the dashboard. |
| Hosting | GitHub Free + Vercel Hobby | Filing cabinet + automatic publisher | Pushes to GitHub create preview deployments; main goes live. No servers to manage. |
| Agent and AI | Nexus Auto/Codex agent layer + optional Google Gemini API free-tier explainer behind an adapter | Brain + translator | Deterministic rules detect risk. The agent explains and proposes actions. The guard makes the final call. Gemini is optional and never receives raw customer logs. |
| Real connector | Node.js local collector + replay script | Security camera on the protected machine and a rehearsal recording | Vercel cannot read files on a company computer. The collector runs locally, tails a log file, and posts to the authenticated ingestion endpoint. Replay uses the same endpoint. |
| Testing | Vitest + Playwright + GitHub Actions | Checklist + robot user + inspector | Unit tests cover detection and guard rules. Playwright drives the dashboard. Actions checks every push. |

## How the pieces connect

```text
Local collector / demo replay
        ↓ authenticated POST /api/events
Next.js backend on Vercel
        ↓
Supabase Postgres
        ↓
Detection rules → Nexus agent layer → Action Guard
        ↓
Admin dashboard via Supabase Realtime
        ↓
Admin clicks Allow / Stop → action recorded in audit log
```

Vercel is the control room. The local collector is the camera on the protected machine. Supabase is the records room and intercom. The Action Guard is the bouncer standing between the agent and every action.

## Accounts and free plans

| Account | Plan | Enough for the hackathon? | Watch-outs |
|---|---|---|---|
| GitHub | Free | Yes: unlimited repositories and $12/month included Actions compute | Use a personal GitHub account/repository for Vercel Hobby, not a GitHub Organization repository. |
| Vercel | Hobby, $0 | Yes: about 1M function invocations, 4 CPU hours, 100 GB transfer, 100 deployments/day | Functions run up to 5 minutes; Cron runs once per day; runtime logs stay 1 hour. Do not build an always-on watcher with Vercel Cron. |
| Supabase | Free, $0 | Yes: 500 MB database, 50,000 monthly active users, 200 peak Realtime connections, 2M Realtime messages/month, unlimited API requests | Limit of 2 active projects; project pauses after 1 week of inactivity; community support only. |
| Google AI Studio / Gemini API | Free tier, $0 | Yes for redacted demo explanations | Free-tier limits are shown in AI Studio and are not guaranteed. Free-tier content may be used to improve Google products; never send raw customer logs, passwords, or secrets. |
| Local tools | Node.js, Git, npm, Tailwind, Zod, Vitest, Playwright | Free | No extra accounts needed. |

No separate email, queue, Redis, auth, domain, or monitoring accounts are required. A `*.vercel.app` domain is enough.

## Build order (riskiest first)

1. **Real event pipeline and connector** — local Node collector tails one real log source, posts to authenticated `POST /api/events`, and stores events in Supabase. Replay uses the same endpoint.
2. **Action Guard and pause/override flow** — every proposed action goes through allow, pause, or deny; low-risk reversible actions can run automatically; high-risk actions wait for admin Allow or Stop; overrides are logged.
3. **Deterministic detection engine** — brute force → successful login → data download; phishing/risky links; prompt injection in untrusted log content.
4. **Admin dashboard with login and live updates** — Supabase Auth, RLS, Realtime feed, alert cards, evidence, approval buttons.
5. **Nexus agent layer** — investigates evidence, explains in plain English, proposes tools; never touches the database, firewall, or accounts directly.
6. **Demo replay, reset, and polish** — normal traffic, attack, phishing, prompt injection, reset, Playwright smoke tests, deployed Vercel check.

## Risks and simpler backups

| Risk | Simpler backup |
|---|---|
| Vercel Functions stop after 5 minutes and Hobby Cron cannot run every minute | Keep watching in the local collector; the hosted app only receives events. If Realtime fails, the dashboard polls every 2–3 seconds. |
| Vercel Hobby refuses a GitHub Organization repo | Use a personal GitHub repository. |
| Supabase Free pauses after a week of inactivity or Realtime misbehaves | Restore the project in Supabase dashboard; dashboard polling keeps working. Keep only demo data so 500 MB is plenty. |
| Gemini rate limit, outage, or privacy concern | Use rule-based explanations. Never send raw logs to the AI service. The demo passes without Gemini. |
| Login email is slow during judging | Use a pre-created demo admin account with a password; do not depend on magic links. |
| Secret pushed to GitHub | Put keys in Vercel Environment Variables and local `.env.local`; never commit `.env.local`. Rotate exposed keys immediately. |

Overall fallback: replay events through the same real ingestion API, poll the dashboard instead of Realtime, and show rule-based explanations instead of calling the AI service.

## Official documentation checked

- Next.js: https://nextjs.org/docs/app/getting-started/installation
- Tailwind CSS: https://tailwindcss.com/docs/installation/using-postcss
- Supabase Realtime: https://supabase.com/docs/guides/realtime
- Supabase Auth with Next.js: https://supabase.com/docs/guides/auth/server-side/nextjs
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase pricing: https://supabase.com/pricing
- Vercel limits: https://vercel.com/docs/limits
- Vercel GitHub integration: https://vercel.com/docs/git/vercel-for-github
- Vercel Cron limits: https://vercel.com/docs/cron-jobs/usage-and-pricing
- Vercel environment variables: https://vercel.com/docs/environment-variables
- GitHub plans: https://docs.github.com/en/get-started/learning-about-github/githubs-plans
- Gemini API getting started: https://ai.google.dev/gemini-api/docs/get-started
- Gemini API pricing: https://ai.google.dev/gemini-api/docs/pricing
- Gemini API rate limits: https://ai.google.dev/gemini-api/docs/rate-limits
- Vitest: https://vitest.dev/guide/
- Playwright: https://playwright.dev/docs/intro
- Zod: https://zod.dev/
