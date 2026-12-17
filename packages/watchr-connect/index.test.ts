import { describe, expect, it } from "vitest";
import { connectWatchr, pairWatchr } from "./index.mjs";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("watchr-connect", () => {
  it("pairs with a code and sends real events with the connector token", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init });
      if (String(url).endsWith("/api/connectors/pair")) {
        return jsonResponse({
          token: "wtc_test",
          connectorId: "conn-1",
          connectorName: "My app",
          mode: "protect",
        });
      }
      if (String(url).endsWith("/api/events")) {
        return jsonResponse({ ok: true, accepted: 1, ignored: 0 }, 202);
      }
      if (String(url).endsWith("/api/connector/commands")) {
        return jsonResponse({ ok: true, actions: [] });
      }
      return jsonResponse({ ok: true });
    }) as typeof fetch;

    const client = await connectWatchr({
      code: "ABC-123",
      baseUrl: "https://watchr.test",
      appName: "My app",
      fetchImpl,
    });
    expect(client.connectorId).toBe("conn-1");
    expect(client.token).toBe("wtc_test");
    expect(client.mode).toBe("protect");

    const result = await client.sendEvent({
      eventType: "login_failed",
      actor: "user@example.com",
      ip: "198.51.100.20",
    });
    expect(result.accepted).toBe(1);

    const eventCall = calls.find((call) => call.url.endsWith("/api/events"));
    expect(eventCall?.init?.headers).toMatchObject({
      authorization: "Bearer wtc_test",
    });
    client.stop();
  });

  it("runs the app action handler and acknowledges delivered actions", async () => {
    const handled: string[] = [];
    const acks: Array<{ id: string; outcome: string }> = [];
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      const target = String(url);
      if (target.endsWith("/api/connector/commands")) {
        return jsonResponse({
          ok: true,
          actions: [
            { id: "action-1", actionType: "block_ip", target: "198.51.100.23" },
            { id: "action-2", actionType: "lock_account", target: "finance@example.com" },
          ],
        });
      }
      if (target.includes("/api/connector/commands/")) {
        const body = JSON.parse(String(init?.body ?? "{}")) as { outcome: string };
        acks.push({ id: target.split("/").pop() ?? "", outcome: body.outcome });
        return jsonResponse({ ok: true });
      }
      return jsonResponse({ ok: true });
    }) as typeof fetch;

    const client = await connectWatchr({
      token: "wtc_test",
      baseUrl: "https://watchr.test",
      autoPoll: false,
      onAction: async (action: { actionType: string; target: string }) => {
        handled.push(`${action.actionType}:${action.target}`);
        return true;
      },
      fetchImpl,
    });

    const results = await client.pollOnce();
    expect(handled).toEqual([
      "block_ip:198.51.100.23",
      "lock_account:finance@example.com",
    ]);
    expect(results.every((item) => item.outcome === "delivered")).toBe(true);
    expect(acks).toEqual([
      { id: "action-1", outcome: "delivered" },
      { id: "action-2", outcome: "delivered" },
    ]);
    client.stop();
  });

  it("reports a failed action back to Watchr when the app handler fails", async () => {
    const acks: string[] = [];
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      const target = String(url);
      if (target.endsWith("/api/connector/commands")) {
        return jsonResponse({
          ok: true,
          actions: [{ id: "action-9", actionType: "block_ip", target: "198.51.100.99" }],
        });
      }
      if (target.includes("/api/connector/commands/")) {
        const body = JSON.parse(String(init?.body ?? "{}")) as { outcome: string };
        acks.push(body.outcome);
        return jsonResponse({ ok: true });
      }
      return jsonResponse({ ok: true });
    }) as typeof fetch;

    const client = await connectWatchr({
      token: "wtc_test",
      baseUrl: "https://watchr.test",
      autoPoll: false,
      onAction: async () => {
        throw new Error("Firewall refused the rule");
      },
      fetchImpl,
    });
    const results = await client.pollOnce();
    expect(results[0].outcome).toBe("failed");
    expect(acks).toEqual(["failed"]);
    client.stop();
  });

  it("pairs directly with pairWatchr", async () => {
    const fetchImpl = (async () =>
      jsonResponse({
        token: "wtc_direct",
        connectorId: "conn-direct",
        connectorName: "Direct",
        mode: "monitor",
      })) as typeof fetch;
    const paired = await pairWatchr({
      code: "XYZ-789",
      baseUrl: "https://watchr.test",
      fetchImpl,
    });
    expect(paired.token).toBe("wtc_direct");
  });
});
