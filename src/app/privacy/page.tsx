import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Notice — Watchr AI",
  description:
    "Interim privacy notice explaining how the Watchr AI hackathon prototype handles account and connected-app security data.",
};

const sections = [
  {
    title: "1. About this notice",
    body: [
      "Watchr AI is an open-source hackathon prototype that helps a company watch security events from apps it chooses to connect, explain possible incidents, and record admin decisions. This is an interim notice for the prototype and will be replaced with a reviewed policy before commercial launch.",
      "Watchr AI is the controller of the account and workspace information described here. Each customer remains responsible for having the right to share security events from its own applications.",
    ],
  },
  {
    title: "2. Information we process",
    body: [
      "Account and workspace information: your name, email address, company name, role, industry, settings, and team membership. Authentication credentials are handled by our authentication provider; Watchr does not store your plain-text password.",
      "Connected-app security data: when you connect a provider such as Supabase or Firebase, or run Watchr Connect, Watchr receives security events and log messages from the projects you authorize. Depending on the source, these can include login outcomes, downloads, firewall activity, clicked links, timestamps, IP addresses, account identifiers, and other information present in the selected logs.",
      "Operational records: incidents, evidence summaries, Nexus explanations, Action Guard decisions, approvals, audit records, connector status, and basic technical information needed to operate and secure the service.",
    ],
  },
  {
    title: "3. How we use it",
    body: [
      "We use this information to provide the dashboard, correlate security events, explain possible risks, apply only the actions you approve or that pass the Action Guard, maintain an audit trail, isolate company workspaces, troubleshoot, and protect the service from abuse.",
      "Incident evidence may be sent in redacted form to our AI provider to generate a plain-English explanation and suggested next steps. Watchr does not need to send raw passwords, authentication secrets, or full raw customer logs for that explanation.",
      "We do not sell personal information or use customer security logs for advertising.",
    ],
  },
  {
    title: "4. Service providers and disclosures",
    body: [
      "We rely on service providers for database, authentication, hosting, AI processing, and source-control services, including Supabase, Vercel, and Fireworks AI/Nexus. They process information on our behalf or under their own terms when you choose to use them.",
      "When you connect a provider, Watchr reads only the projects and data you authorize. We may also disclose information if required by law, to protect rights and safety, or as part of a transfer of the project. The source code is open source, but private workspace data and credentials are not published.",
    ],
  },
  {
    title: "5. Storage, security, and retention",
    body: [
      "Connected-provider tokens are encrypted on the server, and workspace data is separated using database access controls. No internet service is completely secure, and the prototype is not intended for regulated or highly sensitive data without additional review.",
      "We keep information while your workspace is active or as needed to operate the prototype. You can disconnect a provider or ask for workspace deletion. Some backup, security, or legal records may remain for a limited period where required.",
    ],
  },
  {
    title: "6. Your choices and contact",
    body: [
      "You can update account and workspace settings, disconnect a connected app, or contact us to request access, correction, export, or deletion of your workspace information. Removing access in a connected provider may also stop future events from being sent.",
      "For privacy questions or requests, contact eternalacee@gmail.com. This interim notice was published on December 18, 2026.",
    ],
  },
];

export default function PrivacyPage() {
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
            <ShieldCheck className="size-3.5" aria-hidden />
            Interim hackathon notice
          </div>
          <h1 className="mt-5 text-4xl font-semibold tracking-[-0.045em] text-white sm:text-5xl">
            Privacy Notice
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-white/50">
            How the Watchr AI prototype handles account information and security
            events from apps you choose to connect.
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
          <p>Watchr AI · Interim privacy notice</p>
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
