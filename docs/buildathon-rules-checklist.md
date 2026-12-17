# Fireworks Ultra-fast Buildathon — Watchr checklist

Source: https://ultra-fast-buildathon.fireworks.ai/rules (read December 17, 2026).

## Key rules

- Build period: December 14–20, 2026. Deadline: December 21, 2026 at 07:59 UTC.
- Solo builders and teams up to five are allowed.
- The project must be built during the event and demonstrate **meaningful use of Fireworks Nexus**.
- Public GitHub repository required.
- Demo video on HackerSquad with a **human speaker** explaining the problem, running the project with a real input, and showing how Nexus was used. AI-generated voiceovers are prohibited.
- Private Nexus usage proof: a redacted Nexus dashboard screenshot from the registered account showing models used and usage/spend during the build window.
- Submit project overview, builder/track info, coding agent, Nexus model option, and honest limitations.
- Verified Nexus use is required for prize eligibility.

## Watchr alignment

- Watchr is built during the build window using **Nexus Auto / Codex**.
- Watchr's live incident explanation layer calls **Nexus Auto through Fireworks Responses API** (`model: auto`) and shows `Agent · nexus` on incidents.
- The deterministic rules agent remains a safety fallback, not a replacement for Nexus.
- Public GitHub repo with MIT License is live.
- Production app is live at https://watchr-ai.vercel.app.

## Still needed for submission

- [ ] Record a demo video with a human speaker showing a real log file or real app event producing a Watchr incident, Nexus explaining it, and the Guard/admin decision.
- [ ] Take a redacted screenshot of the Nexus dashboard showing model usage during the build window.
- [ ] Write the short project overview and limitations note for HackerSquad.
- [ ] Confirm track (Indie or Startup) and list every contributor.
- [ ] Submit through HackerSquad before the deadline.
