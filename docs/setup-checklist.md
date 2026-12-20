# Watchr AI — setup and verification checklist

Last updated: December 20, 2026.

## Implemented

- [x] Public sign-up with company creation and owner access.
- [x] Google sign-in on login and sign-up through Supabase Auth; new Google users complete a short workspace setup step before onboarding.
- [x] Owner-only workspace deletion in Settings with typed workspace-name confirmation.
- [x] Provider project ownership guard: the same Supabase/Firebase project cannot be connected to two workspaces; invited admins join the owning workspace instead. Production migration `0006_provider_project_claims.sql` applied.
- [x] Settings and team audit entries for company/profile changes and teammate add/update/remove actions.
- [x] Searchable job role and industry/niche fields, including **Blockchain & Crypto**.
- [x] Separate company workspaces with RLS isolation.
- [x] Connected-app gate: sign-up and every sign-in without a connected app return to “Connect your app”; the dashboard opens immediately when an app connects, even with zero events.
- [x] Onboarding location chooser: Supabase, Firebase, Website hosting (Vercel / Netlify / Cloudflare), My own computer/server, and “I’m not sure”.
- [x] Supabase OAuth provider branch: sign-in → project list → Connect, encrypted tokens in `provider_connections`, logs API polling, GitHub Actions background poll.
- [x] Firebase OAuth provider branch: Google sign-in → Firebase project list → Connect, encrypted tokens in `provider_connections`, Cloud Logging API polling, GitHub Actions background poll.
- [x] Own-server folder agent: reads a Node/Next app folder, starts it with a local HTTP hook, tails any `.log` files as a bonus, and requires no `.log` file.
- [x] One-time pairing codes and hashed connector tokens.
- [x] Standalone Watchr Connector script (`public/watchr-connector.mjs`).
- [x] Real event ingestion with per-connector watch preferences.
- [x] Protect-mode action queue and connector acknowledgement for `block_ip`, `block_domain`, and `lock_account`.
- [x] Separate control-room sections: Overview, Live Events, Incidents, Approvals, Audit Trail, Connectors, Safe List, Settings, Demo Lab.
- [x] Settings: company profile, industry, timezone, default mode, personal profile/password, team members and access, teammate temporary-password invites.
- [x] Safe List add/remove.
- [x] Nexus Auto connected through Fireworks Responses API (`FIREWORKS_API_KEY`, `NEXUS_AGENT_MODEL=auto`); live call verified returning `provider: nexus`.
- [x] Gemini removed from dependencies, env, health, and UI.
- [x] Switch-account flow on `/signup` prevents the signed-in demo redirect confusion.
- [x] Throwaway verification accounts and companies removed; Acme Demo Shop and Maya left intact.
- [x] Production verified: Demo Lab incident shows `Agent · nexus` with a live Nexus Auto explanation.
- [x] Production verified: signed-in `/signup` shows the Switch account screen and signs out to the public sign-up form.
- [x] Watchr Connect server package (`packages/watchr-connect`) with pairing, event sending, command polling, and `onAction` Protect handler.
- [x] Supabase, Firebase, and Node/Next examples and onboarding snippets; Supabase & Firebase are first-class tabs.
- [x] No event gate: `/api/onboarding/complete` requires a connected app, not an event; the dashboard opens immediately after connection.
- [x] Local integration verified: Supabase onboarding secret → `watchr-connect` sent 8 events → Nexus explained incident → Protect handler received `lock_account` and `block_ip` → dashboard showed `Delivered to connector`.
- [x] Production verified: hosted `/watchr-connect.tgz` and `/watchr-connect.mjs` return 200; Connectors onboarding generated a server secret; hosted `watchr-connect` sent 8 real events; Nexus explained the incident; Protect `onAction` received `lock_account` and `block_ip`; dashboard showed `Delivered to connector`; Demo Lab reset clean.
- [x] Production verified December 17: fresh sign-up landed on the single Connect your app screen, dashboard stayed locked with zero events, Windows launcher downloaded with the one-time code, hosted `watchr-connect-agent.mjs` paired and sent a real failed login from a local `.log` file, dashboard unlocked automatically, Connectors led with automatic/AI options, AI prompt copied and sent a second real event, mobile 390px had no overflow, and the throwaway account/workspace was removed.
- [x] Local verified December 17: fresh sign-up → Connect your app → location chooser → “I’m not sure” helper → own-server folder agent started a Node app with no `.log` file → dashboard opened immediately with zero events → real HTTP login/download events arrived after connection → mobile 390px had no overflow → throwaway account/workspace removed.
- [x] Supabase OAuth app published under EternalAcee’s Org; client ID/secret stored only in Vercel production and local `.env.local` (never GitHub). Official logs API query verified against the Watchr project with a real failed-login probe.
- [x] Production verified December 18: fresh sign-up returned to Connect your app, Supabase OAuth start redirected with the correct client ID, production callback URL and PKCE challenge, hosted folder agent started a Node app with no `.log` file, dashboard opened immediately with zero events, real login/download events arrived after connection, provider-poll endpoint returned 200, the GitHub Actions poll workflow succeeded, and the throwaway account/workspace was removed.
- [x] Firebase project `Watchr AI` (`watchr-ai`, project number `362099813849`) created in Firebase; Google Cloud access remains with the separate Google Cloud owner account, which accepted project Owner access. Google Auth Platform branding created, Cloud Logging API verified enabled, and a Web OAuth client created with the production callback URL.
- [x] Production verified December 18: fresh sign-up returned to Connect your app, choosing Firebase showed the enabled **Continue with Firebase** button, and the production start endpoint returned 307 to Google with the correct client ID, callback URL, Firebase and Logging read scopes, offline access, consent prompt, state, and PKCE S256 challenge. Throwaway account/workspace removed.
- [x] Public `/privacy` and `/terms` pages published for OAuth branding, verified live, added to Google Auth Platform branding, and saved. Google OAuth publishing status changed from Testing to **In production**.
- [x] New transparent Watchr logo uploaded to Google Auth Platform branding and saved; Google Search Console ownership of `https://watchr-ai.vercel.app` verified via the HTML meta tag on December 19, 2026.
- [ ] Retry Google OAuth branding verification after Google's required 24-hour wait following Search Console ownership verification.
- [x] Firebase real user flow confirmed by the account owner: Google showed the unverified-app warning, the user continued, selected the Watchr project, clicked Connect, and Watchr opened the dashboard. Real-event ingestion proof remains tracked separately below.
- [x] Production Firebase ingestion verified December 19: wrote a controlled real Google Cloud Logging entry (`failed login ... ip=203.0.113.250`) in project `watchr-ai`, triggered the production provider poll, received `{polled:1, events:1, errors:[]}`, confirmed the row in `security_events` mapped to `provider:firebase` / `login_failed` / severity `medium`, and confirmed `last_event_at` updated with no connection error. The controlled log stream and proof event were then deleted; the user's Firebase connection remains `connected`.
- [x] Expanded deterministic detections implemented with unit tests: brute force without download, password spraying/credential-stuffing burst, suspicious sign-in after failures, download/export spike, dangerous privileged-access change, SQL injection/XSS/path traversal, and request-abuse burst.
- [x] Demo Lab scenarios added for password spraying, SQL injection, and suspicious admin change; provider-log normalization keeps web-attack and privileged-change evidence.
- [x] CSV export added for Live Events, Incidents, and Audit Trail; incident search/risk filter and audit search added.
- [x] Supplied mark redesigned with a transparent background in Watchr lime/dark brand colors and integrated across landing, auth, onboarding, control room, favicon, Apple icon, and README. The stale Next.js favicon was replaced with the Watchr mark.
- [x] MIT License and open-source repository setup.
- [x] Public privacy and terms pages added for OAuth branding; review them before commercial launch.
- [x] Mobile layout fixed and verified at 390px with no page-level horizontal overflow.

