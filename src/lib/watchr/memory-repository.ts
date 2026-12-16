import { randomUUID } from "node:crypto";
import type {
  AuditLog,
  Connector,
  Incident,
  Organization,
  ProposedAction,
  StoredEvent,
  TrustedTarget,
} from "./types";
import { DEMO_ORG_ID, DEMO_ORG_NAME } from "./types";
import type {
  CreateActionInput,
  CreateAuditInput,
  CreateEventInput,
  CreateIncidentInput,
  WatchrRepository,
} from "./repository";

export class MemoryWatchrRepository implements WatchrRepository {
  readonly mode = "memory" as const;
  private organization: Organization = {
    id: DEMO_ORG_ID,
    name: DEMO_ORG_NAME,
  };
  private connectors: Connector[] = [];
  private trustedTargets: TrustedTarget[] = [];
  private events: StoredEvent[] = [];
  private incidents: Incident[] = [];
  private actions: ProposedAction[] = [];
  private auditLogs: AuditLog[] = [];

  constructor() {
    void this.resetDemo();
  }

  async getOrganization(): Promise<Organization> {
    return { ...this.organization };
  }

  async listConnectors(): Promise<Connector[]> {
    return [...this.connectors];
  }

  async listTrustedTargets(): Promise<TrustedTarget[]> {
    return [...this.trustedTargets];
  }

  async listEvents(): Promise<StoredEvent[]> {
    return [...this.events];
  }

  async listIncidents(): Promise<Incident[]> {
    return [...this.incidents];
  }

  async listActions(): Promise<ProposedAction[]> {
    return [...this.actions];
  }

  async listAuditLogs(): Promise<AuditLog[]> {
    return [...this.auditLogs];
  }

  async insertEvent(input: CreateEventInput): Promise<StoredEvent> {
    const event: StoredEvent = {
      ...input,
      id: randomUUID(),
      orgId: DEMO_ORG_ID,
      createdAt: new Date().toISOString(),
    };
    this.events.push(event);
    return event;
  }

  async insertIncident(input: CreateIncidentInput): Promise<Incident> {
    const now = new Date().toISOString();
    const incident: Incident = {
      ...input,
      id: randomUUID(),
      orgId: DEMO_ORG_ID,
      createdAt: now,
      updatedAt: now,
    };
    this.incidents.push(incident);
    return incident;
  }

  async updateIncident(
    id: string,
    patch: Partial<
      Pick<Incident, "summary" | "confidence" | "status" | "agentProvider" | "updatedAt">
    >,
  ): Promise<Incident> {
    const index = this.incidents.findIndex((item) => item.id === id);
    if (index === -1) throw new Error("Incident not found");
    this.incidents[index] = {
      ...this.incidents[index],
      ...patch,
      updatedAt: patch.updatedAt ?? new Date().toISOString(),
    };
    return this.incidents[index];
  }

  async insertAction(input: CreateActionInput): Promise<ProposedAction> {
    const action: ProposedAction = {
      ...input,
      id: randomUUID(),
      orgId: DEMO_ORG_ID,
      createdAt: new Date().toISOString(),
    };
    this.actions.push(action);
    return action;
  }

  async updateAction(
    id: string,
    patch: Partial<
      Pick<
        ProposedAction,
        "status" | "decidedBy" | "decidedAt" | "executedAt" | "guardReason"
      >
    >,
  ): Promise<ProposedAction> {
    const index = this.actions.findIndex((item) => item.id === id);
    if (index === -1) throw new Error("Action not found");
    this.actions[index] = { ...this.actions[index], ...patch };
    return this.actions[index];
  }

  async insertAudit(input: CreateAuditInput): Promise<AuditLog> {
    const log: AuditLog = {
      ...input,
      id: randomUUID(),
      orgId: DEMO_ORG_ID,
      createdAt: new Date().toISOString(),
    };
    this.auditLogs.push(log);
    return log;
  }

  async touchConnector(name: string, sourceType: string): Promise<Connector> {
    const now = new Date().toISOString();
    const existing = this.connectors.find((item) => item.name === name);
    if (existing) {
      existing.lastSeenAt = now;
      existing.status = "connected";
      existing.sourceType = sourceType;
      return existing;
    }
    const connector: Connector = {
      id: randomUUID(),
      orgId: DEMO_ORG_ID,
      name,
      sourceType,
      status: "connected",
      lastSeenAt: now,
      createdAt: now,
    };
    this.connectors.push(connector);
    return connector;
  }

  async resetDemo(): Promise<void> {
    const now = new Date().toISOString();
    this.organization = { id: DEMO_ORG_ID, name: DEMO_ORG_NAME };
    this.events = [];
    this.incidents = [];
    this.actions = [];
    this.auditLogs = [];
    this.connectors = [
      {
        id: "00000000-0000-4000-8000-000000000101",
        orgId: DEMO_ORG_ID,
        name: "demo-replay",
        sourceType: "demo",
        status: "connected",
        lastSeenAt: now,
        createdAt: now,
      },
    ];
    this.trustedTargets = [
      {
        id: "00000000-0000-4000-8000-000000000201",
        orgId: DEMO_ORG_ID,
        kind: "ip",
        value: "203.0.113.10",
        label: "Acme HQ office IP",
        createdAt: now,
      },
      {
        id: "00000000-0000-4000-8000-000000000202",
        orgId: DEMO_ORG_ID,
        kind: "domain",
        value: "acme-demo.test",
        label: "Acme Demo Shop domain",
        createdAt: now,
      },
      {
        id: "00000000-0000-4000-8000-000000000203",
        orgId: DEMO_ORG_ID,
        kind: "account",
        value: "maya@acme-demo.test",
        label: "IT admin Maya",
        createdAt: now,
      },
    ];
  }
}
