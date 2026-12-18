import { createHash } from "node:crypto";
import type {
  ProviderAdapter,
  ProviderLogRow,
  ProviderProject,
  ProviderTokens,
} from "./types";

const AUTHORIZE_URL = "https://vercel.com/oauth/authorize";
const TOKEN_URL = "https://api.vercel.com/login/oauth/token";
const API_BASE = "https://api.vercel.com";

interface VercelTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface VercelProject {
  id: string;
  name: string;
  accountId?: string;
  framework?: string | null;
  alias?: Array<{ domain?: string }>;
}

interface VercelProjectList {
  projects?: VercelProject[];
  pagination?: { next?: string | null };
}

interface VercelLogEvent {
  level?: string;
  message?: string;
  requestPath?: string;
  requestMethod?: string;
  source?: string;
  domain?: string;
  requestId?: string;
  deploymentId?: string;
  projectId?: string;
  environment?: string;
  runtime?: string;
  stream?: string;
  traceId?: string;
  spanId?: string;
  timestamp?: string | number;
  timestampInMs?: number;
  rowId?: string;
}

interface VercelEventsResponse {
  events?: VercelLogEvent[];
  error?: { message?: string } | string;
}

function credentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.VERCEL_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.VERCEL_OAUTH_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) throw new Error("Vercel OAuth is not configured.");
  return { clientId, clientSecret };
}

async function tokenRequest(params: URLSearchParams): Promise<ProviderTokens> {
  const { clientId, clientSecret } = credentials();
  params.set("client_id", clientId);
  params.set("client_secret", clientSecret);
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" },
    body: params,
  });
  const data = (await response.json()) as VercelTokenResponse;
  if (!response.ok || !data.access_token) {
    throw new Error(
      data.error_description ?? data.error ?? "Vercel sign-in could not be completed.",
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

function severity(level: unknown): ProviderLogRow["severity"] {
  const text = String(level ?? "").toLowerCase();
  if (text === "error" || text === "fatal") return "high";
  if (text === "warning") return "medium";
  if (text === "info" || text === "debug" || text === "trace") return "low";
  return undefined;
}

function projectParts(project: ProviderProject): { teamId: string; projectId: string } {
  const index = project.id.indexOf("|");
  if (index === -1) return { teamId: "", projectId: project.id };
  return { teamId: project.id.slice(0, index), projectId: project.id.slice(index + 1) };
}

export const vercelProvider: ProviderAdapter = {
  id: "vercel",
  label: "Vercel",
  configured() {
    return Boolean(
      process.env.VERCEL_OAUTH_CLIENT_ID?.trim() &&
        process.env.VERCEL_OAUTH_CLIENT_SECRET?.trim(),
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
    url.searchParams.set("scope", "openid email profile offline_access");
    return url.toString();
  },
  async exchangeCode({ code, codeVerifier, redirectUri }) {
    return tokenRequest(
      new URLSearchParams({
        grant_type: "authorization_code",
        code,
        code_verifier: codeVerifier,
        redirect_uri: redirectUri,
      }),
    );
  },
  async refreshTokens(tokens) {
    if (!tokens.refreshToken) throw new Error("Vercel session expired. Sign in again.");
    const refreshed = await tokenRequest(
      new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: tokens.refreshToken,
      }),
    );
    return { ...refreshed, refreshToken: refreshed.refreshToken ?? tokens.refreshToken };
  },
  async listProjects(tokens) {
    const projects: ProviderProject[] = [];
    let next: string | null | undefined;
    for (let page = 0; page < 5; page += 1) {
      const url = new URL(`${API_BASE}/v10/projects`);
      url.searchParams.set("limit", "100");
      if (next) url.searchParams.set("next", next);
      const response = await fetch(url, {
        headers: { accept: "application/json", authorization: `Bearer ${tokens.accessToken}` },
      });
      if (!response.ok) {
        throw new Error(
          response.status === 401 || response.status === 403
            ? "Vercel sign-in needs Projects Read Only permission. Re-authorize after enabling it."
            : "Could not read your Vercel projects.",
        );
      }
      const data = (await response.json()) as VercelProjectList;
      for (const project of data.projects ?? []) {
        const teamId = project.accountId ?? "";
        projects.push({
          id: teamId ? `${teamId}|${project.id}` : project.id,
          name: project.name,
          detail: [project.framework, "Vercel"].filter(Boolean).join(" · "),
          url: project.alias?.[0]?.domain,
        });
      }
      next = data.pagination?.next;
      if (!next) break;
    }
    return projects;
  },
  async fetchLogs(tokens, project, since, until) {
    const { teamId, projectId } = projectParts(project);
    const ownerId = teamId || tokens.accountId || "";
    if (!ownerId) throw new Error("Vercel project owner is missing.");
    const start = new Date(
      Math.max(since.getTime(), until.getTime() - 45 * 60 * 1000),
    ).toISOString();
    const url = new URL(`${API_BASE}/v1/observability/events`);
    if (teamId) url.searchParams.set("teamId", teamId);
    const response = await fetch(url, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        authorization: `Bearer ${tokens.accessToken}`,
      },
      body: JSON.stringify({
        event: "vercel.log",
        scope: { ownerId, projectIds: [projectId] },
        timeRange: { start, end: until.toISOString() },
        select: [
          "level",
          "message",
          "requestPath",
          "requestMethod",
          "source",
          "domain",
          "requestId",
          "deploymentId",
          "projectId",
          "environment",
          "runtime",
          "stream",
          "traceId",
          "spanId",
        ],
      }),
    });
    const data = (await response.json().catch(() => ({}))) as VercelEventsResponse;
    if (!response.ok) {
      const message =
        typeof data.error === "string"
          ? data.error
          : data.error?.message ?? "Could not read Vercel runtime logs.";
      throw new Error(message);
    }
    return (data.events ?? [])
      .map((event): ProviderLogRow | null => {
        const message = [
          event.requestMethod,
          event.requestPath,
          event.level,
          event.message,
        ]
          .filter(Boolean)
          .join(" ")
          .trim();
        if (!message) return null;
        const rawTime = event.timestamp ?? event.timestampInMs;
        const occurredAt = rawTime ? new Date(rawTime) : until;
        if (Number.isNaN(occurredAt.getTime())) return null;
        const externalId =
          event.rowId ??
          event.requestId ??
          createHash("sha1")
            .update(
              `${event.deploymentId ?? ""}|${event.message ?? ""}|${occurredAt.toISOString()}`,
            )
            .digest("hex");
        return {
          externalId,
          occurredAt: occurredAt.toISOString(),
          source: `vercel:${event.source ?? "runtime"}`,
          message: message.slice(0, 4000),
          severity: severity(event.level),
          metadata: {
            provider: "vercel",
            level: event.level ?? null,
            requestPath: event.requestPath ?? null,
            requestMethod: event.requestMethod ?? null,
            requestId: event.requestId ?? null,
            deploymentId: event.deploymentId ?? null,
            domain: event.domain ?? null,
            source: event.source ?? null,
          },
        };
      })
      .filter((row): row is ProviderLogRow => Boolean(row));
  },
};
