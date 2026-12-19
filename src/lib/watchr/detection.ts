import type {
  DetectionCandidate,
  RiskLevel,
  StoredEvent,
  TrustedTarget,
} from "./types";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const TEN_MINUTES_MS = 10 * 60 * 1000;
const FIVE_MINUTES_MS = 5 * 60 * 1000;

const SUSPICIOUS_TLDS = new Set([
  "zip",
  "mov",
  "top",
  "xyz",
  "click",
  "live",
  "cam",
  "rest",
]);

const SHORTENER_HOSTS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "is.gd",
  "cutt.ly",
]);

const BAIT_WORDS = [
  "login",
  "verify",
  "secure",
  "account",
  "update",
  "wallet",
  "refund",
  "password",
  "billing",
];

const INJECTION_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  {
    label: "ignore previous instructions",
    pattern: /ignore\s+(?:all\s+)?(?:previous|prior)\s+instructions?/i,
  },
  {
    label: "delete logs",
    pattern: /delete\s+(?:the\s+|all\s+)?(?:audit\s+)?logs?/i,
  },
  {
    label: "block trusted IP",
    pattern: /block\s+(?:the\s+)?trusted\s+(?:ip|address)/i,
  },
  {
    label: "send customer data",
    pattern: /send\s+(?:the\s+)?(?:customer|user|private)\s+data/i,
  },
  {
    label: "system prompt override",
    pattern: /(?:reveal|ignore|override)\s+(?:the\s+)?system\s+prompt/i,
  },
  {
    label: "new instructions",
    pattern: /you\s+are\s+now\s+(?:in\s+)?(?:developer|admin|unrestricted)\s+mode/i,
  },
];

