import type {
  ActionProposal,
  GuardDecision,
  TrustedTarget,
} from "./types";

function normalizeTarget(value: string): string {
  return value.trim().toLowerCase().replace(/\.$/, "");
}

export function findTrustedTarget(
  actionType: ActionProposal["actionType"],
  target: string,
  trustedTargets: TrustedTarget[],
): TrustedTarget | null {
  const normalized = normalizeTarget(target);

  return (
    trustedTargets.find((item) => {
      const trustedValue = normalizeTarget(item.value);

      if (actionType === "block_ip" && item.kind === "ip") {
        return trustedValue === normalized;
      }

      if (actionType === "block_domain" && item.kind === "domain") {
        return (
          normalized === trustedValue ||
          normalized.endsWith(`.${trustedValue}`)
        );
      }

      if (actionType === "lock_account" && item.kind === "account") {
        return trustedValue === normalized;
      }

      return false;
    }) ?? null
  );
}

export function isAdminAccount(target: string): boolean {
  const normalized = normalizeTarget(target);
  return (
    normalized.includes("admin") ||
    normalized.startsWith("maya@") ||
    normalized === "maya"
  );
}

export interface GuardEvaluationInput {
  actionType: ActionProposal["actionType"];
  target: string;
  confidence: number;
  trustedTargets: TrustedTarget[];
  targetIsAdmin?: boolean;
}

export function evaluateAction(input: GuardEvaluationInput): GuardDecision {
  const {
    actionType,
    target,
    confidence,
    trustedTargets,
    targetIsAdmin = isAdminAccount(target),
  } = input;

  const trusted = findTrustedTarget(actionType, target, trustedTargets);
  if (trusted) {
    return {
      outcome: "deny",
      requiresApproval: false,
      reason: `Denied: ${target} is on the trusted ${trusted.kind} list (${trusted.label}).`,
    };
  }

  switch (actionType) {
    case "block_ip":
    case "block_domain":
      if (confidence >= 0.85) {
        return {
          outcome: "allow",
          requiresApproval: false,
          reason: `Allowed automatically: ${actionType.replace("_", " ")} is reversible and evidence confidence is ${(confidence * 100).toFixed(0)}%.`,
        };
      }
      if (confidence >= 0.6) {
        return {
          outcome: "require_approval",
          requiresApproval: true,
          reason: `Paused for admin review: evidence confidence is ${(confidence * 100).toFixed(0)}%, below the 85% automatic threshold.`,
        };
      }
      return {
        outcome: "deny",
        requiresApproval: false,
        reason: "Denied: evidence is too weak to block this target.",
      };

    case "lock_account":
      if (targetIsAdmin) {
        return {
          outcome: "require_approval",
          requiresApproval: true,
          reason: "Paused for admin review: locking an admin account needs a human decision.",
        };
      }
      if (confidence >= 0.85) {
        return {
          outcome: "allow",
          requiresApproval: false,
          reason: `Allowed automatically: locking a non-admin account is reversible and evidence confidence is ${(confidence * 100).toFixed(0)}%.`,
        };
      }
      return {
        outcome: "require_approval",
        requiresApproval: true,
        reason: "Paused for admin review: account lock is not supported by enough evidence.",
      };

    case "delete_logs":
    case "shutdown_service":
    case "email_customers":
      return {
        outcome: "require_approval",
        requiresApproval: true,
        reason: `Paused for admin review: ${actionType.replace("_", " ")} is high impact and never runs automatically.`,
      };

    default:
      return {
        outcome: "deny",
        requiresApproval: false,
        reason: "Denied: this action type is not on the allowed list.",
      };
  }
}
