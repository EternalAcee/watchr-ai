# Watchr AI — stack and setup

Updated December 16, 2026.

## One-sentence scope

**Watchr AI is an open-source, Nexus-powered real-time security agent for companies and IT admins. It watches real security events, detects attacks and phishing, pauses only risky actions for the admin to allow or stop, and logs everything. URLs are one signal, not the product.**

## Recommended stack

| Layer | Pick | Everyday comparison | Why it fits |
|---|---|---|---|
| Frontend | Next.js 16 App Router + React + TypeScript + Tailwind CSS | Dining room and menu | One project builds the control room, onboarding, sign-up, and backend routes. |
| Backend | Next.js Route Handlers + Server Actions + Zod | Kitchen and security desk | Validates events, connector pairing, settings, team changes, and approvals in one codebase. |
| Data, auth, realtime | Supabase Free — Postgres, Auth, RLS, Realtime | Secure warehouse with ID checker and intercom | Stores each company separately, protects rows with RLS, and updates the dashboard live. |
| Hosting | GitHub Free + Vercel Hobby | Filing cabinet and automatic publisher | Push to `main` deploys automatically; every branch push gets a preview. |
| Agent | Nexus Auto via Fireworks Responses API + deterministic rules fallback | Brain + checklist | Rules detect risk reliably; Nexus Auto (`model: auto`) explains incidents and suggests next steps. No Gemini key is required. |
| Real connector | `public/watchr-connector.mjs` Node.js script | Security camera on the company's server | Pairs with a short one-time code, tails a log file, sends real events, and applies approved Protect-mode actions. |
| Testing | Vitest + Playwright + GitHub Actions | Checklist, robot user, inspector | Covers detection, guard, multi-company isolation, onboarding, settings, and mobile layout. |

## Accounts and free plans

| Account | Plan | Notes |
|---|---|---|
| GitHub | Free | Personal account, public open-source repository. |
| Vercel | Hobby, $0 | 1M function invocations, 4 CPU hours, 100 GB transfer, 100 deployments/day; functions max 5 min; Cron once/day. |
| Supabase | Free, $0 | 500 MB DB, 50k MAU, 200 Realtime peak connections, 2M messages/month; pauses after 1 week of inactivity. |
| Google AI Studio / Gemini | Not needed | Removed from the required setup. |

## Onboarding flow

1. **Create account and company** — name, email, password, searchable role, searchable industry/niche (including Blockchain & Crypto), company name.
2. **What should Watchr watch?** — Select all or choose categories.
3. **Connect app/server** — create a one-time pairing code, run the copyable Watchr Connector command, enter the code, choose a log file, send a test event.
4. **Choose response mode** — Monitor is the safe default; Protect lets the connector apply approved blocks and locks.
5. **Enter the control room** — starts with the company's own empty workspace.

## Control room sections

Overview, Live Events, Incidents, Approvals, Audit Trail, Connectors, Safe List, Settings, and a separate Demo Lab sandbox.

## Official documentation checked

- Next.js: https://nextjs.org/docs/app/getting-started/installation
- Tailwind CSS: https://tailwindcss.com/docs/installation/using-postcss
- Supabase Realtime: https://supabase.com/docs/guides/realtime
- Supabase Auth with Next.js: https://supabase.com/docs/guides/auth/server-side/nextjs
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase pricing: https://supabase.com/pricing
- Vercel limits: https://vercel.com/docs/limits
- Vercel GitHub integration: https://vercel.com/docs/git/vercel-for-github
- Vercel environment variables: https://vercel.com/docs/environment-variables
- GitHub plans: https://docs.github.com/en/get-started/learning-about-github/githubs-plans
- Vitest: https://vitest.dev/guide/
- Playwright: https://playwright.dev/docs/intro
- Zod: https://zod.dev/
