import { randomUUID } from "node:crypto";
import type {
  AuditLog,
  Connector,
  ConnectorContext,
  Incident,
  Organization,
  OrganizationMember,
  ProposedAction,
  StoredEvent,
  TrustedTarget,
} from "./types";
import {
  DEMO_ORG_ID,
  DEMO_ORG_NAME,
  allWatchPreferences,
} from "./types";
import type {
  ActionPatch,
  CreateActionInput,
  CreateAuditInput,
  CreateConnectorInput,
  CreateEventInput,
  CreateIncidentInput,
  CreateMemberInput,
  MemberPatch,
  OrganizationPatch,
  PairingConnector,
  UpdateConnectorPatch,
  WatchrRepository,
} from "./repository";

interface StoredConnector extends Connector {
  tokenHash: string | null;
  pairingCodeHash: string | null;
}

export class MemoryWatchrRepository implements WatchrRepository {
  readonly mode = "memory" as const;
  readonly orgId: string;
  private organization: Organization;
  private members: OrganizationMember[] = [];
  private connectors: StoredConnector[] = [];
  private trustedTargets: TrustedTarget[] = [];
  private events: StoredEvent[] = [];
  private incidents: Incident[] = [];
  private actions: ProposedAction[] = [];
  private auditLogs: AuditLog[] = [];

  constructor(orgId = DEMO_ORG_ID, orgName = DEMO_ORG_NAME) {
    this.orgId = orgId;
    this.organization = {
      id: orgId,
      name: orgName,
      industry: orgId === DEMO_ORG_ID ? "E-commerce / Retail" : "Other",
      timezone: "UTC",
      defaultMode: "monitor",
      onboardingCompleted: orgId === DEMO_ORG_ID,
    };
    this.members = [
      {
        userId: "demo-admin",
        email: "demo-admin@watchr.local",
        displayName: "Maya",
        jobRole: "IT Administrator",
        accessLevel: "owner",
        createdAt: new Date().toISOString(),
      },
    ];
    void this.resetDemo();
  }

  private publicConnector(connector: StoredConnector): Connector {
    const { tokenHash: _tokenHash, pairingCodeHash: _pairingCodeHash, ...publicValue } =
      connector;
    void _tokenHash;
    void _pairingCodeHash;
    return publicValue;
  }

  async getOrganization(): Promise<Organization> {
    return { ...this.organization };
  }