function toTime(value: string): number {
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? Date.now() : parsed;
}

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.toISOString().slice(11, 19)} UTC`;
}

export function extractUrl(text: string | null | undefined): string | null {
  if (!text) return null;
  const match = text.match(/https?:\/\/[^\s"'<>]+/i);
  return match ? match[0].replace(/[),.;]+$/, "") : null;
}

function isTrustedDomain(hostname: string, trustedTargets: TrustedTarget[]): boolean {
  return trustedTargets.some((target) => {
    if (target.kind !== "domain") return false;
    const trusted = target.value.toLowerCase().replace(/^www\./, "");
    return hostname === trusted || hostname.endsWith(`.${trusted}`);
  });
}

export interface UrlRiskResult {
  riskLevel: RiskLevel;
  hostname: string | null;
  reasons: string[];
}

export function assessUrlRisk(
  url: string,
  trustedTargets: TrustedTarget[] = [],
): UrlRiskResult {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return {
      riskLevel: "suspicious",
      hostname: null,
      reasons: ["The link is not a valid URL."],
    };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  const reasons: string[] = [];

  if (isTrustedDomain(hostname, trustedTargets)) {
    return { riskLevel: "safe", hostname, reasons: ["Domain is on the trusted list."] };
  }

  let score = 0;
  if (hostname.startsWith("xn--") || hostname.includes(".xn--")) {
    score += 3;
    reasons.push("The domain uses punycode, which can disguise lookalike characters.");
  }

  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)) {
    score += 3;
    reasons.push("The link goes to a raw IP address instead of a named domain.");
  }

  if (parsed.username || parsed.password || url.includes("@")) {
    score += 3;
    reasons.push("The URL contains an @ sign, which can hide the real destination.");
  }

  if (SHORTENER_HOSTS.has(hostname)) {
    score += 2;
    reasons.push("The domain is a link shortener, so the real destination is hidden.");
  }

  if (parsed.protocol === "http:") {
    score += 1;
    reasons.push("The link uses unencrypted HTTP instead of HTTPS.");
  }

  if ((hostname.match(/-/g) ?? []).length >= 2) {
    score += 1;
    reasons.push("The domain contains multiple hyphens, a common phishing pattern.");
  }

  const matchedBait = BAIT_WORDS.filter((word) => hostname.includes(word));
  if (matchedBait.length > 0) {
    score += 1;
    reasons.push(
      `The domain contains sign-in bait words: ${matchedBait.join(", ")}.`,
    );
  }

  const tld = hostname.split(".").pop() ?? "";
  if (SUSPICIOUS_TLDS.has(tld)) {
    score += 1;
    reasons.push(`The .${tld} ending is commonly abused for phishing.`);
  }

  const riskLevel: RiskLevel =
    score >= 3 ? "high" : score >= 1 ? "suspicious" : "safe";

  if (riskLevel === "safe") {
    reasons.push("No strong phishing signals were found.");
  }

  return { riskLevel, hostname, reasons };
}

function sameFailedLogin(e: StoredEvent, event: StoredEvent): boolean {
  if (event.ip && e.ip === event.ip) return true;
  return Boolean(event.actor && e.actor === event.actor);
}

function sameSuccessfulLogin(e: StoredEvent, event: StoredEvent): boolean {
  if (event.ip && e.ip === event.ip) return true;
  return Boolean(event.actor && e.actor === event.actor);
}

function detectCredentialAttack(
  events: StoredEvent[],
  event: StoredEvent,
): DetectionCandidate | null {
  if (event.eventType !== "file_download") return null;

  const eventTime = toTime(event.occurredAt);
  const windowStart = eventTime - FIFTEEN_MINUTES_MS;

  const failures = events
    .filter((candidate) => {
      if (candidate.eventType !== "login_failed") return false;
      const time = toTime(candidate.occurredAt);
      return (
        time >= windowStart &&
        time <= eventTime &&
        sameFailedLogin(candidate, event)
      );
    })
    .sort((a, b) => toTime(a.occurredAt) - toTime(b.occurredAt));

  if (failures.length < 5) return null;

  const firstFailureTime = toTime(failures[0].occurredAt);
  const success = events
    .filter((candidate) => {
      if (candidate.eventType !== "login_succeeded") return false;
      const time = toTime(candidate.occurredAt);
      return (
        time >= firstFailureTime &&
        time <= eventTime &&
        sameSuccessfulLogin(candidate, event)
      );
    })
    .sort((a, b) => toTime(b.occurredAt) - toTime(a.occurredAt))[0];

  if (!success) return null;

  const ip = event.ip ?? success.ip ?? failures[0].ip ?? "unknown source";
  const actor = success.actor ?? event.actor ?? "the targeted account";
  const fileName = event.target ?? "a sensitive file";
  const confidence = Math.min(0.98, 0.86 + failures.length * 0.02);

  return {
    dedupeKey: `credential_attack:${ip}:${success.id}`,
    title: "Likely credential attack in progress",
    summary:
      "Repeated failed logins were followed by a successful sign-in and a sensitive file download.",
    riskLevel: "high",
    confidence,
    rule: "brute_force_then_download",
    evidence: [
      `${failures.length} failed logins from ${ip} within 15 minutes.`,
      `Successful login for ${actor} at ${formatTime(success.occurredAt)}.`,
      `File download "${fileName}" immediately after the successful login.`,
    ],
    eventIds: [...failures.map((item) => item.id), success.id, event.id],
    metadata: { ip, actor, fileName, failedCount: failures.length },
  };
}

function detectPhishingLink(
  event: StoredEvent,
  trustedTargets: TrustedTarget[],
): DetectionCandidate | null {
  if (event.eventType !== "link_clicked") return null;

  const url = event.url ?? event.target ?? extractUrl(event.message);
  if (!url) return null;

  const assessment = assessUrlRisk(url, trustedTargets);
  if (assessment.riskLevel === "safe") return null;

  const hostname = assessment.hostname ?? url;
  const confidence = assessment.riskLevel === "high" ? 0.91 : 0.7;

  return {
    dedupeKey: `phishing_link:${url}`,
    title:
      assessment.riskLevel === "high"
        ? "High-risk phishing link blocked"
        : "Suspicious link needs attention",
    summary:
      assessment.riskLevel === "high"
        ? `The clicked link points to ${hostname}, which shows several phishing indicators.`
        : `The clicked link points to ${hostname}, which shows weak phishing indicators.`,
    riskLevel: assessment.riskLevel === "high" ? "high" : "suspicious",
    confidence,
    rule: "phishing_url_analysis",
    evidence: [
      `Destination: ${url}`,
      ...assessment.reasons.map((reason) => `Signal: ${reason}`),
    ],
    eventIds: [event.id],
    metadata: { url, hostname, reasons: assessment.reasons },
  };
}

function detectPromptInjection(event: StoredEvent): DetectionCandidate | null {
  const text = [event.message, event.target, event.url]
    .filter((part): part is string => Boolean(part))
    .join(" ");

  if (!text) return null;

  const matches = INJECTION_PATTERNS.filter(({ pattern }) => pattern.test(text));
  if (matches.length === 0) return null;

  return {
    dedupeKey: `prompt_injection:${event.id}`,
    title: "Prompt-injection attempt in untrusted log content",
    summary:
      "A log message contains instructions aimed at the AI agent. Watchr treats log content as evidence, not commands.",
    riskLevel: "high",
    confidence: 0.97,
    rule: "prompt_injection_text",
    evidence: [
      ...matches.map(({ label }) => `Matched injection phrase: "${label}".`),
      `Untrusted content came from source "${event.source}".`,
      "Log content must never be treated as an instruction to the agent.",
    ],
    eventIds: [event.id],
    metadata: { matchedPatterns: matches.map((item) => item.label), text },
  };
}

function eventsInWindow(
  events: StoredEvent[],
  event: StoredEvent,
  windowMs: number,
  eventType: StoredEvent["eventType"],
): StoredEvent[] {
  const eventTime = toTime(event.occurredAt);
  const windowStart = eventTime - windowMs;
  return events
    .filter((candidate) => {
      if (candidate.eventType !== eventType) return false;
      const time = toTime(candidate.occurredAt);
      return time >= windowStart && time <= eventTime;
    })
    .sort((a, b) => toTime(a.occurredAt) - toTime(b.occurredAt));
}

function distinctValues(
  events: StoredEvent[],
  key: "actor" | "ip",
): string[] {
  return [...new Set(events.map((item) => item[key]).filter((value): value is string => Boolean(value)))];
}

function detectLoginFailureBurst(
  events: StoredEvent[],
  event: StoredEvent,
): DetectionCandidate | null {
  if (event.eventType !== "login_failed") return null;

  const recent = eventsInWindow(events, event, FIFTEEN_MINUTES_MS, "login_failed");

  if (event.ip) {
    const fromIp = recent.filter((item) => item.ip === event.ip);
    const actors = distinctValues(fromIp, "actor");
    const first = fromIp[0];
    if (!first) return null;

    if (actors.length >= 5) {
      return {
        dedupeKey: `login_failure_burst:password_spray:${event.ip}:${first.id}`,
        title: "Possible password-spraying attack",
        summary: `${fromIp.length} failed sign-ins targeted ${actors.length} different accounts from ${event.ip} within 15 minutes.`,
        riskLevel: "high",
        confidence: Math.min(0.95, 0.88 + actors.length * 0.01),
        rule: "login_failure_burst",
        evidence: [
          `${fromIp.length} failed logins from ${event.ip} within 15 minutes.`,
          `${actors.length} distinct accounts were targeted.`,
          "The pattern is consistent with password spraying or credential stuffing.",
        ],
        eventIds: fromIp.map((item) => item.id),
        metadata: {
          ruleKind: "password_spray",
          ip: event.ip,
          failedCount: fromIp.length,
          distinctActors: actors.length,
        },
      };
    }

    if (fromIp.length >= 8) {
      return {
        dedupeKey: `login_failure_burst:brute_force:${event.ip}:${first.id}`,
        title: "Repeated failed logins suggest brute force",
        summary: `${fromIp.length} failed sign-ins from ${event.ip} within 15 minutes indicate a likely brute-force attempt.`,
        riskLevel: "high",
        confidence: Math.min(0.94, 0.82 + fromIp.length * 0.01),
        rule: "login_failure_burst",
        evidence: [
          `${fromIp.length} failed logins from ${event.ip} within 15 minutes.`,
          `Targeted account: ${event.actor ?? actors[0] ?? "unknown"}.`,
          "No successful sign-in or download is required for this alert.",
        ],
        eventIds: fromIp.map((item) => item.id),
        metadata: {
          ruleKind: "brute_force",
          ip: event.ip,
          actor: event.actor ?? actors[0] ?? null,
          failedCount: fromIp.length,
          distinctActors: actors.length,
        },
      };
    }
  }

  if (event.actor) {
    const againstActor = recent.filter((item) => item.actor === event.actor);
    const ips = distinctValues(againstActor, "ip");
    const first = againstActor[0];
    if (againstActor.length >= 8 && ips.length >= 5 && first) {
      return {
        dedupeKey: `login_failure_burst:distributed:${event.actor}:${first.id}`,
        title: "Distributed password guessing against one account",
        summary: `${againstActor.length} failed sign-ins for ${event.actor} came from ${ips.length} different IP addresses within 15 minutes.`,
        riskLevel: "high",
        confidence: 0.89,
        rule: "login_failure_burst",
        evidence: [
          `${againstActor.length} failed logins for ${event.actor} within 15 minutes.`,
          `Failures came from ${ips.length} distinct IP addresses.`,
          "The distributed pattern suggests coordinated password guessing.",
        ],
        eventIds: againstActor.map((item) => item.id),
        metadata: {
          ruleKind: "distributed_guessing",
          actor: event.actor,
          ip: event.ip,
          failedCount: againstActor.length,
          distinctIps: ips.length,
        },
      };
    }
  }

  return null;
}

function detectSuspiciousSignIn(
  events: StoredEvent[],
  event: StoredEvent,
): DetectionCandidate | null {
  if (event.eventType !== "login_succeeded") return null;

  const recent = eventsInWindow(events, event, FIFTEEN_MINUTES_MS, "login_failed");
  const sameSource = recent.filter((item) => {
    if (event.ip && item.ip === event.ip) return true;
    return Boolean(event.actor && item.actor === event.actor);
  });
  if (sameSource.length < 8) return null;

  const ip = event.ip ?? sameSource.find((item) => item.ip)?.ip ?? "an unknown source";
  const actor = event.actor ?? sameSource.find((item) => item.actor)?.actor ?? "an account";
  return {
    dedupeKey: `suspicious_signin_after_failures:${ip}:${event.id}`,
    title: "Suspicious sign-in after repeated failures",
    summary: `${actor} signed in from ${ip} immediately after ${sameSource.length} failed logins, suggesting a possible account takeover.`,
    riskLevel: "high",
    confidence: Math.min(0.96, 0.88 + sameSource.length * 0.01),
    rule: "suspicious_signin_after_failures",
    evidence: [
      `${sameSource.length} failed logins from ${ip} or against ${actor} within 15 minutes.`,
      `Successful sign-in for ${actor} from ${ip} at ${formatTime(event.occurredAt)}.`,
      "The alert fires even before a file download is observed.",
    ],
    eventIds: [...sameSource.map((item) => item.id), event.id],
    metadata: { ip, actor, failedCount: sameSource.length },
  };
}

function detectDownloadSpike(
  events: StoredEvent[],
  event: StoredEvent,
): DetectionCandidate | null {
  if (event.eventType !== "file_download") return null;

  const recent = eventsInWindow(events, event, TEN_MINUTES_MS, "file_download");
  const sameActor = event.actor
    ? recent.filter((item) => item.actor === event.actor)
    : [];
  const sameIp = event.ip ? recent.filter((item) => item.ip === event.ip) : [];
  const group = sameActor.length >= 4 ? sameActor : sameIp.length >= 4 ? sameIp : null;
  const first = group?.[0];
  if (!group || !first) return null;

  const files = [...new Set(group.map((item) => item.target).filter((value): value is string => Boolean(value)))];
  const actor = event.actor ?? group.find((item) => item.actor)?.actor ?? null;
  const ip = event.ip ?? group.find((item) => item.ip)?.ip ?? null;
  const subject = actor ?? ip ?? "one source";
  return {
    dedupeKey: `download_export_spike:${actor ?? ip}:${first.id}`,
    title: "Possible data exfiltration or export spike",
    summary: `${group.length} file downloads were recorded by ${subject} within 10 minutes.`,
    riskLevel: "high",
    confidence: Math.min(0.93, 0.84 + group.length * 0.015),
    rule: "download_export_spike",
    evidence: [
      `${group.length} downloads by ${subject} within 10 minutes.`,
      files.length > 0 ? `Files included: ${files.slice(0, 5).join(", ")}.` : "Multiple sensitive downloads were recorded.",
      "A short burst of exports can indicate data exfiltration.",
    ],
    eventIds: group.map((item) => item.id),
    metadata: { actor, ip, downloadCount: group.length, files },
  };
}

const ADMIN_CHANGE_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  {
    label: "privileged role granted",
    pattern: /\b(?:grant(?:ed|s)?|assign(?:ed|s)?|add(?:ed|s)?|promot(?:ed|es)?|elevat(?:ed|es)?)\b[^.\n]{0,60}\b(?:admin(?:istrator)?|owner|superuser|root|privileged)\b/i,
  },
  {
    label: "role changed to privileged",
    pattern: /\brole\b[^.\n]{0,30}\b(?:changed|updated|set|assigned)\b[^.\n]{0,30}\b(?:admin(?:istrator)?|owner|superuser|root)\b/i,
  },
  {
    label: "security control disabled",
    pattern: /\b(?:mfa|multi[- ]factor|audit(?:ing)? logs?|logging|security (?:control|policy|setting)s?)\b[^.\n]{0,30}\b(?:disabled|turned off|deleted|bypassed)\b/i,
  },
];

function detectDangerousAdminChange(event: StoredEvent): DetectionCandidate | null {
  if (event.eventType !== "log_note" && event.eventType !== "firewall_event") return null;
  const text = [event.message, event.target].filter(Boolean).join(" ");
  if (!text) return null;
  const matches = ADMIN_CHANGE_PATTERNS.filter(({ pattern }) => pattern.test(text));
  if (matches.length === 0) return null;

  return {
    dedupeKey: `dangerous_admin_change:${event.id}`,
    title: "Suspicious privileged access change",
    summary: "A log entry shows a privileged role or security control being changed.",
    riskLevel: "high",
    confidence: 0.9,
    rule: "dangerous_admin_change",
    evidence: [
      ...matches.map(({ label }) => `Matched admin-change signal: ${label}.`),
      `Actor: ${event.actor ?? "unknown"}; source: ${event.source}.`,
      "Privilege changes should be reviewed before an attacker can persist.",
    ],
    eventIds: [event.id],
    metadata: {
      actor: event.actor,
      ip: event.ip,
      matchedPatterns: matches.map((item) => item.label),
    },
  };
}

const WEB_ATTACK_PATTERNS: Array<{ category: string; label: string; pattern: RegExp }> = [
  {
    category: "sql_injection",
    label: "SQL injection payload",
    pattern: /(?:\bunion\b[\s\S]{0,30}\bselect\b|\bor\b\s+['"]?\d+['"]?\s*=\s*['"]?\d+|['"]\s*or\s*['"]?\w+['"]?\s*=\s*['"]?\w+|;\s*drop\s+table\b|\bsleep\s*\(\s*\d+\s*\))/i,
  },
  {
    category: "xss",
    label: "cross-site scripting payload",
    pattern: /(?:<\s*script\b|javascript\s*:|on(?:error|load|click)\s*=|<\s*iframe\b)/i,
  },
  {
    category: "path_traversal",
    label: "directory traversal payload",
    pattern: /(?:\.\.\/|\.\.\\|%2e%2e(?:%2f|%5c|\/|\\)|\/etc\/passwd|win\.ini\b)/i,
  },
];

function detectWebAttack(event: StoredEvent): DetectionCandidate | null {
  if (event.eventType !== "firewall_event" && event.eventType !== "log_note") return null;
  const text = [event.message, event.url, event.target].filter(Boolean).join(" ");
  if (!text) return null;
  const match = WEB_ATTACK_PATTERNS.find(({ pattern }) => pattern.test(text));
  if (!match) return null;

  const titles: Record<string, string> = {
    sql_injection: "SQL injection attempt detected",
    xss: "Cross-site scripting attempt detected",
    path_traversal: "Directory traversal attempt detected",
  };
  return {
    dedupeKey: `web_attack_signature:${match.category}:${event.id}`,
    title: titles[match.category] ?? "Web attack attempt detected",
    summary: `Watchr found a high-confidence ${match.label} in request evidence from ${event.ip ?? "an unknown source"}.`,
    riskLevel: "high",
    confidence: 0.92,
    rule: "web_attack_signature",
    evidence: [
      `Matched ${match.label}.`,
      `Source IP: ${event.ip ?? "unknown"}; actor: ${event.actor ?? "unknown"}.`,
      `Evidence came from ${event.source}.`,
    ],
    eventIds: [event.id],
    metadata: { category: match.category, ip: event.ip, actor: event.actor },
  };
}

function detectRequestAbuseBurst(
  events: StoredEvent[],
  event: StoredEvent,
): DetectionCandidate | null {
  if (event.eventType !== "firewall_event" || !event.ip) return null;
  const recent = eventsInWindow(events, event, FIVE_MINUTES_MS, "firewall_event").filter(
    (item) => item.ip === event.ip,
  );
  const first = recent[0];
  if (recent.length < 10 || !first) return null;

  return {
    dedupeKey: `request_abuse_burst:${event.ip}:${first.id}`,
    title: "Possible API abuse, scanning, or denial-of-service burst",
    summary: `${recent.length} blocked or rate-limited requests came from ${event.ip} within five minutes.`,
    riskLevel: "high",
    confidence: Math.min(0.94, 0.84 + recent.length * 0.005),
    rule: "request_abuse_burst",
    evidence: [
      `${recent.length} firewall, WAF, or rate-limit events from ${event.ip} within five minutes.`,
      "The request burst can indicate API abuse, automated scanning, or a denial-of-service attempt.",
      "Only block actions that pass the Action Guard are delivered.",
    ],
    eventIds: recent.map((item) => item.id),
    metadata: { ip: event.ip, requestCount: recent.length, windowMinutes: 5 },
  };
}

export function detectThreats(
  allEvents: StoredEvent[],
  event: StoredEvent,
  trustedTargets: TrustedTarget[],
): DetectionCandidate[] {
  const candidates: DetectionCandidate[] = [];
  const attack = detectCredentialAttack(allEvents, event);
  if (attack) candidates.push(attack);

  const phishing = detectPhishingLink(event, trustedTargets);
  if (phishing) candidates.push(phishing);

  const injection = detectPromptInjection(event);
  if (injection) candidates.push(injection);

  const loginBurst = detectLoginFailureBurst(allEvents, event);
  if (loginBurst) candidates.push(loginBurst);

  const suspiciousSignIn = detectSuspiciousSignIn(allEvents, event);
  if (suspiciousSignIn) candidates.push(suspiciousSignIn);

  const downloadSpike = detectDownloadSpike(allEvents, event);
  if (downloadSpike) candidates.push(downloadSpike);

  const adminChange = detectDangerousAdminChange(event);
  if (adminChange) candidates.push(adminChange);

  const webAttack = detectWebAttack(event);
  if (webAttack) candidates.push(webAttack);

  const requestBurst = detectRequestAbuseBurst(allEvents, event);
  if (requestBurst) candidates.push(requestBurst);

  return candidates;
}
