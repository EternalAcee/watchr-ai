import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { WatchrMark } from "@/components/watchr-logo";
import { isDemoMode } from "@/lib/supabase/config";
import { getAdminSession } from "@/lib/watchr/auth";
import { switchAccountAction } from "@/app/login/actions";
import { SignupForm } from "./signup-form";

export const instant = false;

export default async function SignupPage() {
  await connection();
  if (isDemoMode()) redirect("/admin");
  const session = await getAdminSession();

  if (session) {
    return (
      <main className="relative grid min-h-screen place-items-center overflow-hidden bg-[#050a08] px-6 py-12 text-[#e8f0ec]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_15%,rgba(159,240,107,0.12),transparent_34%)]" />
        <section className="relative w-full max-w-lg rounded-3xl border border-white/10 bg-[#0a1410]/92 p-8 text-center shadow-[0_28px_80px_rgba(0,0,0,0.42)]">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl border border-[#9ff06b]/25 bg-[#9ff06b]/10 text-[#b8ff88]">
            <WatchrMark height={18} />
          </div>
          <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9ff06b]">
            Already signed in
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em]">
            You are in {session.orgName}
          </h1>
          <p className="mt-2 text-sm leading-6 text-white/45">
            Signed in as <span className="text-white/70">{session.email}</span>. To create a
            separate company workspace, switch accounts first.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/admin"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] px-5 text-sm text-white/70 transition hover:text-white"
            >
              Go to my dashboard
            </Link>
            <form action={switchAccountAction}>
              <button
                type="submit"
                className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#9ff06b] px-5 text-sm font-semibold text-[#07100d] transition hover:bg-[#b8ff88] sm:w-auto"
              >
                Switch account
              </button>
            </form>
          </div>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 text-xs text-white/35 transition hover:text-white/70"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            Back to overview
          </Link>
        </section>
      </main>
    );
  }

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
            <WatchrMark height={12} />
            Watchr AI · create your workspace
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
              Create your Watchr AI account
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
