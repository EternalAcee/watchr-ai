import { randomBytes } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hasConnectedApp } from "../connection-state";
import { duplicateProjectMessage } from "../provider-connections";
import { providerLogToEvent } from "../provider-events";
import { supabaseProvider } from "../providers/supabase";
import { decryptToken, encryptToken } from "../token-crypto";
import type { Connector } from "../types";

function connector(overrides: Partial<Connector> = {}): Connector {
  return {
    id: "connector-1",
    orgId: "org-1",
    name: "My app",
    sourceType: "app-server",
    status: "waiting",
    mode: "monitor",
    watchPreferences: {
      login_failed: true,
      login_succeeded: true,
      file_download: true,
      firewall_event: true,
      link_clicked: true,
      log_note: true,
    },
    lastSeenAt: null,
    pairedAt: null,
    pairingExpiresAt: null,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("connected-app gate", () => {
  it("keeps the dashboard closed until a connector is connected", () => {
    expect(hasConnectedApp({ connectors: [] })).toBe(false);
    expect(hasConnectedApp({ connectors: [connector()] })).toBe(false);
    expect(hasConnectedApp({ connectors: [connector({ pairedAt: new Date().toISOString() })] })).toBe(true);
    expect(hasConnectedApp({ connectors: [connector({ status: "connected" })] })).toBe(true);
  });
});

describe("provider project ownership", () => {
  it("blocks a second workspace and points it to an admin invite", () => {
    expect(duplicateProjectMessage("org-a", "org-b")).toContain("invite you as an admin");
    expect(duplicateProjectMessage("org-a", "org-a")).toContain("already connected in your workspace");
  });
});

describe("provider token encryption", () => {
  afterEach(() => {
    delete process.env.WATCHR_TOKEN_ENCRYPTION_KEY;
  });

  it("encrypts tokens at rest and rejects tampering", () => {
    process.env.WATCHR_TOKEN_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    const encrypted = encryptToken("super-secret-refresh-token");
    expect(encrypted).not.toContain("super-secret");
    expect(decryptToken(encrypted)).toBe("super-secret-refresh-token");
    const parts = encrypted.split(".");
    parts[1] = `${parts[1][0] === "A" ? "B" : "A"}${parts[1].slice(1)}`;
    expect(() => decryptToken(parts.join("."))).toThrow();
  });
});

describe("provider log to Watchr event mapping", () => {
  it("turns real auth and download logs into Watchr events", () => {
    expect(
      providerLogToEvent("supabase", {
        externalId: "log-1",
        occurredAt: "2026-12-17T12:00:00.000Z",
        source: "auth_logs",
        message: JSON.stringify({
          msg: "failed login: invalid credentials",
          email: "alice@example.com",
          status: 401,
          ip: "198.51.100.20",
        }),
      }),
    ).toMatchObject({
      eventType: "login_failed",
      actor: "alice@example.com",
      ip: "198.51.100.20",
      externalId: "log-1",
    });
    expect(
      providerLogToEvent("supabase", {
        externalId: "log-2",
        occurredAt: "2026-12-17T12:00:01.000Z",
        source: "edge_logs",
        message: "GET /download/report.csv 200",
      }),
    ).toMatchObject({ eventType: "file_download", target: "report.csv" });
    expect(
      providerLogToEvent("supabase", {
        externalId: "log-3",
        occurredAt: "2026-12-17T12:00:02.000Z",
        source: "edge_logs",
        message: "rate limit exceeded 429",
      }),
    ).toMatchObject({ eventType: "firewall_event" });
    expect(
      providerLogToEvent("supabase", {
        externalId: "log-4",
        occurredAt: "2026-12-17T12:00:03.000Z",
        source: "edge_logs",
        message: "GET /health 200",
      }),
    ).toBeNull();
  });
});

describe("Supabase OAuth adapter", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.SUPABASE_OAUTH_CLIENT_ID;
    delete process.env.SUPABASE_OAUTH_CLIENT_SECRET;
  });

  it("builds the OAuth URL and lists projects and logs with the access token", async () => {
    process.env.SUPABASE_OAUTH_CLIENT_ID = "client-123";
    process.env.SUPABASE_OAUTH_CLIENT_SECRET = "secret-456";
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const target = String(url);
        calls.push({ url: target, init });
        if (target.endsWith("/projects")) {
          return new Response(
            JSON.stringify([{ id: "abcdefghijklmnopqrst", name: "Shop", region: "eu-west-1", status: "ACTIVE_HEALTHY" }]),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (target.endsWith("/analytics/endpoints/logs")) {
          return new Response(
            JSON.stringify({
              result: [
                {
                  id: "log-1",
                  timestamp: "2026-12-17T12:00:00Z",
                  source: "auth_logs",
                  event_message: "failed login invalid credentials",
                  severity_text: "error",
                },
              ],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({}), { status: 404 });
      }),
    );
    expect(supabaseProvider.configured()).toBe(true);
    const authorize = new URL(
      supabaseProvider.authorizeUrl({
        state: "state-1",
        codeChallenge: "challenge-1",
        redirectUri: "https://watchr-ai.vercel.app/api/provider-connections/supabase/callback",
      }),
    );
    expect(authorize.searchParams.get("client_id")).toBe("client-123");
    expect(authorize.searchParams.get("code_challenge_method")).toBe("S256");
    expect(authorize.searchParams.get("state")).toBe("state-1");

    const projects = await supabaseProvider.listProjects({ accessToken: "access-1" });
    expect(projects).toEqual([
      { id: "abcdefghijklmnopqrst", name: "Shop", detail: "eu-west-1 · ACTIVE_HEALTHY" },
    ]);
    const logs = await supabaseProvider.fetchLogs!(
      { accessToken: "access-1" },
      projects[0],
      new Date("2026-12-17T11:59:00Z"),
      new Date("2026-12-17T12:00:00Z"),
    );
    expect(logs[0]).toMatchObject({ externalId: "log-1", source: "auth_logs" });
    const logCall = calls.find((call) => call.url.endsWith("/analytics/endpoints/logs"));
    expect(logCall?.init?.headers).toMatchObject({ authorization: "Bearer access-1" });
    expect(String(logCall?.init?.body)).toContain("from logs");
  });
});
