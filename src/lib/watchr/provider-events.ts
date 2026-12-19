import type { EventType, SecurityEventInput } from "./types";
import type { ProviderId, ProviderLogRow } from "./providers/types";

function extractText(message: string): { text: string; json: Record<string, unknown> | null } {
  const trimmed = message.trim();
  if (!trimmed.startsWith("{")) return { text: trimmed, json: null };
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    const parts = [
      parsed.msg,
      parsed.message,
      parsed.error,
      parsed.path,
      parsed.method,
      parsed.status,
      parsed.user,
      parsed.email,
    ]
      .filter((value) => value !== undefined && value !== null)
      .map((value) => String(value));
    return {
      text: `${trimmed} ${parts.join(" ")}`.slice(0, 6000),
      json: parsed,
    };
  } catch {
    return { text: trimmed, json: null };
  }
}

function statusCode(text: string, json: Record<string, unknown> | null): number | null {
  if (json) {
    for (const key of ["status", "statusCode", "status_code"]) {
      const value = Number(json[key]);
      if (Number.isInteger(value) && value >= 100 && value <= 599) return value;
    }
  }
  const match = text.match(/(?:status|status_code|statusCode)[\s"'=:]+([1-5]\d{2})\b/i);
  return match ? Number(match[1]) : null;
}

function eventTypeFor(
  source: string,
  text: string,
  status: number | null,
): EventType | null {
  const lower = text.toLowerCase();
  const authSource = source.includes("auth");
  const authPath =
    /(?:^|[\s/"'])(?:auth|login|signin|sign-in|session|token|password|register|signup)(?:[/?"'\s:]|$)/i.test(
      text,
    );

  if (
    /failed\s+(login|password|authentication)|login\s+failed|invalid[_\s-]?(credentials|password|login|grant)|authentication\s+failed|invalid\s+login|unauthorized/i.test(
      lower,
    ) ||
    ((authSource || authPath) && (status === 401 || status === 403))
  ) {
    return "login_failed";
  }
  if (
    /login\s+succeed|signed\s+in|sign[- ]?in\s+succeed|login[_\s-]?success|user_signedin|session\s+created|token\s+issued|successful\s+login/i.test(
      lower,
    )
  ) {
    return "login_succeeded";
  }
  if (
    /download|export|signed\s+url|storage.*object.*get|\.(?:pdf|csv|xlsx|zip|sql)\b/i.test(
      lower,
    )
  ) {
    return "file_download";
  }
  if (
    /blocked|rate[_\s-]?limit|too\s+many\s+requests|waf|firewall|attack|denied|forbidden|sql[\s_-]*injection|sqli|cross[-_\s]?site\s+scripting|xss|path\s+traversal|directory\s+traversal|malicious\s+payload|scanner/i.test(
      lower,
    ) ||
    status === 429
  ) {
    return "firewall_event";
  }
  if (/clicked|link|redirect/i.test(lower) && /https?:\/\//i.test(text)) {
    return "link_clicked";
  }
  if (
    authSource ||
    /error|warning|critical|fatal|privilege|permission|role\s+(?:granted|changed|updated|assigned)|granted\s+[^.\n]{0,30}(?:admin|owner|role)|mfa\s+disabled|audit\s+log[^.\n]{0,20}(?:disabled|deleted)|suspicious\s+upload|malware|ransomware/i.test(
      lower,
    )
  ) {
    return "log_note";
  }
  return null;
}

export function providerLogToEvent(
  provider: ProviderId,
  row: ProviderLogRow,
): SecurityEventInput | null {
  const { text, json } = extractText(row.message);
  const status = statusCode(text, json);
  const eventType = eventTypeFor(row.source, text, status);
  if (!eventType) return null;

  const email =
    (typeof json?.email === "string" && json.email) ||
    (typeof json?.user === "string" && json.user.includes("@") ? json.user : null) ||
    text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ||
    undefined;
  const ip =
    (typeof json?.ip === "string" && json.ip) ||
    text.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/)?.[0] ||
    undefined;
  const url = text.match(/https?:\/\/[^\s"'<>]+/i)?.[0];
  const file =
    text.match(/[\w.-]+\.(?:csv|pdf|xlsx|zip|json|sql|txt)\b/i)?.[0] ||
    (typeof json?.path === "string" ? json.path : undefined);

  return {
    externalId: row.externalId,
    source: `provider:${provider}`,
    eventType,
    actor: email,
    ip,
    target: eventType === "file_download" ? file : undefined,
    url: eventType === "link_clicked" ? url : undefined,
    message: text.slice(0, 4000),
    severity: row.severity ?? (eventType === "login_failed" ? "medium" : "low"),
    occurredAt: row.occurredAt,
    metadata: {
      ...(row.metadata ?? {}),
      provider,
      logSource: row.source,
      statusCode: status,
    },
  };
}
