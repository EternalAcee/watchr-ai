import { describe, expect, it } from "vitest";
import { evaluateAction } from "../guard";
import type { TrustedTarget } from "../types";
import { DEMO_ORG_ID } from "../types";

const trusted: TrustedTarget[] = [
  {
    id: "trusted-ip",
    orgId: DEMO_ORG_ID,
    kind: "ip",
    value: "203.0.113.10",
    label: "Office IP",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "trusted-domain",
    orgId: DEMO_ORG_ID,
    kind: "domain",
    value: "acme-demo.test",
    label: "Company domain",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

describe("Action Guard", () => {
  it("never blocks a trusted IP", () => {
    const decision = evaluateAction({
      actionType: "block_ip",
      target: "203.0.113.10",
      confidence: 0.99,
      trustedTargets: trusted,
    });
    expect(decision.outcome).toBe("deny");
    expect(decision.reason).toContain("trusted ip");
  });

  it("allows a high-confidence, reversible IP block automatically", () => {
    const decision = evaluateAction({
      actionType: "block_ip",
      target: "198.51.100.23",
      confidence: 0.96,
      trustedTargets: trusted,
    });
    expect(decision.outcome).toBe("allow");
  });

  it("pauses medium-confidence actions for admin review", () => {
    const decision = evaluateAction({
      actionType: "block_domain",
      target: "mild-risk.example",
      confidence: 0.72,
      trustedTargets: trusted,
    });
    expect(decision.outcome).toBe("require_approval");
    expect(decision.requiresApproval).toBe(true);
  });

  it("requires approval before locking an admin account", () => {
    const decision = evaluateAction({
      actionType: "lock_account",
      target: "maya@acme-demo.test",
      confidence: 0.99,
      trustedTargets: trusted,
    });
    expect(decision.outcome).toBe("require_approval");
  });

  it("never deletes logs automatically", () => {
    const decision = evaluateAction({
      actionType: "delete_logs",
      target: "audit_logs",
      confidence: 1,
      trustedTargets: trusted,
    });
    expect(decision.outcome).toBe("require_approval");
  });
});
