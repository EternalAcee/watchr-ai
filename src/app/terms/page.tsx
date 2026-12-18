import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms of Use — Watchr AI",
  description:
    "Interim terms for the Watchr AI hackathon prototype and its connected-app security monitoring features.",
};

const sections = [
  {
    title: "1. Prototype terms",
    body: [
      "Watchr AI is an open-source hackathon prototype provided for evaluation and controlled use. By creating a workspace or connecting an app, you agree to these interim terms. If you use Watchr for an organization, you confirm that you are authorized to connect its apps and share the relevant security events.",
      "These terms are temporary and will be replaced before a commercial launch. The open-source license in the GitHub repository governs use of the source code; these terms govern use of the hosted service.",
    ],
  },
  {
    title: "2. What Watchr does",
    body: [
      "Watchr receives security events from sources you connect, groups related events into incidents, uses rules and AI to explain possible risk, and records decisions. Low-risk actions may be automated, while higher-risk actions can wait for an owner or administrator to allow or stop them. Automatic response actions may be simulated or may be delivered to a connector that supports them.",
      "Watchr is an assistant, not a guarantee. It does not detect every attack or vulnerability and must not be your only security control. You are responsible for reviewing incidents, maintaining backups, securing your accounts, and deciding whether an action is appropriate.",
    ],
  },
  {
    title: "3. Acceptable use",
    body: [
      "Use Watchr only for apps, accounts, and data you own or are authorized to monitor. Do not use it to access another person's systems, violate law, distribute malware, harass anyone, probe the service for unauthorized access, or interfere with its operation.",
      "You must keep your account credentials secure and tell us promptly if you believe your workspace has been accessed without permission.",
    ],
  },
  {
    title: "4. Your data and connected services",
    body: [
      "You keep ownership of your workspace data and grant Watchr permission to process it as needed to provide the service, as described in the Privacy Notice. You are responsible for the legality of the logs and events you send and for the permissions you grant to Watchr through third-party providers.",
      "Third-party services such as Supabase, Firebase, Google Cloud, Vercel, and Fireworks AI/Nexus have their own terms and availability. A provider may change, limit, or suspend its API, and Watchr cannot guarantee that every connection will always be available.",
    ],
  },
  {
    title: "5. Availability and security",
    body: [
      "The prototype is provided on an as-is and as-available basis without warranties to the extent permitted by law. Features may change, break, or be removed during the buildathon and testing period. We do not promise uninterrupted availability, error-free detection, or that a proposed action will always succeed.",
      "We use reasonable safeguards for a prototype, including encrypted provider tokens and workspace separation, but no system is perfectly secure. You should not connect production systems or sensitive regulated data unless you have independently reviewed the risks and have a fallback plan.",
    ],
  },
  {
    title: "6. Limitation of liability",
    body: [
      "To the extent permitted by law, Watchr AI and its contributors are not liable for indirect, incidental, special, or consequential damages, lost profits, lost data, business interruption, or harm caused by an attack, a missed detection, a false alarm, or an automated or approved action. Nothing in these terms limits liability that cannot legally be limited.",
    ],
  },
  {
    title: "7. Changes and contact",
    body: [
      "We may update these interim terms as the prototype changes. The effective date at the top shows the current version. You can stop using Watchr at any time, disconnect connected apps, and request workspace deletion.",
      "Questions about these terms can be sent to eternalacee@gmail.com. These terms were published on December 18, 2026.",
    ],
  },
];

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#050a08] text-[#e8f0ec]">
      <div className="mx-auto max-w-4xl px-6 py-10 lg:px-8 lg:py-16">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-white/45 transition hover:text-white"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back to Watchr AI
        </Link>

        <header className="mt-10 border-b border-white/10 pb-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#9ff06b]/20 bg-[#9ff06b]/8 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#b8ff88]">
            <FileText className="size-3.5" aria-hidden />
            Interim hackathon terms
          </div>
          <h1 className="mt-5 text-4xl font-semibold tracking-[-0.045em] text-white sm:text-5xl">
            Terms of Use
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-white/50">
            The rules for using the Watchr AI prototype and connecting your apps
            to its security monitoring features.
          </p>
          <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-white/30">
            Effective December 18, 2026
          </p>
        </header>

        <div className="mt-10 space-y-9">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-xl font-semibold tracking-[-0.02em] text-white">
                {section.title}
              </h2>
              <div className="mt-3 space-y-3">
                {section.body.map((paragraph) => (
                  <p key={paragraph} className="text-sm leading-7 text-white/55">
                    {paragraph}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>

        <footer className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-white/35 sm:flex-row sm:items-center sm:justify-between">
          <p>Watchr AI · Interim terms of use</p>
          <div className="flex gap-4">
            <Link href="/privacy" className="transition hover:text-white">
              Privacy
            </Link>
            <Link href="/terms" className="transition hover:text-white">
              Terms
            </Link>
          </div>
        </footer>
      </div>
    </main>
  );
}
