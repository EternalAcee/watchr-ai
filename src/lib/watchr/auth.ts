import { getSupabaseServerClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/config";
import type { AccessLevel, ConnectorMode } from "./types";
import { DEMO_ORG_ID, DEMO_ORG_NAME } from "./types";

export interface AdminSession {
  id: string;
  email: string;
  displayName: string;
  orgId: string | null;
  orgName: string;
  industry: string;
  timezone: string;
  defaultMode: ConnectorMode;
  onboardingCompleted: boolean;
  accessLevel: AccessLevel;
  jobRole: string;
}

interface MembershipQueryRow {
  org_id: string;
  access_level: AccessLevel;
  job_role: string;
  display_name: string;
  organizations:
    | {
        id: string;
        name: string;
        industry: string;
        timezone: string;
        default_mode: ConnectorMode;
        onboarding_completed: boolean;
      }
    | null;
}

export async function getAdminSession(): Promise<AdminSession | null> {
  if (isDemoMode()) {
    return {
      id: "demo-admin",
      email: "demo-admin@watchr.local",
      displayName: "Maya",
      orgId: DEMO_ORG_ID,
      orgName: DEMO_ORG_NAME,
      industry: "E-commerce / Retail",
      timezone: "UTC",
      defaultMode: "monitor",
      onboardingCompleted: true,
      accessLevel: "owner",
      jobRole: "IT Administrator",
    };
  }

  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return null;

  const user = authData.user;
  const { data: membership } = await supabase
    .from("organization_members")
    .select(
      "org_id,access_level,job_role,display_name,organizations(id,name,industry,timezone,default_mode,onboarding_completed)",
    )
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle<MembershipQueryRow>();

  if (!membership?.organizations) {
    return {
      id: user.id,
      email: user.email ?? "admin",
      displayName:
        typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name
          : "New user",
      orgId: null,
      orgName: "New workspace",
      industry: "Other",
      timezone: "UTC",
      defaultMode: "monitor",
      onboardingCompleted: false,
      accessLevel: "owner",
      jobRole: "Other",
    };
  }

  return {
    id: user.id,
    email: user.email ?? "admin",
    displayName: membership.display_name || "Admin",
    orgId: membership.org_id,
    orgName: membership.organizations.name,
    industry: membership.organizations.industry,
    timezone: membership.organizations.timezone,
    defaultMode: membership.organizations.default_mode,
    onboardingCompleted: membership.organizations.onboarding_completed,
    accessLevel: membership.access_level,
    jobRole: membership.job_role,
  };
}

export async function requireAdminSession(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  return session;
}

export async function requireOrgSession(): Promise<AdminSession & { orgId: string }> {
  const session = await requireAdminSession();
  if (!session.orgId) throw new Error("Workspace not found");
  return { ...session, orgId: session.orgId };
}

export async function requireOrgManager(): Promise<AdminSession & { orgId: string }> {
  const session = await requireOrgSession();
  if (!["owner", "admin"].includes(session.accessLevel)) {
    throw new Error("Only owners and admins can do that");
  }
  return session;
}
