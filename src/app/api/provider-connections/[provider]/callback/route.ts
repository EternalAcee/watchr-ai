import { NextResponse, type NextRequest } from "next/server";
import { requireOrgSession } from "@/lib/watchr/auth";
import { oauthCookieNames, providerRedirectUri } from "@/lib/watchr/provider-oauth";
import { saveOAuthConnection } from "@/lib/watchr/provider-connections";
import { getProviderAdapter, isProviderId } from "@/lib/watchr/providers";

function redirectToOnboarding(
  request: NextRequest,
  provider: string,
  connectorId: string | null,
  step: "projects" | "error",
  message?: string,
) {
  const url = new URL("/onboarding", request.url);
  url.searchParams.set("connect", "automatic");
  url.searchParams.set("provider", provider);
  if (connectorId) url.searchParams.set("connector", connectorId);
  if (step === "projects") {
    url.searchParams.set("step", "projects");
  } else {
    url.searchParams.set("error", message ?? "Sign-in was not completed.");
  }
  const response = NextResponse.redirect(url);
  for (const name of Object.values(oauthCookieNames)) {
    response.cookies.set(name, "", { maxAge: 0, path: "/" });
  }
  return response;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  const { provider } = await context.params;
  const connectorCookie = request.cookies.get(oauthCookieNames.connector)?.value ?? null;
  if (!isProviderId(provider)) return redirectToOnboarding(request, provider, connectorCookie, "error", "Unknown provider.");
  try {
    await requireOrgSession();
    const adapter = getProviderAdapter(provider);
    if (!adapter || !adapter.configured()) {
      return redirectToOnboarding(request, provider, connectorCookie, "error", "Provider sign-in is not configured.");
    }
    if (request.nextUrl.searchParams.get("error")) {
      return redirectToOnboarding(
        request,
        provider,
        connectorCookie,
        "error",
        request.nextUrl.searchParams.get("error_description") || "Sign-in was cancelled.",
      );
    }
    const code = request.nextUrl.searchParams.get("code");
    const state = request.nextUrl.searchParams.get("state");
    const storedState = request.cookies.get(oauthCookieNames.state)?.value;
    const storedVerifier = request.cookies.get(oauthCookieNames.verifier)?.value;
    const storedProvider = request.cookies.get(oauthCookieNames.provider)?.value;
    if (
      !code ||
      !state ||
      !storedState ||
      !storedVerifier ||
      storedProvider !== provider ||
      state !== storedState ||
      !connectorCookie
    ) {
      return redirectToOnboarding(
        request,
        provider,
        connectorCookie,
        "error",
        "Sign-in could not be verified. Try again.",
      );
    }
    const session = await requireOrgSession();
    const tokens = await adapter.exchangeCode({
      code,
      codeVerifier: storedVerifier,
      redirectUri: providerRedirectUri(request, provider),
    });
    await saveOAuthConnection({
      orgId: session.orgId,
      connectorId: connectorCookie,
      provider,
      tokens,
    });
    return redirectToOnboarding(request, provider, connectorCookie, "projects");
  } catch (error) {
    return redirectToOnboarding(
      request,
      provider,
      connectorCookie,
      "error",
      error instanceof Error ? error.message : "Sign-in could not be completed.",
    );
  }
}