## Verified locally against Supabase

- [x] Public sign-up creates an Auth user, company organization, and owner membership.
- [x] Onboarding select-all toggles correctly.
- [x] Connector pairing code is generated and exchanged for a connector token.
- [x] Real events sent with the connector token appear in the company's dashboard.
- [x] Credential attack creates an incident; Protect mode queues both actions for the connector.
- [x] Connector polls queued commands and acknowledges delivery.
- [x] Safe List add works.
- [x] Company settings save.
- [x] Teammate is added with a temporary password and can sign in.
- [x] Member cannot manage connectors.
- [x] A second company cannot see the first company's events, incidents, company name, or safe list.
- [x] Mobile 390px overview renders correctly.
- [x] Production smoke test passed: fresh public sign-up, onboarding, connector pairing, real event ingestion, Protect queue/delivery, Demo Lab, Settings save, and mobile 390px.

## Live resources

- GitHub: https://github.com/EternalAcee/watchr-ai (public, MIT License)
- Production: https://watchr-ai.vercel.app
- Vercel project: `watchr-ai` in `eternalacee-3418` (Hobby)
- Supabase project: `watchr-ai`, ref `coilfndaanniabzfsrzk`, region `eu-west-1`
- Firebase / Google Cloud project: `Watchr AI`, project ID `watchr-ai`, project number `362099813849`
- Migrations applied: `0001_init.sql`, `0002_multitenant_onboarding.sql`, `0003_connector_status.sql`, `0004_allow_duplicate_connector_names.sql`, `0005_provider_connections.sql`, `0006_provider_project_claims.sql`

## Secrets

`.env.local` is gitignored and is never made public. The public repository only contains `.env.example` with empty placeholders. Server-only provider variables (`WATCHR_TOKEN_ENCRYPTION_KEY`, `WATCHR_POLL_SECRET`, `SUPABASE_OAUTH_CLIENT_ID`, `SUPABASE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`) live only in Vercel production and local environment settings. Run a secret scan before changing GitHub visibility to public.
