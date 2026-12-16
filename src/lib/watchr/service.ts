import { DefaultWatchrAgent, type WatchrAgent } from "./agent";
import { detectThreats } from "./detection";
import { evaluateAction, isAdminAccount } from "./guard";
import type { WatchrRepository } from "./repository";
import { getScenarioEvents, type ScenarioName } from "./scenarios";
import type {
  ActionProposal,
  ActionStatus,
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
  return !["delete_logs", "shutdown_service", "email_customers"].includes(
    actionType,
  );
}

function actionLabel(actionType: string): string {
  return actionType.replace(/_/g, " ");
}

export interface IngestResult {
  accepted: number;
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
      events,
      incidents,
      actions,
      auditLogs,
      trustedTargets,
      connectors,
    ] = await Promise.all([
      this.repo.getOrganization(),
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

  async ingest(inputs: SecurityEventInput[]): Promise<IngestResult> {
    const trustedTargets = await this.repo.listTrustedTargets();
    let events = await this.repo.listEvents();
    let incidents = await this.repo.listIncidents();

    for (const connector of new Set(inputs.map((input) => input.connector))) {
      await this.repo.touchConnector(connector, "connector");
    }

    const incidentIds: string[] = [];
    const eventIds: string[] = [];

    for (const input of inputs) {
      const event: StoredEvent = await this.repo.insertEvent({
        externalId: input.externalId ?? null,
        connector: input.connector,
        source: input.source,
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

        const analysis = await this.agent.analyze(
          candidate,
          event,
          trustedTargets,
        );

        incident = await this.repo.updateIncident(incident.id, {
          summary: analysis.explanation,
          agentProvider: analysis.provider,
          updatedAt: new Date().toISOString(),
        });
        incidents = incidents.map((item) =>
          item.id === incident.id ? incident : item,
        );

        await this.repo.insertAudit({
          incidentId: incident.id,
          actionId: null,
          actor: `Nexus agent (${analysis.provider})`,
          eventType: "agent.analyzed",
          message: analysis.explanation,
          metadata: {
            provider: analysis.provider,
            confidence: analysis.confidence,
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

          const action = await this.repo.insertAction({
            incidentId: incident.id,
            actionType: proposal.actionType,
            target: proposal.target,
            rationale: proposal.rationale,
            riskLevel: proposal.riskLevel,
            reversible: proposal.reversible ?? defaultReversible(proposal.actionType),
            status,
            requiresApproval: guard.requiresApproval,
            guardReason: guard.reason,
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
        incidents = incidents.map((item) =>
          item.id === incident.id ? incident : item,
        );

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
      accepted: inputs.length,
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

    const now = new Date().toISOString();
    const approved = decision === "approve";
    const action = await this.repo.updateAction(actionId, {
      status: approved ? "approved" : "rejected",
      decidedBy: actor,
      decidedAt: now,
      executedAt: approved ? now : null,
      guardReason: `${existing.guardReason} Admin ${actor} ${approved ? "approved" : "stopped"} this action.`,
    });

    await this.repo.insertAudit({
      incidentId: action.incidentId,
      actionId: action.id,
      actor,
      eventType: approved ? "admin.approved" : "admin.stopped",
      message: approved
        ? `Admin ${actor} approved ${actionLabel(action.actionType)} on ${action.target}. Action executed in the simulated environment.`
        : `Admin ${actor} stopped ${actionLabel(action.actionType)} on ${action.target}.`,
      metadata: { decision, reason: reason ?? null, simulated: true },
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

  async runScenario(name: ScenarioName): Promise<IngestResult> {
    return this.ingest(getScenarioEvents(name));
  }

  async resetDemo(): Promise<void> {
    await this.repo.resetDemo();
  }
}
