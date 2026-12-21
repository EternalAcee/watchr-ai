# Watchr AI — stack and setup

Updated December 18, 2026.

## One-sentence scope

**Watchr AI is an open-source, Nexus-powered real-time security agent for companies and IT admins. It watches real security events, detects attacks and phishing, pauses only risky actions for the admin to allow or stop, and logs everything. URLs are one signal, not the product.**

## Recommended stack

| Layer | Pick | Everyday comparison | Why it fits |
|---|---|---|---|
| Frontend | Next.js 16 App Router + React + TypeScript + Tailwind CSS | Dining room and menu | One project builds the control room, onboarding, sign-up, and backend routes. |
| Backend | Next.js Route Handlers + Server Actions + Zod | Kitchen and security desk | Validates events, connector pairing, settings, team changes, and approvals in one codebase. |
| Data, auth, realtime | Supabase Free — Postgres, Auth, RLS, Realtime | Secure warehouse with ID checker and intercom | Stores each company separately, protects rows with RLS, and updates the dashboard live. |
| Hosting | GitHub Free + Vercel Hobby | Filing cabinet and automatic publisher | Push to `main` deploys automatically; every branch push gets a preview. |
| Agent | Nexus Auto via Fireworks Responses API + deterministic rules fallback | Brain + checklist | Expanded rules detect common attacks reliably; Nexus Auto (`model: auto`) explains incidents and suggests next steps. No Gemini key is required. |
| Real connector | Watchr Connect agent + Supabase and Firebase OAuth provider connections | Security cameras attached to the app | Reads an app folder or connects a Supabase/Firebase project, sends real events, and applies approved Protect-mode actions. Only Supabase and Firebase provider connections are live; Connect with AI, Watchr Connect, and the own-server helper also work. Vercel, Netlify, and Cloudflare are not active. |
| Testing | Vitest + Playwright + GitHub Actions | Checklist, robot user, inspector | Covers detection, guard, multi-company isolation, onboarding, settings, and mobile layout. |

## Accounts and free plans

| Account | Plan | Notes |
|---|---|---|
| GitHub | Free | Personal account, public open-source repository. |
| Vercel | Hobby, $0 | 1M function invocations, 4 CPU hours, 100 GB transfer, 100 deployments/day; functions max 5 min; Cron once/day. |
| Supabase | Free, $0 | 500 MB DB, 50k MAU, 200 Realtime peak connections, 2M messages/month; pauses after 1 week of inactivity. |
| Firebase / Google Cloud | Spark/free tier | Used for the Firebase provider connection and Cloud Logging read access. Google OAuth is published to production; Google may still show an unverified-app notice while branding/scopes remain unverified. |
| Google AI Studio / Gemini | Not needed | Removed from the required setup. |

## Onboarding flow

1. **Create account and company** — name, email, password, searchable role, searchable industry/niche (including Blockchain & Crypto), company name.
2. **Connect your app** — every sign-in without a connected app returns here. Choose Connect automatically and pick where the app lives: Supabase, Firebase, Website hosting, My own computer/server, or I’m not sure.
3. **Sign in and choose the project** — Supabase or Firebase OAuth lists projects and connects the selected one. Own computer/server reads the app folder and starts a Node/Next app with Watchr attached.
4. **Enter the control room immediately** — the dashboard is not locked waiting for events; Watchr starts operating when events arrive.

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
