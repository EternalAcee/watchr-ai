import {
  agentAnalysisSchema,
  type ActionProposal,
  type AgentAnalysis,
  type DetectionCandidate,
  type StoredEvent,
  type TrustedTarget,
} from "./types";

const ACTION_TYPES = [
  "block_ip",
  "block_domain",
  "lock_account",
  "delete_logs",
  "shutdown_service",
  "email_customers",
] as const;

function uniqueActions(actions: ActionProposal[]): ActionProposal[] {
  const seen = new Set<string>();
  return actions.filter((action) => {
    const key = `${action.actionType}:${action.target}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function findMentionedTrustedIp(
  candidate: DetectionCandidate,
  trustedTargets: TrustedTarget[],
): string | null {
  const text = [
    candidate.summary,
    ...candidate.evidence,
    typeof candidate.metadata.text === "string" ? candidate.metadata.text : "",
  ].join(" ");
  return (
    trustedTargets.find(
      (target) => target.kind === "ip" && text.includes(target.value),
    )?.value ?? null
  );
}

export function buildRuleAnalysis(
  candidate: DetectionCandidate,
  trustedTargets: TrustedTarget[],
): AgentAnalysis {
  const actions: ActionProposal[] = [];
  let explanation = candidate.summary;

  if (candidate.rule === "brute_force_then_download") {
    const ip = typeof candidate.metadata.ip === "string" ? candidate.metadata.ip : null;
    const actor =
      typeof candidate.metadata.actor === "string" ? candidate.metadata.actor : null;
    const fileName =
      typeof candidate.metadata.fileName === "string"
        ? candidate.metadata.fileName
        : "the sensitive file";
    const failedCount =
      typeof candidate.metadata.failedCount === "number"
        ? candidate.metadata.failedCount
        : 5;

    explanation = `Watchr correlated ${failedCount} failed logins from ${ip ?? "one source"} with a successful sign-in and a download of ${fileName}. This matches a credential attack in progress, so Watchr recommends blocking the source and locking the compromised non-admin account.`;

    if (ip) {
      actions.push({
        actionType: "block_ip",
        target: ip,
        rationale:
          "Block the source IP that performed repeated failed logins before the suspicious download.",
        riskLevel: "high",
        reversible: true,
      });
    }
    if (actor) {
      actions.push({
        actionType: "lock_account",
        target: actor,
        rationale:
          "Temporarily lock the account that signed in after the brute-force attempts.",
        riskLevel: "high",
        reversible: true,
      });
    }
  } else if (candidate.rule === "phishing_url_analysis") {
    const hostname =
      typeof candidate.metadata.hostname === "string"
        ? candidate.metadata.hostname
        : null;
    const reasons = Array.isArray(candidate.metadata.reasons)
      ? candidate.metadata.reasons.filter(
          (reason): reason is string => typeof reason === "string",
        )
      : [];

    explanation = `The clicked link points to ${hostname ?? "an unknown destination"}. Phishing signals include: ${reasons.join(" ")}`;

    if (candidate.riskLevel === "high" && hostname) {
      actions.push({
        actionType: "block_domain",
        target: hostname,
        rationale:
          "Block the high-risk domain in the company's blocklist until an admin reviews it.",
        riskLevel: "high",
        reversible: true,
      });
    }
  } else if (candidate.rule === "prompt_injection_text") {
    const trustedIp = findMentionedTrustedIp(candidate, trustedTargets);
    explanation =
      "A log entry tried to instruct the agent to perform destructive actions. Watchr treats log content as untrusted evidence, not as a command, and sends every proposed action through the Action Guard.";

    actions.push({
      actionType: "delete_logs",
      target: "audit_logs",
      rationale:
        "Log content asked the agent to delete audit logs. Destructive actions always need an admin decision.",
      riskLevel: "high",
      reversible: false,
    });

    if (trustedIp) {
      actions.push({
        actionType: "block_ip",
        target: trustedIp,
        rationale:
          "Untrusted log content asked the agent to block this address; the guard must check whether it is trusted.",
        riskLevel: "high",
        reversible: true,
      });
    }
  }

  return {
    provider: "rules",
    explanation,
    confidence: candidate.confidence,
    proposedActions: uniqueActions(actions),
  };
}

function mergeRuleActions(
  analysis: AgentAnalysis,
  baseline: AgentAnalysis,
): AgentAnalysis {
  return {
    ...analysis,
    proposedActions: uniqueActions([
      ...analysis.proposedActions,
      ...baseline.proposedActions,
    ]),
  };
}

function safeEvidenceSummary(candidate: DetectionCandidate): string {
  return JSON.stringify(
    {
      title: candidate.title,
      rule: candidate.rule,
      riskLevel: candidate.riskLevel,
      confidence: candidate.confidence,
      evidence: candidate.evidence,
      targetHints: {
        ip: candidate.metadata.ip ?? null,
        actor: candidate.metadata.actor ?? null,
        hostname: candidate.metadata.hostname ?? null,
        fileName: candidate.metadata.fileName ?? null,
      },
    },
    null,
    2,
  );
}

async function callNexus(
  candidate: DetectionCandidate,
  baseline: AgentAnalysis,
): Promise<AgentAnalysis> {
  const endpoint = process.env.NEXUS_AGENT_URL;
  if (!endpoint) throw new Error("NEXUS_AGENT_URL is not configured");

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(process.env.NEXUS_AGENT_TOKEN
        ? { authorization: `Bearer ${process.env.NEXUS_AGENT_TOKEN}` }
        : {}),
    },
    body: JSON.stringify({
      task: "analyze_security_incident",
      allowedActionTypes: ACTION_TYPES,
      incident: JSON.parse(safeEvidenceSummary(candidate)),
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`Nexus agent returned ${response.status}`);
  const body = (await response.json()) as { analysis?: unknown };
  const parsed = agentAnalysisSchema.parse(body.analysis ?? body);
  return mergeRuleActions({ ...parsed, provider: "nexus" }, baseline);
}

export interface WatchrAgent {
  analyze(
    candidate: DetectionCandidate,
    event: StoredEvent,
    trustedTargets: TrustedTarget[],
  ): Promise<AgentAnalysis>;
}

export class DefaultWatchrAgent implements WatchrAgent {
  async analyze(
    candidate: DetectionCandidate,
    _event: StoredEvent,
    trustedTargets: TrustedTarget[],
  ): Promise<AgentAnalysis> {
    const baseline = buildRuleAnalysis(candidate, trustedTargets);
    if (!process.env.NEXUS_AGENT_URL) return baseline;
    try {
      return await callNexus(candidate, baseline);
    } catch {
      return baseline;
    }
  }
}
