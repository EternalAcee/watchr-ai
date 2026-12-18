import { afterEach, describe, expect, it, vi } from "vitest";
import { firebaseProvider } from "../providers/firebase";
import { vercelProvider } from "../providers/vercel";

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.VERCEL_OAUTH_CLIENT_ID;
  delete process.env.VERCEL_OAUTH_CLIENT_SECRET;
  delete process.env.GOOGLE_OAUTH_CLIENT_ID;
  delete process.env.GOOGLE_OAUTH_CLIENT_SECRET;
});

describe("Vercel provider adapter", () => {
  it("builds OAuth, lists projects, and maps bounded runtime logs", async () => {
    process.env.VERCEL_OAUTH_CLIENT_ID = "vercel-client";
    process.env.VERCEL_OAUTH_CLIENT_SECRET = "vercel-secret";
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const target = String(url);
        calls.push({ url: target, init });
        if (target.includes("/v10/projects")) {
          return new Response(
            JSON.stringify({
              projects: [
                { id: "prj_shop", name: "Shop", accountId: "team_1", framework: "nextjs" },
              ],
              pagination: { next: null },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (target.includes("/v1/observability/events")) {
          return new Response(
            JSON.stringify({
              events: [
                {
                  level: "warning",
                  message: "Invalid login credentials",
                  requestMethod: "POST",
                  requestPath: "/login",
                  source: "request",
                  requestId: "req-1",
                },
              ],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({}), { status: 404 });
      }),
    );
    expect(vercelProvider.configured()).toBe(true);
    const authorize = new URL(
      vercelProvider.authorizeUrl({
        state: "state-1",
        codeChallenge: "challenge-1",
        redirectUri: "https://watchr-ai.vercel.app/api/provider-connections/vercel/callback",
      }),
    );
    expect(authorize.origin).toBe("https://vercel.com");
    expect(authorize.searchParams.get("client_id")).toBe("vercel-client");
    expect(authorize.searchParams.get("code_challenge_method")).toBe("S256");
    expect(authorize.searchParams.get("scope")).toContain("offline_access");

    const projects = await vercelProvider.listProjects({ accessToken: "access-1" });
    expect(projects).toEqual([
      {
        id: "team_1|prj_shop",
        name: "Shop",
        detail: "nextjs · Vercel",
        url: undefined,
      },
    ]);
    const logs = await vercelProvider.fetchLogs!(
      { accessToken: "access-1" },
      projects[0],
      new Date("2026-12-18T09:00:00Z"),
      new Date("2026-12-18T09:05:00Z"),
    );
    expect(logs[0]).toMatchObject({
      externalId: "req-1",
      source: "vercel:request",
      severity: "medium",
    });
    expect(logs[0].message).toContain("POST /login");
    const eventsCall = calls.find((call) => call.url.includes("/v1/observability/events"));
    expect(eventsCall?.url).toContain("teamId=team_1");
    expect(String(eventsCall?.init?.body)).toContain('"event":"vercel.log"');
  });
});

describe("Firebase provider adapter", () => {
  it("builds Google OAuth, lists Firebase projects, and maps Cloud Logging entries", async () => {
    process.env.GOOGLE_OAUTH_CLIENT_ID = "google-client";
    process.env.GOOGLE_OAUTH_CLIENT_SECRET = "google-secret";
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const target = String(url);
        calls.push({ url: target, init });
        if (target.includes("/v1beta1/projects")) {
          return new Response(
            JSON.stringify({
              results: [{ projectId: "shop-app", displayName: "Shop App", state: "ACTIVE" }],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (target.includes("/v2/entries:list")) {
          return new Response(
            JSON.stringify({
              entries: [
                {
                  insertId: "entry-1",
                  logName: "projects/shop-app/logs/firebase-auth",
                  timestamp: "2026-12-18T09:01:00Z",
                  severity: "ERROR",
                  textPayload: "failed login invalid credentials for alice@example.com",
                },
              ],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({}), { status: 404 });
      }),
    );
    expect(firebaseProvider.configured()).toBe(true);
    const authorize = new URL(
      firebaseProvider.authorizeUrl({
        state: "state-1",
        codeChallenge: "challenge-1",
        redirectUri: "https://watchr-ai.vercel.app/api/provider-connections/firebase/callback",
      }),
    );
    expect(authorize.origin).toBe("https://accounts.google.com");
    expect(authorize.searchParams.get("scope")).toContain("firebase.readonly");
    expect(authorize.searchParams.get("scope")).toContain("logging.read");
    expect(authorize.searchParams.get("access_type")).toBe("offline");
    expect(authorize.searchParams.get("code_challenge_method")).toBe("S256");

    const projects = await firebaseProvider.listProjects({ accessToken: "access-1" });
    expect(projects).toEqual([
      { id: "shop-app", name: "Shop App", detail: "shop-app" },
    ]);
    const logs = await firebaseProvider.fetchLogs!(
      { accessToken: "access-1" },
      projects[0],
      new Date("2026-12-18T09:00:00Z"),
      new Date("2026-12-18T09:05:00Z"),
    );
    expect(logs[0]).toMatchObject({
      externalId: "entry-1",
      source: "firebase-auth",
      severity: "high",
    });
    const logCall = calls.find((call) => call.url.includes("/v2/entries:list"));
    expect(String(logCall?.init?.body)).toContain("projects/shop-app");
  });
});
