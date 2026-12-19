import { describe, expect, it } from "vitest";
import { providerLogToEvent } from "../provider-events";

describe("provider log normalization", () => {
  it("keeps web-attack evidence as a firewall event", () => {
    const event = providerLogToEvent("firebase", {
      externalId: "web-1",
      occurredAt: "2026-12-18T10:00:00.000Z",
      source: "cloud-armor",
      severity: "high",
      message: "Blocked request: SQL injection payload with UNION SELECT from 203.0.113.45",
    });
    expect(event).toMatchObject({
      eventType: "firewall_event",
      ip: "203.0.113.45",
      severity: "high",
    });
  });

  it("keeps privileged identity changes as log notes", () => {
    const event = providerLogToEvent("firebase", {
      externalId: "admin-1",
      occurredAt: "2026-12-18T10:00:00.000Z",
      source: "identity-audit",
      severity: "medium",
      message: "Contractor account was granted owner role by an external session",
    });
    expect(event).toMatchObject({ eventType: "log_note" });
  });
});
