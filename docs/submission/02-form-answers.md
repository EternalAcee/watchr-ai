# HackerSquad submission form answers

Form: https://ultra-fast-buildathon.fireworks.ai/dashboard/submit#project

Use these as copy-paste starting points. Check the form’s exact character limits before submitting.

## Project name

Watchr AI

## Short project overview

With cyberattacks rising, Watchr AI helps small IT teams detect potential cyber attacks in noisy events, with Nexus Auto explaining risk and admins controlling high-risk actions.

## What did you build on?

Next.js 16, React, TypeScript, Tailwind CSS, Supabase (Postgres, Auth, RLS), Vercel, and Fireworks Nexus Auto through the Responses API. Built with OpenAI Codex.

## Track

Indie

## Builder / contributors

Eternal Anni — solo builder

## Coding agent

OpenAI Codex

## Nexus model option

Nexus Auto (`model: auto`) through the Fireworks Responses API

## Nexus Account ID

[Paste your Nexus Account ID from Fireworks]

## Nexus usage note

I used Nexus Auto through the Fireworks Responses API as Watchr’s primary incident explanation layer. Watchr sends sanitized incident evidence to Nexus Auto, which returns a plain-English explanation and proposed next actions. Deterministic rules are only a fallback.

## Social profiles

- LinkedIn: [paste or mark unavailable]
- X / Twitter: [paste or mark unavailable]
- Discord: [paste or mark unavailable]

## Links

- Live app: https://watchr-ai.vercel.app
- GitHub: https://github.com/EternalAcee/watchr-ai
- License: MIT

## What we built

Watchr AI is an open-source real-time security agent for small companies and IT admins. It connects to real event sources, correlates noisy events into incidents, uses Nexus Auto to explain what happened and propose next steps, sends proposed actions through a deterministic Action Guard, and requires an admin for high-risk decisions.

## How Watchr uses Nexus

Detection runs locally and deterministically first. When an incident is created, Watchr sends the incident evidence to Nexus Auto through the Fireworks Responses API. Nexus returns the plain-English explanation and proposed next actions shown in the incident. Action Guard independently checks every proposal before anything can run. If Nexus is unavailable, Watchr falls back to deterministic rules so the security loop stays reliable; Nexus is the primary explanation layer.

## Honest limitations

Watchr is a working buildathon product, not a fully hardened enterprise security platform.

- Supabase and Firebase OAuth connections are live. Vercel, Netlify, and Cloudflare automatic source connections are not active yet.
- Native iOS/Android SDK and Auth0 adapter are not built. Mobile apps with a backend can connect through Supabase, Firebase, or Watchr Connect.
- Detection covers credential attacks, brute force, password spraying, suspicious sign-ins, download spikes, privileged-access changes, web attacks, phishing links, prompt injection, and request-abuse bursts. It is not a complete host intrusion-prevention system.
- Protect-mode delivery is real for block IP, block domain, and lock account through a connector with an action handler. Destructive actions are never executed automatically.
- Production hardening still needs email verification, password reset, MFA, CAPTCHA, rate limiting, and broader security review.

## Demo video checklist

- Human speaker explains the problem.
- Real backend or connector sends real events to production.
- Incident shows `Agent · nexus`.
- Nexus explanation and proposed actions are visible.
- Action Guard decision is visible.
- Admin Allow/Stop is visible.
- Connector delivery is visible.
- Audit Trail is visible.
- No secrets or private data are visible.
