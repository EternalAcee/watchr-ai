import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AccessLevel,
  ActionStatus,
  AuditLog,
  Connector,
  ConnectorContext,
  ConnectorMode,
  ConnectorStatus,
  DeliveryStatus,
  EventSeverity,
  EventType,
  Incident,
  IncidentStatus,
  Organization,
  OrganizationMember,
  ProposedAction,
  StoredEvent,
  TrustedTarget,
  TrustedTargetKind,
  WatchPreferences,
} from "./types";
import {
  DEMO_ORG_ID,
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

interface OrganizationRow {
  id: string;
  name: string;
  industry: string;
  timezone: string;
  default_mode: ConnectorMode;
  onboarding_completed: boolean;
}

interface MemberRow {
  org_id: string;
  user_id: string;
  email: string;
  display_name: string;
  job_role: string;
  access_level: AccessLevel;
  created_at: string;
}

interface ConnectorRow {
  id: string;
  org_id: string;
  name: string;
  source_type: string;
  status: ConnectorStatus;
  mode: ConnectorMode;
  watch_preferences: WatchPreferences | null;
  last_seen_at: string | null;
  paired_at: string | null;
  pairing_expires_at: string | null;
  created_at: string;
}

interface EventRow {
  id: string;
  org_id: string;
  connector_id: string | null;
  external_id: string | null;
  connector: string;
  source: string;
  event_type: EventType;
  actor: string | null;
  ip: string | null;
  target: string | null;
  url: string | null;
  message: string | null;
  severity: EventSeverity | null;
  occurred_at: string;
  created_at: string;
  metadata: Record<string, unknown> | null;
}

interface IncidentRow {
  id: string;
  org_id: string;
  dedupe_key: string;
  title: string;
  summary: string;
  risk_level: Incident["riskLevel"];
  confidence: number;
  status: IncidentStatus;
  detection_rule: string;
  evidence: string[] | null;
  event_ids: string[] | null;
  agent_provider: string | null;
  created_at: string;
  updated_at: string;
}

interface ActionRow {
  id: string;
  org_id: string;
  incident_id: string;
  connector_id: string | null;
  action_type: ProposedAction["actionType"];
  target: string;
  rationale: string;
  risk_level: ProposedAction["riskLevel"];
  reversible: boolean;
  status: ActionStatus;
  requires_approval: boolean;
  guard_reason: string;
  delivery_status: DeliveryStatus;
  delivered_at: string | null;
  delivery_error: string | null;
  decided_by: string | null;
  decided_at: string | null;
  executed_at: string | null;
  created_at: string;
}

interface AuditRow {
  id: string;
  org_id: string;
  incident_id: string | null;
  action_id: string | null;
  actor: string;
  event_type: string;
  message: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

interface TrustedTargetRow {
  id: string;
  org_id: string;
  kind: TrustedTargetKind;
  value: string;
  label: string;
  created_at: string;
}

function rowToOrganization(row: OrganizationRow): Organization {
  return {
    id: row.id,
    name: row.name,
    industry: row.industry,
    timezone: row.timezone,
    defaultMode: row.default_mode,
    onboardingCompleted: row.onboarding_completed,
  };
}

function rowToMember(row: MemberRow): OrganizationMember {
  return {
    userId: row.user_id,
    email: row.email,
    displayName: row.display_name,
    jobRole: row.job_role,
    accessLevel: row.access_level,
    createdAt: row.created_at,
  };
}

function rowToConnector(row: ConnectorRow): Connector {
  return {
    id: row.id,
    orgId: row.org_id,
    name: row.name,
    sourceType: row.source_type,
    status: row.status,
    mode: row.mode,
    watchPreferences: { ...allWatchPreferences(true), ...(row.watch_preferences ?? {}) },
    lastSeenAt: row.last_seen_at,
    pairedAt: row.paired_at,
    pairingExpiresAt: row.pairing_expires_at,
    createdAt: row.created_at,
  };
}

function rowToEvent(row: EventRow): StoredEvent {
  return {
    id: row.id,
    orgId: row.org_id,
    connectorId: row.connector_id,
    externalId: row.external_id,
    connector: row.connector,
    source: row.source,
    eventType: row.event_type,
    actor: row.actor,
    ip: row.ip,
    target: row.target,
    url: row.url,
    message: row.message,
    severity: row.severity,
    occurredAt: row.occurred_at,
    createdAt: row.created_at,
    metadata: row.metadata ?? {},
  };
}

function rowToIncident(row: IncidentRow): Incident {
  return {
    id: row.id,
    orgId: row.org_id,
    dedupeKey: row.dedupe_key,
    title: row.title,
    summary: row.summary,
    riskLevel: row.risk_level,
    confidence: Number(row.confidence),
    status: row.status,
    detectionRule: row.detection_rule,
    evidence: row.evidence ?? [],
    eventIds: row.event_ids ?? [],
    agentProvider: row.agent_provider,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToAction(row: ActionRow): ProposedAction {
  return {
    id: row.id,
    orgId: row.org_id,
    incidentId: row.incident_id,
    connectorId: row.connector_id,
    actionType: row.action_type,
    target: row.target,
    rationale: row.rationale,
    riskLevel: row.risk_level,
    reversible: row.reversible,
    status: row.status,
    requiresApproval: row.requires_approval,
    guardReason: row.guard_reason,
    deliveryStatus: row.delivery_status,
    deliveredAt: row.delivered_at,
    deliveryError: row.delivery_error,
    decidedBy: row.decided_by,
    decidedAt: row.decided_at,
    executedAt: row.executed_at,
    createdAt: row.created_at,
  };
}

function rowToAudit(row: AuditRow): AuditLog {
  return {
    id: row.id,
    orgId: row.org_id,
    incidentId: row.incident_id,
    actionId: row.action_id,
    actor: row.actor,
    eventType: row.event_type,
    message: row.message,
    metadata: row.metadata ?? {},
    createdAt: row.created_at,
  };
}

function rowToTrustedTarget(row: TrustedTargetRow): TrustedTarget {
  return {
    id: row.id,
    orgId: row.org_id,
    kind: row.kind,
    value: row.value,
    label: row.label,
    createdAt: row.created_at,
  };
}

export class SupabaseWatchrRepository implements WatchrRepository {
  readonly mode = "supabase" as const;

  constructor(
    private readonly client: SupabaseClient,
    readonly orgId: string = DEMO_ORG_ID,
  ) {}

  async getOrganization(): Promise<Organization> {
    const { data, error } = await this.client
      .from("organizations")
      .select("id,name,industry,timezone,default_mode,onboarding_completed")
      .eq("id", this.orgId)
      .single<OrganizationRow>();
    if (error) throw new Error(`Could not read organization: ${error.message}`);
    return rowToOrganization(data);
  }

  async updateOrganization(patch: OrganizationPatch): Promise<Organization> {
    const update: Record<string, unknown> = {};
    if (patch.name !== undefined) update.name = patch.name;
    if (patch.industry !== undefined) update.industry = patch.industry;
    if (patch.timezone !== undefined) update.timezone = patch.timezone;
    if (patch.defaultMode !== undefined) update.default_mode = patch.defaultMode;
    if (patch.onboardingCompleted !== undefined) {
      update.onboarding_completed = patch.onboardingCompleted;
    }
    const { data, error } = await this.client
      .from("organizations")
      .update(update)
      .eq("id", this.orgId)
      .select("id,name,industry,timezone,default_mode,onboarding_completed")
      .single<OrganizationRow>();
    if (error) throw new Error(`Could not update organization: ${error.message}`);
    return rowToOrganization(data);
  }

  async deleteOrganization(): Promise<void> {
    const { error } = await this.client
      .from("organizations")
      .delete()
      .eq("id", this.orgId);
    if (error) throw new Error(`Could not delete workspace: ${error.message}`);
  }

  async listMembers(): Promise<OrganizationMember[]> {
    const { data, error } = await this.client
      .from("organization_members")
      .select("org_id,user_id,email,display_name,job_role,access_level,created_at")
      .eq("org_id", this.orgId)
      .order("created_at", { ascending: true })
      .returns<MemberRow[]>();
    if (error) throw new Error(`Could not read team members: ${error.message}`);
    return (data ?? []).map(rowToMember);
  }

  async addMember(input: CreateMemberInput): Promise<OrganizationMember> {
    const { data, error } = await this.client
      .from("organization_members")
      .upsert(
        {
          org_id: this.orgId,
          user_id: input.userId,
          role: input.accessLevel === "member" ? "viewer" : "admin",
          email: input.email,
          display_name: input.displayName,
          job_role: input.jobRole,
          access_level: input.accessLevel,
        },
        { onConflict: "org_id,user_id" },
      )
      .select("org_id,user_id,email,display_name,job_role,access_level,created_at")
      .single<MemberRow>();
    if (error) throw new Error(`Could not add team member: ${error.message}`);
    return rowToMember(data);
  }

  async updateMember(userId: string, patch: MemberPatch): Promise<OrganizationMember> {
    const update: Record<string, unknown> = {};
    if (patch.jobRole !== undefined) update.job_role = patch.jobRole;
    if (patch.accessLevel !== undefined) {
      update.access_level = patch.accessLevel;
      update.role = patch.accessLevel === "member" ? "viewer" : "admin";
    }
    if (patch.displayName !== undefined) update.display_name = patch.displayName;
    const { data, error } = await this.client
      .from("organization_members")
      .update(update)
      .eq("org_id", this.orgId)
      .eq("user_id", userId)
      .select("org_id,user_id,email,display_name,job_role,access_level,created_at")
      .single<MemberRow>();
    if (error) throw new Error(`Could not update team member: ${error.message}`);
    return rowToMember(data);
  }

  async removeMember(userId: string): Promise<void> {
    const { error } = await this.client
      .from("organization_members")
      .delete()
      .eq("org_id", this.orgId)
      .eq("user_id", userId);
    if (error) throw new Error(`Could not remove team member: ${error.message}`);
  }

  async listConnectors(): Promise<Connector[]> {
    const { data, error } = await this.client
      .from("connectors")
      .select("*")
      .eq("org_id", this.orgId)
      .order("created_at", { ascending: true })
      .returns<ConnectorRow[]>();
    if (error) throw new Error(`Could not read connectors: ${error.message}`);
    return (data ?? []).map(rowToConnector);
  }

  async createConnector(input: CreateConnectorInput): Promise<Connector> {
    const { data, error } = await this.client
      .from("connectors")
      .insert({
        org_id: this.orgId,
        name: input.name,
        source_type: input.sourceType,
        status: input.status ?? "waiting",
        mode: input.mode ?? "monitor",
        watch_preferences: input.watchPreferences ?? allWatchPreferences(true),
        pairing_code_hash: input.pairingCodeHash ?? null,
        pairing_expires_at: input.pairingExpiresAt ?? null,
      })
      .select("*")
      .single<ConnectorRow>();
    if (error) throw new Error(`Could not create connector: ${error.message}`);
    return rowToConnector(data);
  }

  async updateConnector(id: string, patch: UpdateConnectorPatch): Promise<Connector> {
    const update: Record<string, unknown> = {};
    if (patch.name !== undefined) update.name = patch.name;
    if (patch.sourceType !== undefined) update.source_type = patch.sourceType;
    if (patch.status !== undefined) update.status = patch.status;
    if (patch.mode !== undefined) update.mode = patch.mode;
    if (patch.watchPreferences !== undefined) {
      update.watch_preferences = patch.watchPreferences;
    }
    if (patch.lastSeenAt !== undefined) update.last_seen_at = patch.lastSeenAt;
    if (patch.pairedAt !== undefined) update.paired_at = patch.pairedAt;
    if (patch.tokenHash !== undefined) update.token_hash = patch.tokenHash;
    if (patch.pairingCodeHash !== undefined) {
      update.pairing_code_hash = patch.pairingCodeHash;
    }
    if (patch.pairingExpiresAt !== undefined) {
      update.pairing_expires_at = patch.pairingExpiresAt;
    }
    const { data, error } = await this.client
      .from("connectors")
      .update(update)
      .eq("id", id)
      .eq("org_id", this.orgId)
      .select("*")
      .single<ConnectorRow>();
    if (error) throw new Error(`Could not update connector: ${error.message}`);
    return rowToConnector(data);
  }

  async deleteConnector(id: string): Promise<void> {
    const { error } = await this.client
      .from("connectors")
      .delete()
      .eq("id", id)
      .eq("org_id", this.orgId);
    if (error) throw new Error(`Could not delete connector: ${error.message}`);
  }

  async findConnectorByTokenHash(tokenHash: string): Promise<ConnectorContext | null> {
    const { data, error } = await this.client
      .from("connectors")
      .select("id,org_id,name,mode,watch_preferences")
      .eq("token_hash", tokenHash)
      .limit(1)
      .maybeSingle<{
        id: string;
        org_id: string;
        name: string;
        mode: ConnectorMode;
        watch_preferences: WatchPreferences | null;
      }>();
    if (error) throw new Error(`Could not look up connector: ${error.message}`);
    if (!data) return null;
    return {
      orgId: data.org_id,
      connectorId: data.id,
      connectorName: data.name,
      mode: data.mode,
      watchPreferences: { ...allWatchPreferences(true), ...(data.watch_preferences ?? {}) },
    };
  }

  async findConnectorByPairingHash(codeHash: string): Promise<PairingConnector | null> {
    const { data, error } = await this.client
      .from("connectors")
      .select("id,org_id,name,mode,watch_preferences,pairing_expires_at")
      .eq("pairing_code_hash", codeHash)
      .limit(1)
      .maybeSingle<{
        id: string;
        org_id: string;
        name: string;
        mode: ConnectorMode;
        watch_preferences: WatchPreferences | null;
        pairing_expires_at: string | null;
      }>();
    if (error) throw new Error(`Could not look up pairing code: ${error.message}`);
    if (!data) return null;
    return {
      id: data.id,
      orgId: data.org_id,
      name: data.name,
      mode: data.mode,
      watchPreferences: { ...allWatchPreferences(true), ...(data.watch_preferences ?? {}) },
      pairingExpiresAt: data.pairing_expires_at,
    };
  }

  async listTrustedTargets(): Promise<TrustedTarget[]> {
    const { data, error } = await this.client
      .from("trusted_targets")
      .select("*")
      .eq("org_id", this.orgId)
      .order("created_at", { ascending: true })
      .returns<TrustedTargetRow[]>();
    if (error) throw new Error(`Could not read safe list: ${error.message}`);
    return (data ?? []).map(rowToTrustedTarget);
  }

  async addTrustedTarget(
    input: Omit<TrustedTarget, "id" | "orgId" | "createdAt">,
  ): Promise<TrustedTarget> {
    const { data, error } = await this.client
      .from("trusted_targets")
      .upsert(
        {
          org_id: this.orgId,
          kind: input.kind,
          value: input.value,
          label: input.label,
        },
        { onConflict: "org_id,kind,value" },
      )
      .select("*")
      .single<TrustedTargetRow>();
    if (error) throw new Error(`Could not add safe target: ${error.message}`);
    return rowToTrustedTarget(data);
  }

  async removeTrustedTarget(id: string): Promise<void> {
    const { error } = await this.client
      .from("trusted_targets")
      .delete()
      .eq("id", id)
      .eq("org_id", this.orgId);
    if (error) throw new Error(`Could not remove safe target: ${error.message}`);
  }

  async listEvents(): Promise<StoredEvent[]> {
    const { data, error } = await this.client
      .from("security_events")
      .select("*")
      .eq("org_id", this.orgId)
      .order("occurred_at", { ascending: false })
      .limit(300)
      .returns<EventRow[]>();
    if (error) throw new Error(`Could not read security events: ${error.message}`);
    return (data ?? []).map(rowToEvent);
  }

  async listIncidents(): Promise<Incident[]> {
    const { data, error } = await this.client
      .from("incidents")
      .select("*")
      .eq("org_id", this.orgId)
      .order("created_at", { ascending: false })
      .limit(120)
      .returns<IncidentRow[]>();
    if (error) throw new Error(`Could not read incidents: ${error.message}`);
    return (data ?? []).map(rowToIncident);
  }

  async listActions(): Promise<ProposedAction[]> {
    const { data, error } = await this.client
      .from("proposed_actions")
      .select("*")
      .eq("org_id", this.orgId)
      .order("created_at", { ascending: false })
      .limit(250)
      .returns<ActionRow[]>();
    if (error) throw new Error(`Could not read proposed actions: ${error.message}`);
    return (data ?? []).map(rowToAction);
  }

  async listAuditLogs(): Promise<AuditLog[]> {
    const { data, error } = await this.client
      .from("audit_logs")
      .select("*")
      .eq("org_id", this.orgId)
      .order("created_at", { ascending: false })
      .limit(300)
      .returns<AuditRow[]>();
    if (error) throw new Error(`Could not read audit logs: ${error.message}`);
    return (data ?? []).map(rowToAudit);
  }

  async insertEvent(input: CreateEventInput): Promise<StoredEvent> {
    const { data, error } = await this.client
      .from("security_events")
      .insert({
        org_id: this.orgId,
        connector_id: input.connectorId,
        external_id: input.externalId,
        connector: input.connector,
        source: input.source,
        event_type: input.eventType,
        actor: input.actor,
        ip: input.ip,
        target: input.target,
        url: input.url,
        message: input.message,
        severity: input.severity,
        occurred_at: input.occurredAt,
        metadata: input.metadata,
      })
      .select("*")
      .single<EventRow>();
    if (error) throw new Error(`Could not store event: ${error.message}`);
    return rowToEvent(data);
  }

  async insertIncident(input: CreateIncidentInput): Promise<Incident> {
    const { data, error } = await this.client
      .from("incidents")
      .insert({
        org_id: this.orgId,
        dedupe_key: input.dedupeKey,
        title: input.title,
        summary: input.summary,
        risk_level: input.riskLevel,
        confidence: input.confidence,
        status: input.status,
        detection_rule: input.detectionRule,
        evidence: input.evidence,
        event_ids: input.eventIds,
        agent_provider: input.agentProvider,
      })
      .select("*")
      .single<IncidentRow>();
    if (error) throw new Error(`Could not store incident: ${error.message}`);
    return rowToIncident(data);
  }

  async updateIncident(
    id: string,
    patch: Partial<
      Pick<Incident, "summary" | "confidence" | "status" | "agentProvider" | "updatedAt">
    >,
  ): Promise<Incident> {
    const update: Record<string, unknown> = {
      updated_at: patch.updatedAt ?? new Date().toISOString(),
    };
    if (patch.summary !== undefined) update.summary = patch.summary;
    if (patch.confidence !== undefined) update.confidence = patch.confidence;
    if (patch.status !== undefined) update.status = patch.status;
    if (patch.agentProvider !== undefined) update.agent_provider = patch.agentProvider;
    const { data, error } = await this.client
      .from("incidents")
      .update(update)
      .eq("id", id)
      .eq("org_id", this.orgId)
      .select("*")
      .single<IncidentRow>();
    if (error) throw new Error(`Could not update incident: ${error.message}`);
    return rowToIncident(data);
  }

  async insertAction(input: CreateActionInput): Promise<ProposedAction> {
    const { data, error } = await this.client
      .from("proposed_actions")
      .insert({
        org_id: this.orgId,
        incident_id: input.incidentId,
        connector_id: input.connectorId,
        action_type: input.actionType,
        target: input.target,
        rationale: input.rationale,
        risk_level: input.riskLevel,
        reversible: input.reversible,
        status: input.status,
        requires_approval: input.requiresApproval,
        guard_reason: input.guardReason,
        delivery_status: input.deliveryStatus,
        delivered_at: input.deliveredAt,
        delivery_error: input.deliveryError,
        decided_by: input.decidedBy,
        decided_at: input.decidedAt,
        executed_at: input.executedAt,
      })
      .select("*")
      .single<ActionRow>();
    if (error) throw new Error(`Could not store action: ${error.message}`);
    return rowToAction(data);
  }

  async updateAction(id: string, patch: ActionPatch): Promise<ProposedAction> {
    const update: Record<string, unknown> = {};
    if (patch.status !== undefined) update.status = patch.status;
    if (patch.decidedBy !== undefined) update.decided_by = patch.decidedBy;
    if (patch.decidedAt !== undefined) update.decided_at = patch.decidedAt;
    if (patch.executedAt !== undefined) update.executed_at = patch.executedAt;
    if (patch.guardReason !== undefined) update.guard_reason = patch.guardReason;
    if (patch.deliveryStatus !== undefined) update.delivery_status = patch.deliveryStatus;
    if (patch.deliveredAt !== undefined) update.delivered_at = patch.deliveredAt;
    if (patch.deliveryError !== undefined) update.delivery_error = patch.deliveryError;
    const { data, error } = await this.client
      .from("proposed_actions")
      .update(update)
      .eq("id", id)
      .eq("org_id", this.orgId)
      .select("*")
      .single<ActionRow>();
    if (error) throw new Error(`Could not update action: ${error.message}`);
    return rowToAction(data);
  }

  async insertAudit(input: CreateAuditInput): Promise<AuditLog> {
    const { data, error } = await this.client
      .from("audit_logs")
      .insert({
        org_id: this.orgId,
        incident_id: input.incidentId,
        action_id: input.actionId,
        actor: input.actor,
        event_type: input.eventType,
        message: input.message,
        metadata: input.metadata,
      })
      .select("*")
      .single<AuditRow>();
    if (error) throw new Error(`Could not store audit log: ${error.message}`);
    return rowToAudit(data);
  }

  async touchConnector(id: string): Promise<Connector> {
    const now = new Date().toISOString();
    const { data, error } = await this.client
      .from("connectors")
      .update({ last_seen_at: now, status: "connected" })
      .eq("id", id)
      .eq("org_id", this.orgId)
      .select("*")
      .single<ConnectorRow>();
    if (error) throw new Error(`Could not update connector: ${error.message}`);
    return rowToConnector(data);
  }

  async resetDemo(): Promise<void> {
    for (const table of [
      "audit_logs",
      "proposed_actions",
      "incidents",
      "security_events",
      "connectors",
      "trusted_targets",
    ]) {
      const { error } = await this.client
        .from(table)
        .delete()
        .eq("org_id", this.orgId);
      if (error) throw new Error(`Could not reset ${table}: ${error.message}`);
    }

    const now = new Date().toISOString();
    const connectorResult = await this.client.from("connectors").upsert(
      {
        id: "00000000-0000-4000-8000-000000000101",
        org_id: DEMO_ORG_ID,
        name: "demo-replay",
        source_type: "demo",
        status: "connected",
        mode: "monitor",
        watch_preferences: allWatchPreferences(true),
        last_seen_at: now,
        paired_at: now,
      },
      { onConflict: "id" },
    );
    if (connectorResult.error) {
      throw new Error(`Could not seed connector: ${connectorResult.error.message}`);
    }

    const targets = [
      {
        id: "00000000-0000-4000-8000-000000000201",
        org_id: DEMO_ORG_ID,
        kind: "ip",
        value: "203.0.113.10",
        label: "Acme HQ office IP",
      },
      {
        id: "00000000-0000-4000-8000-000000000202",
        org_id: DEMO_ORG_ID,
        kind: "domain",
        value: "acme-demo.test",
        label: "Acme Demo Shop domain",
      },
      {
        id: "00000000-0000-4000-8000-000000000203",
        org_id: DEMO_ORG_ID,
        kind: "account",
        value: "maya@acme-demo.test",
        label: "IT admin Maya",
      },
    ];
    const targetResult = await this.client
      .from("trusted_targets")
      .upsert(targets, { onConflict: "id" });
    if (targetResult.error) {
      throw new Error(`Could not seed trusted targets: ${targetResult.error.message}`);
    }
  }
}
