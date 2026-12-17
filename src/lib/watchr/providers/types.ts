import type { EventSeverity } from "../types";

export const providerIds = [
  "supabase",
  "firebase",
  "vercel",
  "cloudflare",
  "netlify",
] as const;

export type ProviderId = (typeof providerIds)[number];

export const providerLabels: Record<ProviderId, string> = {
  supabase: "Supabase",
  firebase: "Firebase",
  vercel: "Vercel",
  cloudflare: "Cloudflare",
  netlify: "Netlify",
};

export interface ProviderTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  scopes?: string[];
  accountId?: string;
  accountName?: string;
}

export interface ProviderProject {
  id: string;
  name: string;
  detail?: string;
  url?: string;
}

export interface ProviderLogRow {
  externalId: string;
  occurredAt: string;
  source: string;
  message: string;
  severity?: EventSeverity;
  metadata?: Record<string, unknown>;
}

export interface ProviderAdapter {
  id: ProviderId;
  label: string;
  configured(): boolean;
  authorizeUrl(input: {
    state: string;
    codeChallenge: string;
    redirectUri: string;
  }): string;
  exchangeCode(input: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }): Promise<ProviderTokens>;
  refreshTokens(tokens: ProviderTokens): Promise<ProviderTokens>;
  listProjects(tokens: ProviderTokens): Promise<ProviderProject[]>;
  fetchLogs?(
    tokens: ProviderTokens,
    project: ProviderProject,
    since: Date,
    until: Date,
  ): Promise<ProviderLogRow[]>;
}

export function isProviderId(value: string): value is ProviderId {
  return (providerIds as readonly string[]).includes(value);
}
