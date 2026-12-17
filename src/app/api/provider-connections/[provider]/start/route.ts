import { NextResponse, type NextRequest } from "next/server";
import { requireOrgSession } from "@/lib/watchr/auth";
import { createOAuthState, createPkcePair, oauthCookieNames, providerRedirectUri } from "@/lib/watchr/provider-oauth";
import { getProviderAdapter, isProviderId } from "@/lib/watchr/providers";
import { getWatchrService } from "@/lib/watchr/store";

function onboardingError(request: NextRequest, provider: string, message: string) {
  const url = new URL("/onboarding", request.url);
  url.searchParams.set("connect", "automatic");
  url.searchParams.set("provider", provider);
  url.searchParams.set("error", message);
  return NextResponse.redirect(url);
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  const { provider } = await context.params;
  if (!isProviderId(provider)) return onboardingError(request, provider, "Unknown provider.");
  try {
    const session = await requireOrgSession();
    const adapter = getProviderAdapter(provider);
    if (!adapter || !adapter.configured()) {
      return onboardingError(request, provider, `${provider} sign-in is not configured yet.`);
    }
    const connectorId = request.nextUrl.searchParams.get("connectorId");
    if (!connectorId) return onboardingError(request, provider, "Connector is missing.");
    const state = await getWatchrService(session.orgId).getState();
    if (!state.connectors.some((item) => item.id === connectorId)) {
      return onboardingError(request, provider, "Connector was not found.");
    }

    const oauthState = createOAuthState();
    const { verifier, challenge } = createPkcePair();
    const redirectUri = providerRedirectUri(request, provider);
    const authorizationUrl = adapter.authorizeUrl({
      state: oauthState,
      codeChallenge: challenge,
      redirectUri,
    });
    const response = NextResponse.redirect(authorizationUrl);
    const secure = process.env.NODE_ENV === "production";
    const options = { httpOnly: true, secure, sameSite: "lax" as const, maxAge: 600, path: "/" };
    response.cookies.set(oauthCookieNames.state, oauthState, options);
    response.cookies.set(oauthCookieNames.verifier, verifier, options);
    response.cookies.set(oauthCookieNames.provider, provider, options);
    response.cookies.set(oauthCookieNames.connector, connectorId, options);
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not start sign-in.";
    return onboardingError(request, provider, message);
  }
}
