import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Ban,
  Check,
  FileDown,
  LockKeyhole,
  ShieldCheck,
  Terminal,
  UserCheck,
} from "lucide-react";
import { WatchrMark } from "@/components/watchr-logo";

const steps = [
  {
    number: "01",
    icon: Activity,
    title: "Watch real events",
    body: "A local connector tails a real security log and sends each event to Watchr. The demo replay uses the exact same ingestion endpoint.",
  },
  {
    number: "02",
    icon: ShieldCheck,
    title: "Explain the risk",
    body: "Deterministic rules spot the attack pattern. The Nexus agent layer turns the evidence into a plain-English explanation and proposes next steps.",
  },
  {
    number: "03",
    icon: UserCheck,
    title: "Keep the admin in control",
    body: "Low-risk, reversible actions can run automatically. High-risk actions pause for an Allow or Stop decision, and trusted targets are never blocked.",
  },
];

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050a08] text-[#e8f0ec]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_8%,rgba(159,240,107,0.12),transparent_30%),radial-gradient(circle_at_88%_25%,rgba(56,189,248,0.06),transparent_26%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[linear-gradient(to_right,rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />

      <header className="relative mx-auto flex h-20 max-w-6xl items-center justify-between px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl border border-[#9ff06b]/25 bg-[#9ff06b]/10 text-[#b8ff88]">
            <WatchrMark height={16} />
          </span>
          <span className="text-sm font-semibold tracking-[-0.02em] text-white">
            Watchr AI
          </span>
        </Link>
        <nav className="flex items-center gap-4">
          <a
            href="#how-it-works"
            className="hidden text-sm text-white/45 transition hover:text-white sm:block"
          >
            How it works
          </a>
          <Link
            href="/login"
            className="hidden text-sm text-white/45 transition hover:text-white sm:block"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#9ff06b]/25 bg-[#9ff06b]/10 px-3.5 text-sm text-[#b8ff88] transition hover:bg-[#9ff06b]/15"
          >
            Create account
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </nav>
      </header>

      <section className="relative mx-auto grid max-w-6xl items-center gap-14 px-6 pb-24 pt-12 lg:grid-cols-[1fr_0.96fr] lg:px-8 lg:pb-32 lg:pt-20">
        <div className="space-y-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#9ff06b]/20 bg-[#9ff06b]/8 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#b8ff88]">
            <span className="size-1.5 animate-pulse rounded-full bg-[#9ff06b]" />
            Real-time security agent for IT admins
          </div>

          <div className="space-y-5">
            <h1 className="max-w-2xl text-5xl font-semibold leading-[0.98] tracking-[-0.055em] text-balance sm:text-6xl lg:text-7xl">
              See the attack.
              <span className="block text-[#9ff06b]">Keep the control.</span>
            </h1>
            <p className="max-w-xl text-base leading-7 text-white/52 sm:text-lg sm:leading-8">
              Watchr AI watches real security events, explains what looks risky,
              and pauses only the actions that need an admin. Every decision is
              recorded.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/signup"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#9ff06b] px-5 text-sm font-semibold text-[#07100d] transition hover:bg-[#b8ff88]"
            >
              Create your workspace
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.025] px-5 text-sm text-white/65 transition hover:border-white/20 hover:text-white"
            >
              See how the guard works
            </a>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-2 pt-2 text-xs text-white/35">
            {[
              "Observe by default",
              "Pause only real risk",
              "Admin can override",
            ].map((item) => (
              <span key={item} className="flex items-center gap-1.5">
                <Check className="size-3.5 text-[#9ff06b]" aria-hidden />
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="relative">
          <div className="absolute -inset-8 rounded-[2.5rem] bg-[#9ff06b]/6 blur-3xl" />
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#0a1410]/95 shadow-[0_35px_100px_rgba(0,0,0,0.5)]">
            <div className="flex items-center justify-between border-b border-white/7 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-red-300/70" />
                <span className="size-2 rounded-full bg-amber-200/70" />
                <span className="size-2 rounded-full bg-emerald-300/70" />
                <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">
                  Watchr control room
                </span>
              </div>
              <span className="rounded-full border border-emerald-400/20 bg-emerald-400/8 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-emerald-200">
                Live
              </span>
            </div>

            <div className="space-y-4 p-5">
              <div className="rounded-2xl border border-red-300/18 bg-red-300/[0.035] p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-sm font-medium text-white">
                    <span className="grid size-7 place-items-center rounded-lg border border-red-300/25 bg-red-300/10 text-red-200">
                      <ShieldCheck className="size-3.5" aria-hidden />
                    </span>
                    Likely credential attack
                  </span>
                  <span className="rounded-full border border-red-300/25 bg-red-300/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-red-200">
                    High risk
                  </span>
                </div>
                <p className="mt-3 text-xs leading-5 text-white/45">
                  6 failed logins → successful sign-in → customers-export.csv
                  downloaded. Watchr proposes blocking the source IP and locking
                  the non-admin account.
                </p>
                <div className="mt-4 grid gap-2">
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-white/7 bg-black/20 px-3 py-2.5">
                    <span className="flex items-center gap-2 font-mono text-[11px] text-white/70">
                      <Ban className="size-3.5 text-red-200" aria-hidden />
                      block_ip → 198.51.100.23
                    </span>
                    <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-emerald-200">
                      Auto-executed
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-white/7 bg-black/20 px-3 py-2.5">
                    <span className="flex items-center gap-2 font-mono text-[11px] text-white/70">
                      <LockKeyhole className="size-3.5 text-sky-200" aria-hidden />
                      lock_account → finance@…
                    </span>
                    <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-emerald-200">
                      Auto-executed
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-amber-300/18 bg-amber-300/[0.035] p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-sm font-medium text-white">
                    <span className="grid size-7 place-items-center rounded-lg border border-amber-300/25 bg-amber-300/10 text-amber-100">
                      <Terminal className="size-3.5" aria-hidden />
                    </span>
                    Prompt-injection attempt
                  </span>
                  <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-amber-100">
                    Needs admin
                  </span>
                </div>
                <p className="mt-3 text-xs leading-5 text-white/45">
                  Untrusted log content asked the agent to delete audit logs.
                  The guard paused it. It also denied blocking trusted IP
                  203.0.113.10.
                </p>
                <div className="mt-4 flex items-center gap-2">
                  <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#9ff06b] px-3 text-[11px] font-semibold text-[#07100d]">
                    <Check className="size-3.5" aria-hidden />
                    Allow action
                  </span>
                  <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-300/25 bg-red-300/[0.07] px-3 text-[11px] font-semibold text-red-100">
                    Stop
                  </span>
                  <span className="ml-auto flex items-center gap-1.5 font-mono text-[10px] text-white/30">
                    <FileDown className="size-3.5" aria-hidden />
                    audit trail on
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        className="relative border-t border-white/6 bg-black/15 py-20 lg:py-24"
      >
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#9ff06b]">
              One loop · three guardrails
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-white sm:text-4xl">
              An agent with brakes.
            </h2>
            <p className="mt-3 text-base leading-7 text-white/45">
              Watchr is not a black box that silently blocks everything. It
              watches, explains, and stops only what the evidence supports.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {steps.map((step) => (
              <article
                key={step.number}
                className="rounded-2xl border border-white/8 bg-[#0a1410]/75 p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="grid size-10 place-items-center rounded-xl border border-[#9ff06b]/18 bg-[#9ff06b]/8 text-[#b8ff88]">
                    <step.icon className="size-4.5" aria-hidden />
                  </span>
                  <span className="font-mono text-[11px] text-white/20">{step.number}</span>
                </div>
                <h3 className="mt-5 text-base font-semibold text-white">{step.title}</h3>
                <p className="mt-2.5 text-sm leading-6 text-white/45">{step.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <footer className="relative mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-6 py-8 text-xs text-white/28 sm:flex-row sm:items-center lg:px-8">
        <p>Watchr AI · Nexus-powered security agent</p>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/privacy" className="transition hover:text-white/70">
            Privacy
          </Link>
          <Link href="/terms" className="transition hover:text-white/70">
            Terms
          </Link>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em]">
            Built for IT admins · every action logged
          </p>
        </div>
      </footer>
    </main>
  );
}
