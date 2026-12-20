# Watchr AI — Project Overview and Limitations

## Project

**Watchr AI** is an open-source, real-time security agent for small companies and IT admins. It ingests real security events from a paired app or server, correlates noisy events into incidents, uses Nexus Auto to explain what happened, sends proposed actions through an Action Guard, and requires an admin for high-risk or irreversible decisions.

## Links

- Live app: https://watchr-ai.vercel.app
- Public repository: https://github.com/EternalAcee/watchr-ai
- License: MIT

## Submission fields

- **Builder / contributors:** Eternal Anni (solo builder)
- **Track:** Indie
- **Coding agent:** OpenAI Codex
- **Nexus model option:** Nexus Auto (`model: auto`) through the Fireworks Responses API
- **Buildathon:** Fireworks Ultra-fast Buildathon, December 14–20, 2026

## Problem

Smaller teams do not usually have a security operations center. Failed sign-ins, suspicious downloads, risky links, and unusual log entries arrive separately. By the time someone understands what happened, evidence is scattered and the safe response window has passed.

Generic log dashboards show data. Generic automation can be dangerous if it blindly deletes, blocks, or locks without context. Watchr is built for the missing middle: enough automation to act quickly, enough human control to avoid becoming a black box.

## What Watchr does

1. **Paired real event collection** — onboarding asks where the app lives. Supabase and Firebase connect through OAuth sign-in → project picker → Connect and Watchr pulls real logs through the official APIs. The own-server helper reads the app folder, starts a Node/Next app with a local HTTP hook, and sends real login/download/firewall events without requiring a `.log` file.
2. **Incident correlation** — Watchr correlates events into evidence-backed detections: credential attack followed by download, brute force, password spraying/credential-stuffing bursts, suspicious sign-in after failures, export/download spikes, dangerous privileged-access changes, SQL injection/XSS/path-traversal payloads, phishing links, prompt injection in untrusted logs, and blocked-request/API-abuse bursts.
3. **Nexus Auto explanation** — Nexus Auto receives sanitized incident evidence and returns a plain-English explanation, confidence, and proposed next actions. The UI shows when `Agent · nexus` handled the incident.
4. **Action Guard** — deterministic rules evaluate every proposed action. The Guard can auto-allow low-risk reversible actions, pause high-risk actions for admin review, and deny unsafe targets such as trusted IPs.
5. **Human override and auditability** — admins can Allow or Stop paused actions. Watchr records the event evidence, Nexus explanation, Guard reason, decision-maker, delivery result, and timestamps.
6. **Real Protect-mode delivery** — approved IP/domain blocks and account locks are queued to the connector. The connector writes them to a local blocklist or locked-accounts file and acknowledges delivery. Destructive action types are never executed automatically.

## Meaningful use of Nexus

Watchr does not use Nexus to replace its safety controls. Detection runs deterministically first, then incident evidence is passed to Nexus Auto through the Fireworks Responses API. Nexus explains the incident and proposes possible actions, while the Action Guard constrains what can actually run.

If Nexus is unavailable or returns invalid output, Watchr falls back to deterministic explanations so the security loop remains useful. This makes Nexus the visible reasoning layer for incident explanation and proposed response, not a demo-only label.

## Technical implementation

- **App:** Next.js 16 App Router, React, TypeScript, Tailwind CSS.
- **Backend:** Next.js Route Handlers, Server Actions, and Zod validation.
- **Database, auth, and isolation:** Supabase Postgres, Auth, Row Level Security, and Realtime.
- **Agent:** Fireworks Nexus Auto with a deterministic rules fallback.
- **Connector:** dependency-free Node.js script for pairing, app-folder scanning, local HTTP observation, log tailing as a bonus, event delivery, command polling, and local Protect-mode actions. Supabase and Firebase OAuth connections store encrypted tokens and poll through a GitHub Actions schedule.
- **Testing:** Vitest, Playwright, GitHub Actions, production smoke tests, and mobile-layout checks. The detection suite covers positive, negative, and trusted-target cases for the expanded rules.
- **Deployment:** Vercel Hobby with continuous deployment from GitHub.

## Demo evidence

The submission video shows the live loop using a real paired connector and real appended log events:

```text
real failed logins + successful login + file download
→ Watchr incident
→ Nexus Auto explanation
→ Action Guard pause
→ admin Allow / Stop override
→ connector writes a real local blocklist entry
→ audit trail records the full chain
```

The private Nexus usage proof is a redacted Fireworks dashboard screenshot showing Nexus model usage during the build window.

## Honest limitations

Watchr is a working buildathon product, not a fully hardened enterprise security platform.

- **Integration scope:** Supabase and Firebase OAuth are wired and live. Watchr's Google OAuth app for Firebase is published to production, so the test-user allowlist no longer blocks other Google accounts; Google may still show its standard unverified-app notice while branding/scopes remain unverified. Vercel, Cloudflare, and Netlify show their sign-in choices but are not active: Vercel project and monitoring permissions remain in private beta on the Watchr account, and Netlify's public API does not expose runtime security logs. The own-server helper supports Node/Next apps and writes local blocklist/locked-account files unless the app supplies an `onAction` handler.
- **Event sources:** first-class deterministic detection covers the rule families listed above. Malware/ransomware behavior, insider misuse, and attacks that require endpoint or packet telemetry are not fully covered. Nexus explanations require review and deterministic rules remain the fallback.
- **Mobile proof:** the web app is responsive and verified at a 390px viewport, but there are no native iOS or Android apps.
- **Real-time scope:** Watchr receives events from the paired connector and can pause proposed response actions; it is not a full host intrusion-prevention system.
- **Safety boundaries:** the connector intentionally refuses destructive action types. Only approved or auto-allowed IP blocks, domain blocks, and account locks are written locally.
- **Agent dependence:** Nexus explanations require review and can fail or be unavailable. Watchr’s deterministic fallback keeps the loop working, but LLM explanations are not legal or incident-response advice.
- **Security hardening:** production sign-in still needs email verification, password reset, rate limiting, CAPTCHA, MFA, active-session management, and a broader independent security review.
- **Operational maturity:** there are no native Slack/email alerting workflows, no long-term data-retention controls, and no enterprise compliance certifications.

## Why this matters

Watchr shows that an AI security assistant can be useful without being unsafe. Nexus supplies explainable reasoning, deterministic rules and Action Guard enforce safety boundaries, and the human admin makes the final high-risk call. The result is a transparent, auditable loop that small teams can actually understand.
