import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { WatchrMark } from "@/components/watchr-logo";
import { isDemoMode } from "@/lib/supabase/config";
import { LoginForm } from "./login-form";

export const instant = false;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  if (isDemoMode()) redirect("/admin");
  const params = await searchParams;
  const rawError = params.error;
  const initialError = Array.isArray(rawError) ? rawError[0] : rawError;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050a08] text-[#e8f0ec]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_15%,rgba(159,240,107,0.12),transparent_34%),radial-gradient(circle_at_85%_80%,rgba(50,213,131,0.08),transparent_32%)]" />
      <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-12 px-6 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:px-10">
        <section className="space-y-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-white/55 transition hover:text-white"
          >
            <ArrowLeft className="size-4" aria-hidden />
            Back to overview
          </Link>
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#9ff06b]/20 bg-[#9ff06b]/8 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-[#b8ff88]">
              <WatchrMark height={12} />
              Watchr AI · admin access
            </div>
            <h1 className="max-w-xl text-4xl font-semibold tracking-[-0.04em] text-balance sm:text-5xl">
              The control room for your company&apos;s security events.
            </h1>
            <p className="max-w-lg text-base leading-7 text-white/55">
              Watchr watches real events, explains what looks risky, and pauses
              only the actions that need a human decision. You stay in control.
            </p>
          </div>
          <div className="grid max-w-lg gap-3 sm:grid-cols-2">
            {[
              "Observe first. Pause only real risk.",
              "Every action passes through the guard.",
              "Admin overrides are recorded.",
            ].map((item) => (
              <div
                key={item}
                className="flex items-start gap-2.5 rounded-xl border border-white/8 bg-white/[0.025] p-3.5 text-sm leading-6 text-white/65"
              >
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#9ff06b]" aria-hidden />
                {item}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-[#0a1410]/90 p-7 shadow-[0_28px_80px_rgba(0,0,0,0.42)] backdrop-blur sm:p-9">
          <div className="mb-7 space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#9ff06b]">
              Secure sign-in
            </p>
            <h2 className="text-2xl font-semibold tracking-[-0.03em]">
              Sign in as an IT admin
            </h2>
            <p className="text-sm leading-6 text-white/45">
              Use the admin account created in your Supabase project.
            </p>
          </div>
          <LoginForm initialError={initialError ?? ""} />
          <p className="mt-5 text-center text-sm text-white/40">
            New to Watchr?{" "}
            <Link href="/signup" className="text-[#b8ff88] hover:underline">
              Create an account and company
            </Link>
          </p>
          <p className="mt-3 text-center text-xs leading-5 text-white/30">
            Protected by Supabase Auth and Row Level Security.
          </p>
        </section>
      </div>
    </main>
  );
}
