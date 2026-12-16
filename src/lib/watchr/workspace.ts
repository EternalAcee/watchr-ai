import { randomBytes } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface SignupInput {
  fullName: string;
  email: string;
  password: string;
  jobRole: string;
  industry: string;
  companyName: string;
}

function temporaryPassword(): string {
  return `Wtchr!${randomBytes(9).toString("base64url")}9`;
}

export async function createUserWorkspace(
  input: SignupInput,
): Promise<{ userId: string; orgId: string }> {
  const admin = createSupabaseAdminClient();
  const { data: created, error: userError } = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: {
      full_name: input.fullName,
      job_role: input.jobRole,
      industry: input.industry,
      company_name: input.companyName,
    },
  });
  if (userError || !created.user) {
    throw new Error(userError?.message ?? "Could not create account");
  }

  const { data: org, error: orgError } = await admin
    .from("organizations")
    .insert({
      name: input.companyName,
      industry: input.industry,
      timezone: "UTC",
      default_mode: "monitor",
      onboarding_completed: false,
    })
    .select("id")
    .single<{ id: string }>();
  if (orgError || !org) {
    await admin.auth.admin.deleteUser(created.user.id);
    throw new Error(orgError?.message ?? "Could not create company workspace");
  }

  const { error: memberError } = await admin.from("organization_members").insert({
    org_id: org.id,
    user_id: created.user.id,
    role: "admin",
    email: input.email,
    display_name: input.fullName,
    job_role: input.jobRole,
    access_level: "owner",
  });
  if (memberError) {
    await admin.from("organizations").delete().eq("id", org.id);
    await admin.auth.admin.deleteUser(created.user.id);
    throw new Error(memberError.message);
  }

  return { userId: created.user.id, orgId: org.id };
}

export async function ensureUserWorkspace(input: {
  userId: string;
  email: string;
  fullName: string;
  companyName: string;
  jobRole: string;
  industry: string;
}): Promise<{ orgId: string }> {
  const admin = createSupabaseAdminClient();
  const { data: existing } = await admin
    .from("organization_members")
    .select("org_id")
    .eq("user_id", input.userId)
    .limit(1)
    .maybeSingle<{ org_id: string }>();
  if (existing?.org_id) return { orgId: existing.org_id };

  const { data: org, error: orgError } = await admin
    .from("organizations")
    .insert({
      name: input.companyName || "My Company",
      industry: input.industry || "Other",
      onboarding_completed: false,
    })
    .select("id")
    .single<{ id: string }>();
  if (orgError || !org) throw new Error(orgError?.message ?? "Could not create workspace");

  const { error: memberError } = await admin.from("organization_members").insert({
    org_id: org.id,
    user_id: input.userId,
    role: "admin",
    email: input.email,
    display_name: input.fullName || "Owner",
    job_role: input.jobRole || "Other",
    access_level: "owner",
  });
  if (memberError) throw new Error(memberError.message);
  return { orgId: org.id };
}

export async function addTeammate(input: {
  orgId: string;
  email: string;
  displayName: string;
  jobRole: string;
  accessLevel: "admin" | "member";
}): Promise<{ temporaryPassword: string; userId: string }> {
  const admin = createSupabaseAdminClient();
  const password = temporaryPassword();
  const { data: created, error } = await admin.auth.admin.createUser({
    email: input.email,
    password,
    email_confirm: true,
    user_metadata: { full_name: input.displayName, job_role: input.jobRole },
  });
  if (error || !created.user) throw new Error(error?.message ?? "Could not add teammate");

  const { error: memberError } = await admin.from("organization_members").insert({
    org_id: input.orgId,
    user_id: created.user.id,
    role: input.accessLevel === "member" ? "viewer" : "admin",
    email: input.email,
    display_name: input.displayName,
    job_role: input.jobRole,
    access_level: input.accessLevel,
  });
  if (memberError) {
    await admin.auth.admin.deleteUser(created.user.id);
    throw new Error(memberError.message);
  }
  return { temporaryPassword: password, userId: created.user.id };
}
