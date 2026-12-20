import { DefaultWatchrAgent, type WatchrAgent } from "./agent";
import { detectThreats } from "./detection";
import { evaluateAction, isAdminAccount } from "./guard";
import type { WatchrRepository } from "./repository";
import type {
  CreateConnectorInput,
  UpdateConnectorPatch,
} from "./repository";
import { getScenarioEvents, type ScenarioName } from "./scenarios";
import type {
  ActionProposal,
  ActionStatus,
  Connector,
  ConnectorContext,
  DeliveryStatus,
  Incident,
  IncidentStatus,
  ProposedAction,
  SecurityEventInput,
  StoredEvent,
  WatchrState,
} from "./types";

function normalizeOccurredAt(value: string | undefined): string {
  if (value) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
}

function defaultReversible(actionType: ActionProposal["actionType"]): boolean {
  return !["delete_logs", "shutdown_service", "email_customers"].includes(actionType);
}

function actionLabel(actionType: string): string {
  return actionType.replace(/_/g, " ");
}

export function isDeliverableAction(actionType: string): boolean {
  return ["block_ip", "block_domain", "lock_account"].includes(actionType);
}

export function deliveryForAction(
  actionType: string,
  connector: Connector | undefined,
): DeliveryStatus {
  if (connector?.mode === "protect" && isDeliverableAction(actionType)) {
    return "queued";
  }
  return "simulated";
}

export interface IngestResult {
  accepted: number;
  ignored: number;
  incidentsCreated: number;
  incidentIds: string[];
  eventIds: string[];
}

export interface DecisionResult {
  action: ProposedAction;
  incident: Incident | null;
}

export class WatchrService {
  constructor(
    private readonly repo: WatchrRepository,
    private readonly agent: WatchrAgent = new DefaultWatchrAgent(),
  ) {}

  async getState(): Promise<WatchrState> {
    const [
      org,
      members,
      events,
      incidents,
      actions,
      auditLogs,
      trustedTargets,
      connectors,
    ] = await Promise.all([
      this.repo.getOrganization(),
      this.repo.listMembers(),
      this.repo.listEvents(),
      this.repo.listIncidents(),
      this.repo.listActions(),
      this.repo.listAuditLogs(),
      this.repo.listTrustedTargets(),
      this.repo.listConnectors(),
    ]);

    const byNewest = <T extends { createdAt: string }>(items: T[]) =>
      [...items].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );

