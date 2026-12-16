import { createHash, randomBytes } from "node:crypto";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function generateConnectorToken(): string {
  return `wtc_${randomBytes(32).toString("base64url")}`;
}

export function normalizePairingCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function hashPairingCode(value: string): string {
  return sha256Hex(normalizePairingCode(value));
}

export function generatePairingCode(): string {
  const bytes = randomBytes(6);
  let raw = "";
  for (const byte of bytes) {
    raw += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  }
  return `${raw.slice(0, 3)}-${raw.slice(3)}`;
}

export function connectorDownloadCommand(code: string, baseUrl: string): string {
  return `curl -fsSL ${baseUrl}/watchr-connector.mjs -o watchr-connector.mjs && node watchr-connector.mjs pair ${code}`;
}
