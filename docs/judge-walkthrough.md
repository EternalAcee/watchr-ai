# Watchr AI — judge walkthrough

Live app: **https://watchr-ai.vercel.app**

## Fast path (about 3 minutes)

1. Open the live app and choose **Create your workspace**. Fill in name, company, role, industry, email, and password.
2. You land on **Connect your app**. The dashboard is intentionally gated until an app connects. This is the flow judges should test:
   - **Connect automatically** → choose **Supabase** or **Firebase** → sign in → choose a project → **Connect**.
   - As soon as the project connects, Watchr opens the control room immediately. It is allowed to be empty until events arrive.
3. To see the security loop without connecting an external project, open **Demo Lab** from the onboarding footer and click **Run attack replay**.
   - Expect an incident titled **Likely credential attack in progress**.
   - Nexus Auto (or deterministic rules fallback) explains the risk.
   - The Action Guard marks low-risk reversible actions **Auto Executed** and records them in **Audit Trail**.
   - Demo Lab also includes **Test password spray**, **Test SQL injection**, and **Test admin change** to demonstrate the expanded detections.
4. For the manual local proof, download **Watchr Connect** from **My own computer/server**, open it, and choose a Node/Next app folder. It reads the folder, starts the app with the local HTTP hook, and pairs with Watchr—no `.log` file is required.

## What to look for

- **Connect your app before the dashboard**: signing in without a connected app always returns to onboarding.
- **Dashboard opens on connection, not on events**: after Connect, the dashboard is available immediately.
- **Real events**: Supabase and Firebase connections pull security events from the selected project through the official logs APIs. Local Node apps send real HTTP login/download outcomes through the local hook.
- **Nexus + Action Guard**: incidents show plain-English reasoning and safe decisions.
- **Expanded detections**: brute force, password spraying/credential-stuffing bursts, suspicious sign-in after failures, export/download spikes, dangerous privileged-access changes, SQL injection/XSS/path traversal, and request-abuse bursts.
- **Investigation tools**: search/filter events and incidents, search the audit trail, and export events, incidents, or audit records as CSV.
- **Separate company workspaces**: every company has its own organization, connectors, events, incidents, safe list, and team.
- **Mobile**: layouts fit a 390px viewport.

## Honest limits

- **Supabase and Firebase OAuth** are wired and live. Supabase is available to any Supabase user who can authorize Watchr. Watchr's Google OAuth app for Firebase is published to **In production**, so the test-user allowlist no longer blocks other Google accounts. Google may still display its standard unverified-app notice, and an unverified app is subject to Google's lifetime user cap. Vercel, Cloudflare, and Netlify show their sign-in choices but are not active: Vercel project and monitoring permissions remain in private beta on the Watchr account, and Netlify's public API does not expose runtime security logs.
- **Own computer/server** automatically supports Node/Next apps. Other app types stop before pairing and direct the user to **Connect with AI**.
- Local helper Protect actions fall back to local blocklist/locked-account files; a backend `onAction` handler is required for real firewall/account changes.
- Demo Lab is sample data only and never counts as a connected real app.

## Reproduce checks locally

```bash
npm install
npm run check
npm run build
npm run test:e2e
```

Server-only variables live in Vercel or `.env.local` and are never committed. `.env.example` contains blank placeholders only.
