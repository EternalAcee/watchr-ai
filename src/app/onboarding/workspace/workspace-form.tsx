"use client";

import { useActionState } from "react";
import { ArrowRight } from "lucide-react";
import { industryOptions, jobRoleOptions } from "@/lib/watchr/types";
import { completeWorkspaceAction, type WorkspaceState } from "./actions";

const initialState: WorkspaceState = { error: "" };
const fieldClass =
  "h-11 w-full rounded-xl border border-white/10 bg-[#07100d] px-3.5 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-[#9ff06b]/60 focus:ring-2 focus:ring-[#9ff06b]/15";

export function WorkspaceForm() {
  const [state, formAction, pending] = useActionState(completeWorkspaceAction, initialState);
  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="companyName" className="text-xs font-medium text-white/65">
          Company name
        </label>
        <input id="companyName" name="companyName" required placeholder="Acme Shop" className={fieldClass} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="jobRole" className="text-xs font-medium text-white/65">
            Your role
          </label>
          <input id="jobRole" name="jobRole" required list="workspace-role-options" placeholder="Search or choose a role" className={fieldClass} />
          <datalist id="workspace-role-options">
            {jobRoleOptions.map((role) => <option key={role} value={role} />)}
          </datalist>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="industry" className="text-xs font-medium text-white/65">
            Industry / niche
          </label>
          <input id="industry" name="industry" required list="workspace-industry-options" placeholder="Search or choose an industry" className={fieldClass} />
          <datalist id="workspace-industry-options">
            {industryOptions.map((industry) => <option key={industry} value={industry} />)}
          </datalist>
        </div>
      </div>
      {state.error ? (
        <p role="alert" className="rounded-xl border border-red-400/25 bg-red-400/10 px-3.5 py-3 text-sm text-red-200">
          {state.error}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="group inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#9ff06b] px-4 text-sm font-semibold text-[#07100d] transition hover:bg-[#b8ff88] disabled:opacity-60">
        {pending ? "Creating workspace…" : "Create my workspace"}
        <ArrowRight className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </button>
    </form>
  );
}
