import { createHash } from "node:crypto";
import type {
  ProviderAdapter,
  ProviderLogRow,
  ProviderProject,
  ProviderTokens,
} from "./types";

const AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const FIREBASE_API = "https://firebase.googleapis.com/v1beta1";
const LOGGING_API = "https://logging.googleapis.com/v2/entries:list";
const SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/firebase.readonly",
  "https://www.googleapis.com/auth/logging.read",
].join(" ");

interface GoogleTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface FirebaseProject {
  projectId: string;
  displayName?: string;
  projectNumber?: string;
  state?: string;
}

interface FirebaseProjectList {
  results?: FirebaseProject[];
  nextPageToken?: string;
}

interface LogEntry {
  insertId?: string;
  logName?: string;
  timestamp?: string;
  receiveTimestamp?: string;
  severity?: string;
  textPayload?: string;
  jsonPayload?: Record<string, unknown>;
  protoPayload?: Record<string, unknown>;
  resource?: { type?: string; labels?: Record<string, string> };
}

interface LogListResponse {
  entries?: LogEntry[];
  error?: { message?: string };
}

function credentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) throw new Error("Firebase (Google) OAuth is not configured.");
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
  const data = (await response.json()) as GoogleTokenResponse;
  if (!response.ok || !data.access_token) {
    throw new Error(
      data.error_description ?? data.error ?? "Google sign-in could not be completed.",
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
  const text = String(value ?? "").toUpperCase();
  if (["ERROR", "CRITICAL", "ALERT", "EMERGENCY"].includes(text)) return "high";
  if (text === "WARNING") return "medium";
  if (["DEFAULT", "DEBUG", "INFO", "NOTICE"].includes(text)) return "low";
  return undefined;
}

function entryMessage(entry: LogEntry): string {
  if (entry.textPayload) return entry.textPayload;
  if (entry.jsonPayload) return JSON.stringify(entry.jsonPayload);
  if (entry.protoPayload) return JSON.stringify(entry.protoPayload);
  return "";
}

export const firebaseProvider: ProviderAdapter = {
  id: "firebase",
  label: "Firebase",
  configured() {
    return Boolean(
      process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() &&
        process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim(),
    );
  },
  authorizeUrl({ state, codeChallenge, redirectUri }) {
    const { clientId } = credentials();
    const url = new URL(AUTHORIZE_URL);
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", SCOPES);
    url.searchParams.set("access_type", "offline");
    url.searchParams.set("prompt", "consent");
    url.searchParams.set("include_granted_scopes", "true");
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
        code_verifier: codeVerifier,
        redirect_uri: redirectUri,
      }),
    );
  },
  async refreshTokens(tokens) {
    if (!tokens.refreshToken) throw new Error("Google session expired. Sign in again.");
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
    let pageToken: string | undefined;
    for (let page = 0; page < 5; page += 1) {
      const url = new URL(`${FIREBASE_API}/projects`);
      url.searchParams.set("pageSize", "100");
      if (pageToken) url.searchParams.set("pageToken", pageToken);
      const response = await fetch(url, {
        headers: { accept: "application/json", authorization: `Bearer ${tokens.accessToken}` },
      });
      if (!response.ok) {
        throw new Error(
          response.status === 401 || response.status === 403
            ? "Firebase sign-in needs Firebase Read Only permission. Re-authorize and approve it."
            : "Could not read your Firebase projects.",
        );
      }
      const data = (await response.json()) as FirebaseProjectList;
      for (const project of data.results ?? []) {
        projects.push({
          id: project.projectId,
          name: project.displayName || project.projectId,
          detail: project.projectId,
        });
      }
      pageToken = data.nextPageToken;
      if (!pageToken) break;
    }
    return projects;
  },
  async fetchLogs(tokens, project, since, until) {
    const response = await fetch(LOGGING_API, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        authorization: `Bearer ${tokens.accessToken}`,
      },
      body: JSON.stringify({
        resourceNames: [`projects/${project.id}`],
        filter: `timestamp >= "${since.toISOString()}" AND timestamp <= "${until.toISOString()}"`,
        orderBy: "timestamp desc",
        pageSize: 100,
      }),
    });
    const data = (await response.json().catch(() => ({}))) as LogListResponse;
    if (!response.ok) {
      throw new Error(
        data.error?.message ??
          "Could not read Firebase Cloud Logging. Make sure Cloud Logging API is enabled for the project.",
      );
    }
    return (data.entries ?? [])
      .map((entry): ProviderLogRow | null => {
        const message = entryMessage(entry).trim();
        if (!message) return null;
        const occurredAt = new Date(
          entry.timestamp ?? entry.receiveTimestamp ?? until.toISOString(),
        );
        if (Number.isNaN(occurredAt.getTime())) return null;
        const externalId =
          entry.insertId ??
          createHash("sha1")
            .update(`${entry.logName ?? ""}|${message}|${occurredAt.toISOString()}`)
            .digest("hex");
        return {
          externalId,
          occurredAt: occurredAt.toISOString(),
          source: entry.logName?.split("/").pop() ?? "firebase_logs",
          message: message.slice(0, 4000),
          severity: severity(entry.severity),
          metadata: {
            provider: "firebase",
            logName: entry.logName ?? null,
            severity: entry.severity ?? null,
            resourceType: entry.resource?.type ?? null,
          },
        };
      })
      .filter((row): row is ProviderLogRow => Boolean(row));
  },
};
