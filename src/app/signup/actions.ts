"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isDemoMode } from "@/lib/supabase/config";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { createUserWorkspace } from "@/lib/watchr/workspace";
import { industryOptions, jobRoleOptions } from "@/lib/watchr/types";

const signupSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  companyName: z.string().trim().min(2).max(100),
  jobRole: z.enum(jobRoleOptions),
  industry: z.enum(industryOptions),
});

export interface SignupState {
  error: string;
}

export async function signUpAction(
  _previous: SignupState,
  formData: FormData,
): Promise<SignupState> {
  if (isDemoMode()) {
    return { error: "Public sign-up needs Supabase. Use the hosted app to create a workspace." };
  }
  const parsed = signupSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
    companyName: formData.get("companyName"),
    jobRole: formData.get("jobRole"),
    industry: formData.get("industry"),
  });
  if (!parsed.success) {
    return {
      error:
        "Fill in every field. Use a real email and a password of at least 8 characters.",
    };
  }

  try {
    await createUserWorkspace(parsed.data);
    const supabase = await getSupabaseServerClient();
    if (!supabase) return { error: "Supabase is not configured." };
    const { error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    if (error) return { error: error.message };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create account";
    if (message.toLowerCase().includes("already")) {
      return { error: "An account with that email already exists. Sign in instead." };
    }
    return { error: message };
  }

  redirect("/onboarding");
}
