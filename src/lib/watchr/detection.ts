import type {
  DetectionCandidate,
  RiskLevel,
  StoredEvent,
  TrustedTarget,
} from "./types";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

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

  return candidates;
}
