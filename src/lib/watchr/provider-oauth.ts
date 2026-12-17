import { createHash, randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import type { ProviderId } from "./providers/types";

export const oauthCookieNames = {
  state: "watchr_oauth_state",
  verifier: "watchr_oauth_verifier",
  provider: "watchr_oauth_provider",
  connector: "watchr_oauth_connector",
} as const;

export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function createOAuthState(): string {
  return randomBytes(24).toString("base64url");
}

export function appBaseUrl(request: NextRequest): string {
  return (process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin).replace(/\/+$/, "");
}

export function providerRedirectUri(request: NextRequest, provider: ProviderId): string {
  return `${appBaseUrl(request)}/api/provider-connections/${provider}/callback`;
}
