import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Radar, ShieldCheck } from "lucide-react";
import { isDemoMode } from "@/lib/supabase/config";
import { SignupForm } from "./signup-form";

export const instant = false;

export default async function SignupPage() {
  await connection();
  if (isDemoMode()) redirect("/admin");

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050a08] text-[#e8f0ec]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(159,240,107,0.12),transparent_32%),radial-gradient(circle_at_90%_85%,rgba(56,189,248,0.06),transparent_28%)]" />
      <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-6 py-10 lg:grid-cols-[0.9fr_1.1fr] lg:px-10">
        <section className="space-y-7">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-white/55 transition hover:text-white">
            <ArrowLeft className="size-4" aria-hidden />
            Back to overview
          </Link>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#9ff06b]/20 bg-[#9ff06b]/8 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#b8ff88]">
            <Radar className="size-3.5" aria-hidden />
            Create your company workspace
          </div>
          <h1 className="max-w-lg text-4xl font-semibold tracking-[-0.045em] text-balance sm:text-5xl">
            Your company&apos;s own security control room.
          </h1>
          <p className="max-w-md text-base leading-7 text-white/50">
            Sign up, tell Watchr about your company, then connect your app in a
            few simple steps. Your workspace starts empty—only your events appear.
          </p>
          <div className="space-y-3 text-sm text-white/50">
            {[
              "Separate workspace and data for every company.",
              "Choose your role and industry so Watchr recommends what to watch.",
              "Start in safe Monitor mode; turn on Protect only when ready.",
            ].map((item) => (
              <p key={item} className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#9ff06b]" aria-hidden />
                {item}
              </p>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-[#0a1410]/92 p-6 shadow-[0_28px_80px_rgba(0,0,0,0.42)] sm:p-8">
          <div className="mb-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9ff06b]">
              Public sign-up
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em]">
              Create your account
            </h2>
          </div>
          <SignupForm />
          <p className="mt-5 text-center text-sm text-white/40">
            Already have an account?{" "}
            <Link href="/login" className="text-[#b8ff88] hover:underline">
              Sign in
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
