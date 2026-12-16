# Watchr AI — setup and verification checklist

Last updated: December 16, 2026.

## Completed locally

- [x] Created the Next.js 16 project inside `implementation layer/`.
- [x] Added Tailwind CSS, Supabase clients, Zod, Gemini SDK, Vitest, and Playwright.
- [x] Built the public landing page, admin login, and live control room.
- [x] Implemented the deterministic detection engine, Action Guard, Nexus/Gemini adapter, and audit trail.
- [x] Implemented memory and Supabase repositories.
- [x] Added the authenticated `/api/events` ingestion endpoint, `/api/state`, `/api/actions/[id]/decision`, `/api/demo`, and `/api/health`.
- [x] Added the local log-file collector and replay scripts.
- [x] Added Supabase migration with tables, RLS policies, Realtime publication, and demo seed.
- [x] Added Vitest unit tests (14 passing).
- [x] Added Playwright browser tests (5 passing in local demo mode).
- [x] Verified production build (`npm run build`).
- [x] Verified local live mode against Supabase: login, reset, attack replay, auto-containment, prompt injection pause, trusted-IP denial, and admin Stop override.

## Completed online

- [x] GitHub private repository: https://github.com/EternalAcee/watchr-ai
- [x] Production URL: https://watchr-ai.vercel.app
- [x] Vercel Hobby project: `watchr-ai` in scope `eternalacee-3418`
- [x] Vercel GitHub integration connected to `EternalAcee/watchr-ai`, production branch `main`
- [x] Supabase project: `watchr-ai`, project ref `coilfndaanniabzfsrzk`, region `eu-west-1`
- [x] Migration `0001_init.sql` applied to Supabase
- [x] Supabase demo admin user `maya@acme-demo.test` created and linked to Acme Demo Shop
- [x] Vercel environment variables set for Production, Preview, and Development:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `WATCHR_CONNECTOR_TOKEN`
  - `WATCHR_DEMO_MODE=false`
  - `WATCHR_AI_PROVIDER=auto`
  - `GEMINI_MODEL=gemini-4-hydrogen`
- [x] GitHub Actions CI passing: lint, types, 14 unit tests, production build, and 5 Playwright browser tests.
- [x] Production smoke test passing: login, live Supabase mode, attack replay, prompt-injection pause, trusted-IP denial, admin Stop override, and reset.

## Optional AI explainer

- [ ] `GEMINI_API_KEY` — add in Vercel when a Google AI Studio key is available. The app works without it using the deterministic Nexus/rules analysis path.
- [ ] Optional `NEXUS_AGENT_URL` and `NEXUS_AGENT_TOKEN` if Nexus exposes a callable HTTP agent endpoint.

## Credentials

The demo admin email is `maya@acme-demo.test`. Its generated password and all server secrets are stored only in the gitignored `.env.local` file under `WATCHR_DEMO_ADMIN_PASSWORD` and the other key names. Never commit that file or paste its values into public chat, GitHub, or screenshots.
