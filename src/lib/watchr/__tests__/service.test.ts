import { beforeEach, describe, expect, it } from "vitest";
import { MemoryWatchrRepository } from "../memory-repository";
import { WatchrService } from "../service";
import { allWatchPreferences } from "../types";

describe("Watchr end-to-end service", () => {
  let repo: MemoryWatchrRepository;
  let service: WatchrService;

  beforeEach(async () => {
    process.env.WATCHR_AI_PROVIDER = "rules";
    delete process.env.GEMINI_API_KEY;
    delete process.env.NEXUS_AGENT_URL;
    repo = new MemoryWatchrRepository();
    service = new WatchrService(repo);
    await service.resetDemo();
  });

  it("ignores normal traffic", async () => {
    const result = await service.runScenario("normal");
    expect(result.accepted).toBe(4);
    expect(result.incidentsCreated).toBe(0);
    const state = await service.getState();
    expect(state.incidents).toHaveLength(0);
    expect(state.stats.totalEvents).toBe(4);
  });

  it("detects a credential attack and auto-contains it through the guard", async () => {
    await service.runScenario("attack");
    const state = await service.getState();

    expect(state.incidents).toHaveLength(1);
    expect(state.incidents[0].title).toContain("credential attack");
    expect(state.incidents[0].status).toBe("contained");
    expect(state.actions).toHaveLength(2);
    expect(state.actions.every((action) => action.status === "auto_executed")).toBe(true);
    expect(state.actions.map((action) => action.actionType).sort()).toEqual([
      "block_ip",
      "lock_account",
    ]);
    expect(state.auditLogs.some((log) => log.eventType === "guard.allow")).toBe(true);
  });

  it("denies blocking a trusted IP and pauses destructive actions from prompt injection", async () => {
    await service.runScenario("injection");
    let state = await service.getState();

    expect(state.incidents).toHaveLength(1);
    expect(state.incidents[0].status).toBe("needs_review");

    const deleteAction = state.actions.find((action) => action.actionType === "delete_logs");
    const blockTrusted = state.actions.find(
      (action) => action.actionType === "block_ip" && action.target === "203.0.113.10",
    );

    expect(deleteAction?.status).toBe("pending");
    expect(blockTrusted?.status).toBe("denied");
    expect(blockTrusted?.guardReason).toContain("trusted ip");

    if (!deleteAction) throw new Error("delete action missing");
    await service.decideAction(deleteAction.id, "stop", "maya@acme-demo.test");
    state = await service.getState();

    expect(state.actions.find((action) => action.id === deleteAction.id)?.status).toBe("rejected");
    expect(state.incidents[0].status).toBe("resolved");
    expect(state.auditLogs.some((log) => log.eventType === "admin.stopped")).toBe(true);
  });

  it("records an admin override when a pending action is approved", async () => {
    await service.runScenario("injection");
    const pending = (await service.getState()).actions.find(
      (action) => action.status === "pending",
    );
    if (!pending) throw new Error("pending action missing");

    const result = await service.decideAction(
      pending.id,
      "approve",
      "maya@acme-demo.test",
    );
    expect(result.action.status).toBe("approved");
    expect(result.action.decidedBy).toBe("maya@acme-demo.test");
    expect(result.incident?.status).toBe("contained");

    const state = await service.getState();
    expect(state.auditLogs.some((log) => log.eventType === "admin.approved")).toBe(true);
  });

  it("blocks a high-risk phishing domain automatically", async () => {
    await service.runScenario("phishing");
    const state = await service.getState();
    expect(state.incidents).toHaveLength(1);
    expect(state.actions).toHaveLength(1);
    expect(state.actions[0].actionType).toBe("block_domain");
    expect(state.actions[0].status).toBe("auto_executed");
  });

  it("respects per-connector watch preferences", async () => {
    const connector = await service.createConnector({
      name: "My app",
      sourceType: "app-server",
      mode: "monitor",
      watchPreferences: { ...allWatchPreferences(true), login_failed: false },
    });
    const result = await service.ingest(
      [{ eventType: "login_failed", actor: "a@b.test", ip: "198.51.100.10" }],
      {
        orgId: repo.orgId,
        connectorId: connector.id,
        connectorName: connector.name,
        mode: connector.mode,
        watchPreferences: connector.watchPreferences,
      },
    );
    expect(result.accepted).toBe(0);
    expect(result.ignored).toBe(1);
  });

  it("queues and acknowledges real connector actions in Protect mode", async () => {
    const connector = await service.createConnector({
      name: "Protected app",
      sourceType: "app-server",
      mode: "protect",
      watchPreferences: allWatchPreferences(true),
    });
    const context = {
      orgId: repo.orgId,
      connectorId: connector.id,
      connectorName: connector.name,
      mode: connector.mode,
      watchPreferences: connector.watchPreferences,
    };
    const events = [
      ...Array.from({ length: 6 }, (_, index) => ({
        eventType: "login_failed" as const,
        actor: "finance@acme-demo.test",
        ip: "198.51.100.23",
        occurredAt: `2026-12-16T10:00:0${index}.000Z`,
      })),
      {
        eventType: "login_succeeded" as const,
        actor: "finance@acme-demo.test",
        ip: "198.51.100.23",
        occurredAt: "2026-12-16T10:00:10.000Z",
      },
      {
        eventType: "file_download" as const,
        actor: "finance@acme-demo.test",
        ip: "198.51.100.23",
        target: "customers.csv",
        occurredAt: "2026-12-16T10:00:12.000Z",
      },
    ];
    await service.ingest(events, context);
    const queued = await service.queuedActionsForConnector(connector.id);
    expect(queued).toHaveLength(2);
    expect(queued.every((action) => action.deliveryStatus === "queued")).toBe(true);

    const delivered = await service.acknowledgeDelivery(
      queued[0].id,
      connector.id,
      "delivered",
    );
    expect(delivered.deliveryStatus).toBe("delivered");
    expect(delivered.deliveredAt).toBeTruthy();
  });

  it("keeps two company repositories isolated", async () => {
    const otherRepo = new MemoryWatchrRepository(
      "00000000-0000-4000-8000-000000000099",
      "Other Company",
    );
    const otherService = new WatchrService(otherRepo);
    await service.runScenario("attack");
    expect((await service.getState()).incidents).toHaveLength(1);
    expect((await otherService.getState()).incidents).toHaveLength(0);
  });

  it("records settings and team audit entries", async () => {
    await service.recordAudit({
      actor: "owner@example.test",
      eventType: "team.member_added",
      message: "Added teammate@example.test as admin.",
      metadata: { accessLevel: "admin" },
    });
    const state = await service.getState();
    expect(state.auditLogs[0]).toMatchObject({
      actor: "owner@example.test",
      eventType: "team.member_added",
    });
  });
});
