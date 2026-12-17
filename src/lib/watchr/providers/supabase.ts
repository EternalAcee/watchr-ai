import type {
  ProviderAdapter,
  ProviderLogRow,
  ProviderTokens,
} from "./types";

const AUTHORIZE_URL = "https://api.supabase.com/v1/oauth/authorize";
const TOKEN_URL = "https://api.supabase.com/v1/oauth/token";
const API_BASE = "https://api.supabase.com/v1";

interface SupabaseTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  project_refs?: string[] | null;
  error?: string;
  error_description?: string;
}

interface SupabaseProject {
  id: string;
  name: string;
  region?: string;
  status?: string;
  organization_id?: string;
}

interface SupabaseLogResponse {
  result?: Array<Record<string, unknown>>;
  error?: string | { message?: string };
}

function credentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.SUPABASE_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.SUPABASE_OAUTH_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error("Supabase OAuth is not configured.");
  }
  return { clientId, clientSecret };
}

function basicAuth(clientId: string, clientSecret: string): string {
  return `Basic ${Buffer.from(`${clientId}:${clientSecret}`, "utf8").toString("base64")}`;
}

async function tokenRequest(params: URLSearchParams): Promise<ProviderTokens> {
  const { clientId, clientSecret } = credentials();
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/x-www-form-urlencoded",
      authorization: basicAuth(clientId, clientSecret),
    },
    body: params,
  });
  const data = (await response.json()) as SupabaseTokenResponse;
  if (!response.ok || !data.access_token) {
    throw new Error(
      data.error_description ?? data.error ?? "Supabase sign-in could not be completed.",
    );
  }
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: data.expires_in
      ? new Date(Date.now() + data.expires_in * 1000).toISOString()
      : undefined,
    scopes: data.scope ? data.scope.split(/\s+/).filter(Boolean) : undefined,
  };
}

function severity(value: unknown): ProviderLogRow["severity"] {
  const text = String(value ?? "").toLowerCase();
  if (text.includes("error") || text.includes("fatal") || text.includes("crit")) {
    return "high";
  }
  if (text.includes("warn")) return "medium";
  if (text.includes("info") || text.includes("debug")) return "low";
  return undefined;
}

export const supabaseProvider: ProviderAdapter = {
  id: "supabase",
  label: "Supabase",
  configured() {
    return Boolean(
      process.env.SUPABASE_OAUTH_CLIENT_ID?.trim() &&
        process.env.SUPABASE_OAUTH_CLIENT_SECRET?.trim(),
    );
  },
  authorizeUrl({ state, codeChallenge, redirectUri }) {
    const { clientId } = credentials();
    const url = new URL(AUTHORIZE_URL);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("state", state);
    url.searchParams.set("code_challenge", codeChallenge);
    url.searchParams.set("code_challenge_method", "S256");
    return url.toString();
  },
  async exchangeCode({ code, codeVerifier, redirectUri }) {
    return tokenRequest(
      new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        code_verifier: codeVerifier,
      }),
    );
  },
  async refreshTokens(tokens) {
    if (!tokens.refreshToken) throw new Error("Supabase session expired. Sign in again.");
    const refreshed = await tokenRequest(
      new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: tokens.refreshToken,
      }),
    );
    return {
      ...refreshed,
      refreshToken: refreshed.refreshToken ?? tokens.refreshToken,
    };
  },
  async listProjects(tokens) {
    const response = await fetch(`${API_BASE}/projects`, {
      headers: {
        accept: "application/json",
        authorization: `Bearer ${tokens.accessToken}`,
      },
    });
    if (!response.ok) {
      throw new Error(
        response.status === 401
          ? "Supabase sign-in expired. Try connecting again."
          : "Could not read your Supabase projects.",
      );
    }
    const data = (await response.json()) as SupabaseProject[];
    return data.map((project) => ({
      id: project.id,
      name: project.name,
      detail: [project.region, project.status].filter(Boolean).join(" · "),
    }));
  },
  async fetchLogs(tokens, project, since, until) {
    const response = await fetch(
      `${API_BASE}/projects/${encodeURIComponent(project.id)}/analytics/endpoints/logs`,
      {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          authorization: `Bearer ${tokens.accessToken}`,
        },
        body: JSON.stringify({
          sql: "select id, timestamp, source, event_message, severity_text from logs where source in ('auth_logs','auth_audit_logs','edge_logs','postgres_logs','function_logs','postgrest_logs') order by timestamp desc limit 100",
          iso_timestamp_start: since.toISOString(),
          iso_timestamp_end: until.toISOString(),
        }),
      },
    );
    const data = (await response.json().catch(() => ({}))) as SupabaseLogResponse;
    if (!response.ok) {
      const message =
        typeof data.error === "string"
          ? data.error
          : data.error?.message ?? "Could not read Supabase logs.";
      throw new Error(message);
    }
    return (data.result ?? [])
      .map((row, index): ProviderLogRow | null => {
        const message = String(row.event_message ?? row.message ?? "").trim();
        if (!message) return null;
        const occurredAtRaw = row.timestamp ?? row.time;
        const occurredAt = occurredAtRaw ? new Date(String(occurredAtRaw)) : new Date();
        if (Number.isNaN(occurredAt.getTime())) return null;
        return {
          externalId: String(row.id ?? `supabase:${occurredAt.toISOString()}:${index}`),
          occurredAt: occurredAt.toISOString(),
          source: String(row.source ?? "supabase_logs"),
          message: message.slice(0, 4000),
          severity: severity(row.severity_text),
          metadata: {
            provider: "supabase",
            logSource: row.source ?? null,
            severityText: row.severity_text ?? null,
          },
        };
      })
      .filter((row): row is ProviderLogRow => Boolean(row));
  },
};
