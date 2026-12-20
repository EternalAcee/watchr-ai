"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getAppOrigin } from "@/lib/watchr/app-url";
import { ensureUserWorkspace } from "@/lib/watchr/workspace";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export interface LoginState {
  error: string;
}

export async function signInAction(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: "Enter a valid email address and password." };
  }

  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    return {
      error:
        "Supabase is not configured yet. Use the local demo dashboard or add the Supabase environment variables.",
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    return { error: error?.message ?? "Could not sign in." };
  }

  const admin = createSupabaseAdminClient();
  const { data: membership } = await admin
    .from("organization_members")
    .select("org_id")
    .eq("user_id", data.user.id)
    .limit(1)
    .maybeSingle<{ org_id: string }>();

  if (!membership) {
    const meta = data.user.user_metadata ?? {};
    await ensureUserWorkspace({
      userId: data.user.id,
      email: data.user.email ?? parsed.data.email,
      fullName: typeof meta.full_name === "string" ? meta.full_name : "Owner",
      companyName:
        typeof meta.company_name === "string" ? meta.company_name : "My Company",
      jobRole: typeof meta.job_role === "string" ? meta.job_role : "Other",
      industry: typeof meta.industry === "string" ? meta.industry : "Other",
    });
  }

  redirect("/admin");
}

export async function signOutAction(): Promise<void> {
  const supabase = await getSupabaseServerClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/login");
}

export async function signInWithGoogleAction(): Promise<void> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    redirect(`/login?error=${encodeURIComponent("Google sign-in needs Supabase configuration.")}`);
  }
  const origin = await getAppOrigin();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback`,
      queryParams: { access_type: "offline", prompt: "select_account" },
    },
  });
  if (error || !data.url) {
    redirect(
      `/login?error=${encodeURIComponent(error?.message ?? "Could not start Google sign-in.")}`,
    );
  }
  redirect(data.url);
}

export async function switchAccountAction(): Promise<void> {
  const supabase = await getSupabaseServerClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/signup");
}
