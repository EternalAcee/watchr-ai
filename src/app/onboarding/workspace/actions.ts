"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { industryOptions, jobRoleOptions } from "@/lib/watchr/types";
import { ensureUserWorkspace } from "@/lib/watchr/workspace";

const schema = z.object({
  companyName: z.string().trim().min(2).max(100),
  jobRole: z.enum(jobRoleOptions),
  industry: z.enum(industryOptions),
});

export interface WorkspaceState {
  error: string;
}

export async function completeWorkspaceAction(
  _previous: WorkspaceState,
  formData: FormData,
): Promise<WorkspaceState> {
  const parsed = schema.safeParse({
    companyName: formData.get("companyName"),
    jobRole: formData.get("jobRole"),
    industry: formData.get("industry"),
  });
  if (!parsed.success) {
    return { error: "Fill in your company name, role, and industry." };
  }
  const supabase = await getSupabaseServerClient();
  if (!supabase) return { error: "Supabase is not configured." };
  const { data: authData, error } = await supabase.auth.getUser();
  if (error || !authData.user) redirect("/login");
  const meta = authData.user.user_metadata ?? {};
  try {
    await ensureUserWorkspace({
      userId: authData.user.id,
      email: authData.user.email ?? "",
      fullName: typeof meta.full_name === "string" ? meta.full_name : "Owner",
      companyName: parsed.data.companyName,
      jobRole: parsed.data.jobRole,
      industry: parsed.data.industry,
    });
  } catch (caught) {
    return {
      error: caught instanceof Error ? caught.message : "Could not create your workspace.",
    };
  }
  redirect("/onboarding");
}
