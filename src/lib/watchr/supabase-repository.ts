import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AuditLog,
  Connector,
  EventSeverity,
  EventType,
  Incident,
  IncidentStatus,
  Organization,
  ProposedAction,
  ActionStatus,
  StoredEvent,
  TrustedTarget,
  TrustedTargetKind,
} from "./types";
import { DEMO_ORG_ID } from "./types";
import type {
  CreateActionInput,
  CreateAuditInput,
  CreateEventInput,
  CreateIncidentInput,
  WatchrRepository,
} from "./repository";

interface OrganizationRow {
  id: string;
  name: string;
}

interface ConnectorRow {
  id: string;
  org_id: string;
  name: string;
  source_type: string;
  status: "connected" | "paused";
  last_seen_at: string | null;
  created_at: string;
}

interface EventRow {
  id: string;
  org_id: string;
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
  action_type: ProposedAction["actionType"];
  target: string;
  rationale: string;
  risk_level: ProposedAction["riskLevel"];
  reversible: boolean;
  status: ActionStatus;
  requires_approval: boolean;
  guard_reason: string;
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

function rowToConnector(row: ConnectorRow): Connector {
  return {
    id: row.id,
    orgId: row.org_id,
    name: row.name,
    sourceType: row.source_type,
    status: row.status,
    lastSeenAt: row.last_seen_at,
    createdAt: row.created_at,
  };
}

function rowToEvent(row: EventRow): StoredEvent {
  return {
    id: row.id,
    orgId: row.org_id,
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
    actionType: row.action_type,
    target: row.target,
    rationale: row.rationale,
    riskLevel: row.risk_level,
    reversible: row.reversible,
    status: row.status,
    requiresApproval: row.requires_approval,
    guardReason: row.guard_reason,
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

  constructor(private readonly client: SupabaseClient) {}

  async getOrganization(): Promise<Organization> {
    const { data, error } = await this.client
      .from("organizations")
      .select("id, name")
      .eq("id", DEMO_ORG_ID)
      .single<OrganizationRow>();
    if (error) throw new Error(`Could not read organization: ${error.message}`);
    return data;
  }

  async listConnectors(): Promise<Connector[]> {
    const { data, error } = await this.client
      .from("connectors")
      .select("*")
      .eq("org_id", DEMO_ORG_ID)
      .order("created_at", { ascending: true })
      .returns<ConnectorRow[]>();
    if (error) throw new Error(`Could not read connectors: ${error.message}`);
    return (data ?? []).map(rowToConnector);
  }

  async listTrustedTargets(): Promise<TrustedTarget[]> {
    const { data, error } = await this.client
      .from("trusted_targets")
      .select("*")
      .eq("org_id", DEMO_ORG_ID)
      .order("created_at", { ascending: true })
      .returns<TrustedTargetRow[]>();
    if (error) throw new Error(`Could not read trusted targets: ${error.message}`);
    return (data ?? []).map(rowToTrustedTarget);
  }

  async listEvents(): Promise<StoredEvent[]> {
    const { data, error } = await this.client
      .from("security_events")
      .select("*")
      .eq("org_id", DEMO_ORG_ID)
      .order("occurred_at", { ascending: false })
      .limit(250)
      .returns<EventRow[]>();
    if (error) throw new Error(`Could not read security events: ${error.message}`);
    return (data ?? []).map(rowToEvent);
  }

  async listIncidents(): Promise<Incident[]> {
    const { data, error } = await this.client
      .from("incidents")
      .select("*")
      .eq("org_id", DEMO_ORG_ID)
      .order("created_at", { ascending: false })
      .limit(100)
      .returns<IncidentRow[]>();
    if (error) throw new Error(`Could not read incidents: ${error.message}`);
    return (data ?? []).map(rowToIncident);
  }

  async listActions(): Promise<ProposedAction[]> {
    const { data, error } = await this.client
      .from("proposed_actions")
      .select("*")
      .eq("org_id", DEMO_ORG_ID)
      .order("created_at", { ascending: false })
      .limit(200)
      .returns<ActionRow[]>();
    if (error) throw new Error(`Could not read proposed actions: ${error.message}`);
    return (data ?? []).map(rowToAction);
  }

  async listAuditLogs(): Promise<AuditLog[]> {
    const { data, error } = await this.client
      .from("audit_logs")
      .select("*")
      .eq("org_id", DEMO_ORG_ID)
      .order("created_at", { ascending: false })
      .limit(250)
      .returns<AuditRow[]>();
    if (error) throw new Error(`Could not read audit logs: ${error.message}`);
    return (data ?? []).map(rowToAudit);
  }

  async insertEvent(input: CreateEventInput): Promise<StoredEvent> {
    const { data, error } = await this.client
      .from("security_events")
      .insert({
        org_id: DEMO_ORG_ID,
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
        org_id: DEMO_ORG_ID,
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
      .select("*")
      .single<IncidentRow>();
    if (error) throw new Error(`Could not update incident: ${error.message}`);
    return rowToIncident(data);
  }

  async insertAction(input: CreateActionInput): Promise<ProposedAction> {
    const { data, error } = await this.client
      .from("proposed_actions")
      .insert({
        org_id: DEMO_ORG_ID,
        incident_id: input.incidentId,
        action_type: input.actionType,
        target: input.target,
        rationale: input.rationale,
        risk_level: input.riskLevel,
        reversible: input.reversible,
        status: input.status,
        requires_approval: input.requiresApproval,
        guard_reason: input.guardReason,
        decided_by: input.decidedBy,
        decided_at: input.decidedAt,
        executed_at: input.executedAt,
      })
      .select("*")
      .single<ActionRow>();
    if (error) throw new Error(`Could not store action: ${error.message}`);
    return rowToAction(data);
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
    const update: Record<string, unknown> = {};
    if (patch.status !== undefined) update.status = patch.status;
    if (patch.decidedBy !== undefined) update.decided_by = patch.decidedBy;
    if (patch.decidedAt !== undefined) update.decided_at = patch.decidedAt;
    if (patch.executedAt !== undefined) update.executed_at = patch.executedAt;
    if (patch.guardReason !== undefined) update.guard_reason = patch.guardReason;

    const { data, error } = await this.client
      .from("proposed_actions")
      .update(update)
      .eq("id", id)
      .select("*")
      .single<ActionRow>();
    if (error) throw new Error(`Could not update action: ${error.message}`);
    return rowToAction(data);
  }

  async insertAudit(input: CreateAuditInput): Promise<AuditLog> {
    const { data, error } = await this.client
      .from("audit_logs")
      .insert({
        org_id: DEMO_ORG_ID,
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

  async touchConnector(name: string, sourceType: string): Promise<Connector> {
    const now = new Date().toISOString();
    const { data, error } = await this.client
      .from("connectors")
      .upsert(
        {
          org_id: DEMO_ORG_ID,
          name,
          source_type: sourceType,
          status: "connected",
          last_seen_at: now,
        },
        { onConflict: "org_id,name" },
      )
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
        .eq("org_id", DEMO_ORG_ID);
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
        last_seen_at: now,
      },
      { onConflict: "org_id,name" },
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
      .upsert(targets, { onConflict: "org_id,kind,value" });
    if (targetResult.error) {
      throw new Error(`Could not seed trusted targets: ${targetResult.error.message}`);
    }
  }
}
