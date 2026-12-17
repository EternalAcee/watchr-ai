import { redirect } from "next/navigation";
import { connection } from "next/server";
import { headers } from "next/headers";
import { getAdminSession } from "@/lib/watchr/auth";
import { getWatchrService } from "@/lib/watchr/store";
import { DEMO_ORG_ID } from "@/lib/watchr/types";
import { OnboardingWizard } from "./onboarding-wizard";

export const instant = false;

export default async function OnboardingPage() {
  await connection();
  const session = await getAdminSession();
  if (!session) redirect("/login");
  if (!session.orgId) redirect("/signup");

  const service = getWatchrService(session.orgId);
  const state = await service.getState();
  if (state.mode === "memory" && session.orgId === DEMO_ORG_ID) redirect("/admin");
  if (state.events.length > 0) {
    if (!session.onboardingCompleted) await service.updateOnboardingCompleted();
    redirect("/admin");
  }
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  const proto = headerStore.get("x-forwarded-proto") ?? "https";
  const baseUrl = host
    ? `${proto}://${host}`
    : (process.env.NEXT_PUBLIC_APP_URL ?? "https://watchr-ai.vercel.app");
  return (
    <OnboardingWizard
      orgName={state.org.name}
      industry={state.org.industry}
      defaultMode={state.org.defaultMode}
      baseUrl={baseUrl}
    />
  );
}
