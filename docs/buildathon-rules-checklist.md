# Fireworks Ultra-fast Buildathon — Watchr checklist

Source: https://ultra-fast-buildathon.fireworks.ai/rules and `/rubrics` (rechecked December 18, 2026).

## Key rules

- Build period: December 14–20, 2026. Official deadline shown on the rules page: Sunday, December 20 at 8:59 PM PST / Monday, December 21 at 04:59 UTC.
- Solo builders and teams up to five are allowed.
- The project must be built during the event and demonstrate **meaningful use of Fireworks Nexus**.
- Public GitHub repository required.
- Demo video on HackerSquad with a **human speaker** explaining the problem, running the project with a real input, and showing how Nexus was used. AI-generated voiceovers are prohibited.
- Private Nexus usage proof: two redacted screenshots per builder from their registered account with Nexus Account ID visible — Analytics → Usage (build-week dates, tokens, model names) and Savings (last seven days of savings and spend). Hide API keys, emails, and billing details.
- Submit project overview, builder/track info, coding agent, Nexus model option, and honest limitations.
- Verified Nexus use is required for prize eligibility.

## Watchr alignment

- Watchr is built during the build window using **Nexus Auto / Codex**.
- Watchr's live incident explanation layer calls **Nexus Auto through Fireworks Responses API** (`model: auto`) and shows `Agent · nexus` on incidents.
- The deterministic rules agent remains a safety fallback, not a replacement for Nexus.
- Public GitHub repo with MIT License is live.
- Production app is live at https://watchr-ai.vercel.app.
- Track: **Indie**, solo builder **Eternal Anni**.
- Indie rubric: User value 40%, Technical execution 30%, Presentation and demonstration 25%, Documentation 5%.

## Still needed for submission

- [ ] Record a demo video with a human speaker showing a real log file or real app event producing a Watchr incident, Nexus explaining it, and the Guard/admin decision.
- [ ] Take the two redacted Nexus proof screenshots: Analytics → Usage and Savings.
- [ ] Finalize the short project overview (180-character limit) and limitations note for the submission form. Copy is in `docs/submission/02-form-answers.md`; long-form overview is in `docs/submission/05-project-overview.md`.
- [x] Confirm track and contributor: Indie, solo builder Eternal Anni.
- [ ] Complete builder/social fields and Nexus Account ID in the private form.
- [ ] Submit through HackerSquad before the deadline.
