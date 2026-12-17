import { redirect } from "next/navigation";
import { connection } from "next/server";
import { headers } from "next/headers";
import { getAdminSession } from "@/lib/watchr/auth";
import { hasConnectedApp } from "@/lib/watchr/connection-state";
import { configuredProviders } from "@/lib/watchr/providers";
import type { ProviderId } from "@/lib/watchr/providers/types";
import { getWatchrService } from "@/lib/watchr/store";
import { DEMO_ORG_ID } from "@/lib/watchr/types";
import { OnboardingWizard } from "./onboarding-wizard";

export const instant = false;

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const session = await getAdminSession();
  if (!session) redirect("/login");
  if (!session.orgId) redirect("/signup");

  const service = getWatchrService(session.orgId);
  const state = await service.getState();
  if (state.mode === "memory" && session.orgId === DEMO_ORG_ID) redirect("/admin");
  if (hasConnectedApp(state)) {
    if (!session.onboardingCompleted) await service.updateOnboardingCompleted();
    redirect("/admin");
  }
  const params = await searchParams;
  const value = (key: string) => {
    const raw = params[key];
    return Array.isArray(raw) ? raw[0] : raw;
  };
  const providerRaw = value("provider");
  const resumeProvider = configuredProviders().includes(providerRaw as ProviderId)
    ? (providerRaw as ProviderId)
    : null;
  const resumeConnectorId = value("connector") ?? null;
  const initialError = value("error") ?? null;
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  const isLocalHost = Boolean(host && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host));
  const proto = headerStore.get("x-forwarded-proto") ?? (isLocalHost ? "http" : "https");
  const baseUrl = host
    ? `${proto}://${host}`
    : (process.env.NEXT_PUBLIC_APP_URL ?? "https://watchr-ai.vercel.app");
  return (
    <OnboardingWizard
      orgName={state.org.name}
      industry={state.org.industry}
      defaultMode={state.org.defaultMode}
      baseUrl={baseUrl}
      configuredProviders={configuredProviders()}
      resumeProvider={resumeProvider}
      resumeConnectorId={resumeConnectorId}
      initialError={initialError}
    />
  );
}