  async updateOrganization(patch: OrganizationPatch): Promise<Organization> {
    this.organization = {
      ...this.organization,
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.industry !== undefined ? { industry: patch.industry } : {}),
      ...(patch.timezone !== undefined ? { timezone: patch.timezone } : {}),
      ...(patch.defaultMode !== undefined ? { defaultMode: patch.defaultMode } : {}),
      ...(patch.onboardingCompleted !== undefined
        ? { onboardingCompleted: patch.onboardingCompleted }
        : {}),
    };
    return { ...this.organization };
  }

  async deleteOrganization(): Promise<void> {
    this.members = [];
    this.connectors = [];
    this.trustedTargets = [];
    this.events = [];
    this.incidents = [];
    this.actions = [];
    this.auditLogs = [];
  }

  async listMembers(): Promise<OrganizationMember[]> {
    return [...this.members];
  }

  async addMember(input: CreateMemberInput): Promise<OrganizationMember> {
    const existing = this.members.findIndex((item) => item.userId === input.userId);
    if (existing >= 0) this.members[existing] = input;
    else this.members.push(input);
    return input;
  }

  async updateMember(userId: string, patch: MemberPatch): Promise<OrganizationMember> {
    const index = this.members.findIndex((item) => item.userId === userId);
    if (index === -1) throw new Error("Member not found");
    this.members[index] = { ...this.members[index], ...patch };
    return this.members[index];
  }

  async removeMember(userId: string): Promise<void> {
    this.members = this.members.filter((item) => item.userId !== userId);
  }

  async listConnectors(): Promise<Connector[]> {
    return this.connectors.map((item) => this.publicConnector(item));
  }

  async createConnector(input: CreateConnectorInput): Promise<Connector> {
    const now = new Date().toISOString();
    const connector: StoredConnector = {
      id: randomUUID(),
      orgId: this.orgId,
      name: input.name,
      sourceType: input.sourceType,
      status: input.status ?? "waiting",
      mode: input.mode ?? this.organization.defaultMode,
      watchPreferences: input.watchPreferences ?? allWatchPreferences(true),
      lastSeenAt: null,
      pairedAt: null,
      pairingExpiresAt: input.pairingExpiresAt ?? null,
      tokenHash: null,
      pairingCodeHash: input.pairingCodeHash ?? null,
      createdAt: now,
    };
    this.connectors.push(connector);
    return this.publicConnector(connector);
  }

  async updateConnector(id: string, patch: UpdateConnectorPatch): Promise<Connector> {
    const index = this.connectors.findIndex((item) => item.id === id);
    if (index === -1) throw new Error("Connector not found");
    this.connectors[index] = {
      ...this.connectors[index],
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.sourceType !== undefined ? { sourceType: patch.sourceType } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.mode !== undefined ? { mode: patch.mode } : {}),
      ...(patch.watchPreferences !== undefined
        ? { watchPreferences: patch.watchPreferences }
        : {}),
      ...(patch.lastSeenAt !== undefined ? { lastSeenAt: patch.lastSeenAt } : {}),
      ...(patch.pairedAt !== undefined ? { pairedAt: patch.pairedAt } : {}),
      ...(patch.tokenHash !== undefined ? { tokenHash: patch.tokenHash } : {}),
      ...(patch.pairingCodeHash !== undefined
        ? { pairingCodeHash: patch.pairingCodeHash }
        : {}),
      ...(patch.pairingExpiresAt !== undefined
        ? { pairingExpiresAt: patch.pairingExpiresAt }
        : {}),
    };
    return this.publicConnector(this.connectors[index]);
  }

  async deleteConnector(id: string): Promise<void> {
    this.connectors = this.connectors.filter((item) => item.id !== id);
  }

  async findConnectorByTokenHash(tokenHash: string): Promise<ConnectorContext | null> {
    const connector = this.connectors.find((item) => item.tokenHash === tokenHash);
    if (!connector) return null;
    return {
      orgId: connector.orgId,
      connectorId: connector.id,
      connectorName: connector.name,
      mode: connector.mode,
      watchPreferences: connector.watchPreferences,
    };
  }

  async findConnectorByPairingHash(codeHash: string): Promise<PairingConnector | null> {
    const connector = this.connectors.find(
      (item) => item.pairingCodeHash === codeHash,
    );
    if (!connector) return null;
    return {
      id: connector.id,
      orgId: connector.orgId,
      name: connector.name,
      mode: connector.mode,
      watchPreferences: connector.watchPreferences,
      pairingExpiresAt: connector.pairingExpiresAt,
    };
  }

  async listTrustedTargets(): Promise<TrustedTarget[]> {
    return [...this.trustedTargets];
  }

  async addTrustedTarget(
    input: Omit<TrustedTarget, "id" | "orgId" | "createdAt">,
  ): Promise<TrustedTarget> {
    const existing = this.trustedTargets.find(
      (item) =>
        item.kind === input.kind &&
        item.value.toLowerCase() === input.value.toLowerCase(),
    );
    if (existing) {
      existing.label = input.label;
      return existing;
    }
    const target: TrustedTarget = {
      ...input,
      id: randomUUID(),
      orgId: this.orgId,
      createdAt: new Date().toISOString(),
    };
    this.trustedTargets.push(target);
    return target;
  }

  async removeTrustedTarget(id: string): Promise<void> {
    this.trustedTargets = this.trustedTargets.filter((item) => item.id !== id);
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
      orgId: this.orgId,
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
      orgId: this.orgId,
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
      orgId: this.orgId,
      createdAt: new Date().toISOString(),
    };
    this.actions.push(action);
    return action;
  }

  async updateAction(id: string, patch: ActionPatch): Promise<ProposedAction> {
    const index = this.actions.findIndex((item) => item.id === id);
    if (index === -1) throw new Error("Action not found");
    this.actions[index] = { ...this.actions[index], ...patch };
    return this.actions[index];
  }

  async insertAudit(input: CreateAuditInput): Promise<AuditLog> {
    const log: AuditLog = {
      ...input,
      id: randomUUID(),
      orgId: this.orgId,
      createdAt: new Date().toISOString(),
    };
    this.auditLogs.push(log);
    return log;
  }

  async touchConnector(id: string): Promise<Connector> {
    const index = this.connectors.findIndex((item) => item.id === id);
    if (index === -1) throw new Error("Connector not found");
    this.connectors[index].lastSeenAt = new Date().toISOString();
    if (this.connectors[index].pairedAt) this.connectors[index].status = "connected";
    return this.publicConnector(this.connectors[index]);
  }

  async resetDemo(): Promise<void> {
    const now = new Date().toISOString();
    this.events = [];
    this.incidents = [];
    this.actions = [];
    this.auditLogs = [];
    this.connectors = [];
    this.trustedTargets = [];

    if (this.orgId !== DEMO_ORG_ID) return;

    this.connectors = [
      {
        id: "00000000-0000-4000-8000-000000000101",
        orgId: this.orgId,
        name: "demo-replay",
        sourceType: "demo",
        status: "connected",
        mode: "monitor",
        watchPreferences: allWatchPreferences(true),
        lastSeenAt: now,
        pairedAt: now,
        pairingExpiresAt: null,
        tokenHash: null,
        pairingCodeHash: null,
        createdAt: now,
      },
    ];
    this.trustedTargets = [
      {
        id: "00000000-0000-4000-8000-000000000201",
        orgId: this.orgId,
        kind: "ip",
        value: "203.0.113.10",
        label: "Acme HQ office IP",
        createdAt: now,
      },
      {
        id: "00000000-0000-4000-8000-000000000202",
        orgId: this.orgId,
        kind: "domain",
        value: "acme-demo.test",
        label: "Acme Demo Shop domain",
        createdAt: now,
      },
      {
        id: "00000000-0000-4000-8000-000000000203",
        orgId: this.orgId,
        kind: "account",
        value: "maya@acme-demo.test",
        label: "IT admin Maya",
        createdAt: now,
      },
    ];
  }
}
