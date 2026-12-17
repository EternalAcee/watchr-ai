import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getAdminSession, type AdminSession } from "./auth";
import { getWatchrService } from "./store";
import { DEMO_ORG_ID, type WatchrState } from "./types";

export interface AdminPageData {
  session: AdminSession;
  state: WatchrState;
}

export async function loadAdminPageData(): Promise<AdminPageData> {
  await connection();
  const session = await getAdminSession();
  if (!session) redirect("/login");
  if (!session.orgId) redirect("/signup");
  if (!session.onboardingCompleted) redirect("/onboarding");
  const state = await getWatchrService(session.orgId).getState();
  const isDemoSandbox = state.mode === "memory" || state.org.id === DEMO_ORG_ID;
  if (!isDemoSandbox && state.events.length === 0) redirect("/onboarding");
  return { session, state };
}

export function clientSession(session: AdminSession) {
  return {
    email: session.email,
    displayName: session.displayName,
    accessLevel: session.accessLevel,
    jobRole: session.jobRole,
    orgName: session.orgName,
    industry: session.industry,
  };
}
