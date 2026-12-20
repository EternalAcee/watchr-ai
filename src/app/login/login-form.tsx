"use client";

import { useActionState } from "react";
import { ArrowRight, LockKeyhole, Mail } from "lucide-react";
import { GoogleGlyph } from "@/components/google-glyph";
import { signInAction, signInWithGoogleAction, type LoginState } from "./actions";

const initialState: LoginState = { error: "" };

export function LoginForm({ initialError = "" }: { initialError?: string }) {
  const [state, formAction, pending] = useActionState(signInAction, {
    ...initialState,
    error: initialError,
  });

  return (
    <>
      <form action={signInWithGoogleAction}>
        <button
          type="submit"
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-4 text-sm font-semibold text-white/80 transition hover:bg-white/[0.08] hover:text-white"
        >
          <GoogleGlyph />
          Continue with Google
        </button>
      </form>
      <div className="my-5 flex items-center gap-3 text-[10px] uppercase tracking-[0.18em] text-white/25">
        <span className="h-px flex-1 bg-white/8" />
        or use email
        <span className="h-px flex-1 bg-white/8" />
      </div>
      <form action={formAction} className="space-y-5">
      <div className="space-y-2">
        <label
          htmlFor="email"
          className="flex items-center gap-2 text-sm font-medium text-[#dfeae4]"
        >
          <Mail className="size-4 text-[#9ff06b]" aria-hidden />
          Admin email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="maya@acme-demo.test"
          className="h-11 w-full rounded-xl border border-white/10 bg-[#07100d] px-3.5 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-[#9ff06b]/60 focus:ring-2 focus:ring-[#9ff06b]/15"
        />
      </div>

      <div className="space-y-2">
        <label
          htmlFor="password"
          className="flex items-center gap-2 text-sm font-medium text-[#dfeae4]"
        >
          <LockKeyhole className="size-4 text-[#9ff06b]" aria-hidden />
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="Your password"
          className="h-11 w-full rounded-xl border border-white/10 bg-[#07100d] px-3.5 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-[#9ff06b]/60 focus:ring-2 focus:ring-[#9ff06b]/15"
        />
      </div>

      {state.error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-400/25 bg-red-400/10 px-3.5 py-3 text-sm leading-6 text-red-200"
        >
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="group inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#9ff06b] px-4 text-sm font-semibold text-[#07100d] transition hover:bg-[#b8ff88] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Checking credentials…" : "Enter control room"}
        <ArrowRight className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </button>
      </form>
    </>
  );
}