    return {
      mode: this.repo.mode,
      org,
      members,
      events: [...events].sort(
        (a, b) =>
          new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
      ),
      incidents: byNewest(incidents),
      actions: byNewest(actions),
      auditLogs: byNewest(auditLogs),
      trustedTargets,
      connectors,
      stats: {
        totalEvents: events.length,
        openIncidents: incidents.filter((item) =>
          ["open", "needs_review"].includes(item.status),
        ).length,
        autoActions: actions.filter((item) =>
          ["auto_executed", "approved"].includes(item.status),
        ).length,
        pendingApprovals: actions.filter((item) => item.status === "pending").length,
      },
    };
  }

  async ingest(
    inputs: SecurityEventInput[],
    context?: ConnectorContext,
  ): Promise<IngestResult> {
    const trustedTargets = await this.repo.listTrustedTargets();
    let events = await this.repo.listEvents();
    let incidents = await this.repo.listIncidents();
    let connectors = await this.repo.listConnectors();

    const watchedInputs = context
      ? inputs.filter((input) => context.watchPreferences[input.eventType] !== false)
      : inputs;
    const ignored = inputs.length - watchedInputs.length;

    if (context) {
      await this.repo.touchConnector(context.connectorId);
      connectors = connectors.map((item) =>
        item.id === context.connectorId
          ? { ...item, lastSeenAt: new Date().toISOString(), status: "connected" as const }
          : item,
      );
    } else {
      for (const name of new Set(
        watchedInputs.map((input) => input.connector ?? "manual"),
      )) {
        const connector = connectors.find((item) => item.name === name);
        if (connector) await this.repo.touchConnector(connector.id);
      }
    }

    const incidentIds: string[] = [];
    const eventIds: string[] = [];

    for (const input of watchedInputs) {
      const connectorId = context?.connectorId ?? input.connectorId ?? null;
      const connector = connectors.find((item) => item.id === connectorId);
      const event: StoredEvent = await this.repo.insertEvent({
        connectorId,
        externalId: input.externalId ?? null,
        connector: context?.connectorName ?? input.connector ?? "manual",
        source: input.source ?? "watchr",
        eventType: input.eventType,
        actor: input.actor ?? null,
        ip: input.ip ?? null,
        target: input.target ?? null,
        url: input.url ?? null,
        message: input.message ?? null,
        severity: input.severity ?? null,
        occurredAt: normalizeOccurredAt(input.occurredAt),
        metadata: input.metadata ?? {},
      });
      eventIds.push(event.id);
      events = [event, ...events];

      const candidates = detectThreats(events, event, trustedTargets);

      for (const candidate of candidates) {
        if (incidents.some((item) => item.dedupeKey === candidate.dedupeKey)) {
          continue;
        }

        let incident = await this.repo.insertIncident({
          dedupeKey: candidate.dedupeKey,
          title: candidate.title,
          summary: candidate.summary,
          riskLevel: candidate.riskLevel,
          confidence: candidate.confidence,
          status: "open",
          detectionRule: candidate.rule,
          evidence: candidate.evidence,
          eventIds: candidate.eventIds,
          agentProvider: null,
        });
        incidents = [incident, ...incidents];
        incidentIds.push(incident.id);

        await this.repo.insertAudit({
          incidentId: incident.id,
          actionId: null,
          actor: "Watchr detection engine",
          eventType: "incident.detected",
          message: candidate.summary,
          metadata: {
            rule: candidate.rule,
            confidence: candidate.confidence,
            eventIds: candidate.eventIds,
          },
        });

        const analysis = await this.agent.analyze(candidate, event, trustedTargets);
        incident = await this.repo.updateIncident(incident.id, {
          summary: analysis.explanation,
          agentProvider: analysis.provider,
          updatedAt: new Date().toISOString(),
        });
        incidents = incidents.map((item) => (item.id === incident.id ? incident : item));

        await this.repo.insertAudit({
          incidentId: incident.id,
          actionId: null,
          actor: `Nexus agent (${analysis.provider})`,
          eventType: "agent.analyzed",
          message: analysis.explanation,
          metadata: {
            provider: analysis.provider,
            confidence: analysis.confidence,
            ...(analysis.fallbackReason ? { fallbackReason: analysis.fallbackReason } : {}),
          },
        });

        const createdActions: ProposedAction[] = [];
        for (const proposal of analysis.proposedActions) {
          const guard = evaluateAction({
            actionType: proposal.actionType,
            target: proposal.target,
            confidence: candidate.confidence,
            trustedTargets,
            targetIsAdmin: isAdminAccount(proposal.target),
          });

          const status: ActionStatus =
            guard.outcome === "allow"
              ? "auto_executed"
              : guard.outcome === "require_approval"
                ? "pending"
                : "denied";
          const now = new Date().toISOString();
          const autoHandled = guard.outcome === "allow";
          const deliveryStatus: DeliveryStatus = autoHandled
            ? deliveryForAction(proposal.actionType, connector)
            : "not_applicable";

          const action = await this.repo.insertAction({
            incidentId: incident.id,
            connectorId,
            actionType: proposal.actionType,
            target: proposal.target,
            rationale: proposal.rationale,
            riskLevel: proposal.riskLevel,
            reversible: proposal.reversible ?? defaultReversible(proposal.actionType),
            status,
            requiresApproval: guard.requiresApproval,
            guardReason: guard.reason,
            deliveryStatus,
            deliveredAt: null,
            deliveryError: null,
            decidedBy: autoHandled ? "Watchr Action Guard" : null,
            decidedAt: autoHandled ? now : null,
            executedAt: autoHandled ? now : null,
          });
          createdActions.push(action);

          await this.repo.insertAudit({
            incidentId: incident.id,
            actionId: action.id,
            actor: "Watchr Action Guard",
            eventType: `guard.${guard.outcome}`,
            message: `${actionLabel(action.actionType)} on ${action.target}: ${guard.reason}`,
            metadata: {
              actionType: action.actionType,
              target: action.target,
              outcome: guard.outcome,
              confidence: candidate.confidence,
              deliveryStatus,
            },
          });
        }

        const hasPending = createdActions.some((item) => item.status === "pending");
        const hasExecuted = createdActions.some(
          (item) => item.status === "auto_executed",
        );
        const nextStatus: IncidentStatus = hasPending
          ? "needs_review"
          : hasExecuted
            ? "contained"
            : candidate.riskLevel === "suspicious"
              ? "needs_review"
              : "open";

        incident = await this.repo.updateIncident(incident.id, {
          status: nextStatus,
          updatedAt: new Date().toISOString(),
        });
        incidents = incidents.map((item) => (item.id === incident.id ? incident : item));

        await this.repo.insertAudit({
          incidentId: incident.id,
          actionId: null,
          actor: "Watchr workflow",
          eventType: "incident.updated",
          message: `Incident marked ${nextStatus}.`,
          metadata: { status: nextStatus },
        });
      }
    }

    return {
      accepted: watchedInputs.length,
      ignored,
      incidentsCreated: incidentIds.length,
      incidentIds,
      eventIds,
    };
  }

  async decideAction(
    actionId: string,
    decision: "approve" | "stop",
    actor: string,
    reason?: string,
  ): Promise<DecisionResult> {
    const actions = await this.repo.listActions();
    const existing = actions.find((item) => item.id === actionId);
    if (!existing) throw new Error("Action not found");
    if (existing.status !== "pending") {
      throw new Error("This action is no longer waiting for approval");
    }

    const connectors = await this.repo.listConnectors();
    const connector = connectors.find((item) => item.id === existing.connectorId);
    const now = new Date().toISOString();
    const approved = decision === "approve";
    const deliveryStatus: DeliveryStatus = approved
      ? deliveryForAction(existing.actionType, connector)
      : "not_applicable";

    const action = await this.repo.updateAction(actionId, {
      status: approved ? "approved" : "rejected",
      decidedBy: actor,
      decidedAt: now,
      executedAt: approved ? now : null,
      guardReason: `${existing.guardReason} Admin ${actor} ${approved ? "approved" : "stopped"} this action.`,
      deliveryStatus,
      deliveredAt: null,
      deliveryError: null,
    });

    await this.repo.insertAudit({
      incidentId: action.incidentId,
      actionId: action.id,
      actor,
      eventType: approved ? "admin.approved" : "admin.stopped",
      message: approved
        ? `Admin ${actor} approved ${actionLabel(action.actionType)} on ${action.target}. ${deliveryStatus === "queued" ? "Action queued for the company connector." : "Action recorded in simulated mode."}`
        : `Admin ${actor} stopped ${actionLabel(action.actionType)} on ${action.target}.`,
      metadata: { decision, reason: reason ?? null, deliveryStatus },
    });

    const allActions = await this.repo.listActions();
    const incidentActions = allActions.filter(
      (item) => item.incidentId === action.incidentId,
    );
    const hasPending = incidentActions.some((item) => item.status === "pending");
    const hasExecuted = incidentActions.some((item) =>
      ["auto_executed", "approved"].includes(item.status),
    );
    const nextStatus: IncidentStatus = hasPending
      ? "needs_review"
      : hasExecuted
        ? "contained"
        : "resolved";

    const incident = await this.repo.updateIncident(action.incidentId, {
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    });
    await this.repo.insertAudit({
      incidentId: incident.id,
      actionId: null,
      actor: "Watchr workflow",
      eventType: "incident.updated",
      message: `Incident marked ${nextStatus}.`,
      metadata: { status: nextStatus },
    });
    return { action, incident };
  }

  async queuedActionsForConnector(connectorId: string): Promise<ProposedAction[]> {
    const actions = await this.repo.listActions();
    return actions.filter(
      (item) => item.connectorId === connectorId && item.deliveryStatus === "queued",
    );
  }

  async acknowledgeDelivery(
    actionId: string,
    connectorId: string,
    outcome: "delivered" | "failed",
    error?: string,
  ): Promise<ProposedAction> {
    const actions = await this.repo.listActions();
    const action = actions.find((item) => item.id === actionId);
    if (!action) throw new Error("Action not found");
    if (action.connectorId !== connectorId) throw new Error("Connector mismatch");
    const updated = await this.repo.updateAction(actionId, {
      deliveryStatus: outcome,
      deliveredAt: outcome === "delivered" ? new Date().toISOString() : null,
      deliveryError: outcome === "failed" ? (error ?? "Connector failed to execute") : null,
    });
    await this.repo.insertAudit({
      incidentId: updated.incidentId,
      actionId: updated.id,
      actor: "Watchr Connector",
      eventType: outcome === "delivered" ? "action.delivered" : "action.delivery_failed",
      message:
        outcome === "delivered"
          ? `Connector executed ${actionLabel(updated.actionType)} on ${updated.target}.`
          : `Connector could not execute ${actionLabel(updated.actionType)} on ${updated.target}: ${error ?? "unknown error"}.`,
      metadata: { connectorId, outcome, error: error ?? null },
    });
    return updated;
  }

  async runScenario(name: ScenarioName): Promise<IngestResult> {
    return this.ingest(getScenarioEvents(name));
  }

  async createConnector(input: CreateConnectorInput): Promise<Connector> {
    return this.repo.createConnector(input);
  }

  async updateConnector(id: string, patch: UpdateConnectorPatch): Promise<Connector> {
    return this.repo.updateConnector(id, patch);
  }

  async deleteConnector(id: string): Promise<void> {
    await this.repo.deleteConnector(id);
  }

  async findConnectorByPairingHash(codeHash: string) {
    return this.repo.findConnectorByPairingHash(codeHash);
  }

  async findConnectorByTokenHash(tokenHash: string): Promise<ConnectorContext | null> {
    return this.repo.findConnectorByTokenHash(tokenHash);
  }

  async pairConnector(
    connectorId: string,
    tokenHash: string,
    connectorName: string,
  ): Promise<Connector> {
    const connector = await this.repo.updateConnector(connectorId, {
      tokenHash,
      pairingCodeHash: null,
      pairingExpiresAt: null,
      pairedAt: new Date().toISOString(),
    });
    await this.repo.insertAudit({
      incidentId: null,
      actionId: null,
      actor: "Watchr Connector",
      eventType: "connector.paired",
      message: `${connectorName} paired successfully.`,
      metadata: { connectorId },
    });
    return connector;
  }

  async markConnectorConnected(
    connectorId: string,
    actor: string,
    message: string,
    metadata: Record<string, unknown> = {},
    patch: UpdateConnectorPatch = {},
  ): Promise<Connector> {
    const connector = await this.repo.updateConnector(connectorId, {
      status: "connected",
      pairedAt: new Date().toISOString(),
      pairingCodeHash: null,
      pairingExpiresAt: null,
      ...patch,
    });
    await this.repo.insertAudit({
      incidentId: null,
      actionId: null,
      actor,
      eventType: "connector.connected",
      message,
      metadata: { connectorId, ...metadata },
    });
    return connector;
  }

  async updateOnboardingCompleted(): Promise<void> {
    await this.repo.updateOrganization({ onboardingCompleted: true });
  }

  async updateOrganization(
    patch: Parameters<WatchrRepository["updateOrganization"]>[0],
  ) {
    return this.repo.updateOrganization(patch);
  }

  async deleteWorkspace(): Promise<void> {
    await this.repo.deleteOrganization();
  }

  async recordAudit(input: {
    actor: string;
    eventType: string;
    message: string;
    metadata?: Record<string, unknown>;
  }) {
    return this.repo.insertAudit({
      incidentId: null,
      actionId: null,
      actor: input.actor,
      eventType: input.eventType,
      message: input.message,
      metadata: input.metadata ?? {},
    });
  }

  async updateMember(
    userId: string,
    patch: Parameters<WatchrRepository["updateMember"]>[1],
  ) {
    return this.repo.updateMember(userId, patch);
  }

  async addMember(input: Parameters<WatchrRepository["addMember"]>[0]) {
    return this.repo.addMember(input);
  }

  async removeMember(userId: string): Promise<void> {
    await this.repo.removeMember(userId);
  }

  async addTrustedTarget(
    input: Parameters<WatchrRepository["addTrustedTarget"]>[0],
  ) {
    return this.repo.addTrustedTarget(input);
  }

  async removeTrustedTarget(id: string): Promise<void> {
    await this.repo.removeTrustedTarget(id);
  }

  async resetDemo(): Promise<void> {
    await this.repo.resetDemo();
  }
}
