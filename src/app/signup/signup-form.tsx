"use client";

import { useActionState } from "react";
import { ArrowRight } from "lucide-react";
import { signInWithGoogleAction } from "@/app/login/actions";
import { GoogleGlyph } from "@/components/google-glyph";
import { industryOptions, jobRoleOptions } from "@/lib/watchr/types";
import { signUpAction, type SignupState } from "./actions";

const initialState: SignupState = { error: "" };
const fieldClass =
  "h-11 w-full rounded-xl border border-white/10 bg-[#07100d] px-3.5 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-[#9ff06b]/60 focus:ring-2 focus:ring-[#9ff06b]/15";

export function SignupForm() {
  const [state, formAction, pending] = useActionState(signUpAction, initialState);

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
        or sign up with email
        <span className="h-px flex-1 bg-white/8" />
      </div>
      <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="fullName" className="text-xs font-medium text-white/65">
            Your name
          </label>
          <input id="fullName" name="fullName" required placeholder="Maya Okafor" className={fieldClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="companyName" className="text-xs font-medium text-white/65">
            Company name
          </label>
          <input id="companyName" name="companyName" required placeholder="Acme Shop" className={fieldClass} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="jobRole" className="text-xs font-medium text-white/65">
            Your role in the company
          </label>
          <input
            id="jobRole"
            name="jobRole"
            required
            list="job-role-options"
            placeholder="Search or choose a role"
            className={fieldClass}
          />
          <datalist id="job-role-options">
            {jobRoleOptions.map((role) => (
              <option key={role} value={role} />
            ))}
          </datalist>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="industry" className="text-xs font-medium text-white/65">
            Company industry / niche
          </label>
          <input
            id="industry"
            name="industry"
            required
            list="industry-options"
            placeholder="Search or choose an industry"
            className={fieldClass}
          />
          <datalist id="industry-options">
            {industryOptions.map((industry) => (
              <option key={industry} value={industry} />
            ))}
          </datalist>
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="email" className="text-xs font-medium text-white/65">
          Work email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@company.com"
          className={fieldClass}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className="text-xs font-medium text-white/65">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          placeholder="At least 8 characters"
          className={fieldClass}
        />
      </div>

      {state.error ? (
        <p role="alert" className="rounded-xl border border-red-400/25 bg-red-400/10 px-3.5 py-3 text-sm text-red-200">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="group inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#9ff06b] px-4 text-sm font-semibold text-[#07100d] transition hover:bg-[#b8ff88] disabled:opacity-60"
      >
        {pending ? "Creating your workspace…" : "Create account and company"}
        <ArrowRight className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </button>
      <p className="text-center text-[11px] leading-5 text-white/30">
        You can change these details later in Settings.
      </p>
      </form>
    </>
  );
}
