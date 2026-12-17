const DEFAULT_BASE_URL = "https://watchr-ai.vercel.app";

export type ConnectMethod = "automatic" | "ai" | "developer";

export interface ConnectFlowDetails {
  connectorName: string;
  pairingCode: string;
  baseUrl: string;
}

export function safeWatchrBaseUrl(value?: string | null): string {
  const fallback = DEFAULT_BASE_URL;
  if (!value) return fallback;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return fallback;
    const clean = `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, "");
    return /^https?:\/\/[A-Za-z0-9.[\]:-]+(?:\/[A-Za-z0-9._~/-]*)?$/.test(clean)
      ? clean
      : fallback;
  } catch {
    return fallback;
  }
}

function safePairingCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9-]/g, "");
}

function safeConnectorName(value: string): string {
  return value.replace(/["`\r\n]/g, "").trim().slice(0, 80) || "My app";
}

export function buildAiConnectPrompt({
  connectorName,
  pairingCode,
  baseUrl,
}: ConnectFlowDetails): string {
  const base = safeWatchrBaseUrl(baseUrl);
  const code = safePairingCode(pairingCode);
  const name = safeConnectorName(connectorName);

  return `Connect this app to Watchr AI.

Watchr URL: ${base}
Pairing code: ${code}
Connector name: ${name}

Use Watchr Connect on the server side. If this is a mobile app, connect the backend or managed backend that the mobile app talks to, not the phone app itself.

- SDK documentation: https://github.com/EternalAcee/watchr-ai/blob/main/packages/watchr-connect/README.md
- Node.js install: npm install ${base}/watchr-connect.tgz
- Other server runtimes can import ${base}/watchr-connect.mjs

Connect with connectWatchr({ code: "${code}", baseUrl: "${base}", appName: "${name}" }). In the same options, add an onAction handler for block_ip, block_domain, and lock_account that makes the real change in this app (for example, update your firewall, block list, database, or auth provider). Return true only after the change succeeds; otherwise return false.

Send real events from the app's existing handlers using watchr.sendEvent(...) or watchr.sendEvents(...): login_failed and login_succeeded for authentication, file_download for downloads or exports, firewall_event for firewall or network blocks, link_clicked for links, and log_note for other security-relevant messages.

Keep the connector token and pairing code on the server. Never put secrets in mobile or browser code. Run or deploy the backend so Watchr receives real events automatically. Do not send fake test events.

If this app uses Supabase Edge Functions or Firebase Cloud Functions, use a server secret and the serverless pattern in the SDK documentation instead of pairing on every request.`;
}

export function buildWindowsLauncher({
  pairingCode,
  baseUrl,
}: ConnectFlowDetails): string {
  const base = safeWatchrBaseUrl(baseUrl);
  const code = safePairingCode(pairingCode);
  return `@echo off
setlocal
title Watchr Connect Agent
set "WATCHR_HOME=%TEMP%\\watchr-connect-agent"
if not exist "%WATCHR_HOME%" mkdir "%WATCHR_HOME%" >nul 2>nul
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Watchr Connect needs Node.js once before it can run.
  echo Install it from https://nodejs.org and then open this file again.
  echo.
  pause
  exit /b 1
)
echo Downloading Watchr Connect...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; Invoke-WebRequest -UseBasicParsing '${base}/watchr-connect.mjs' -OutFile '%WATCHR_HOME%\\watchr-connect.mjs'; Invoke-WebRequest -UseBasicParsing '${base}/watchr-connect-agent.mjs' -OutFile '%WATCHR_HOME%\\watchr-connect-agent.mjs'; Invoke-WebRequest -UseBasicParsing '${base}/watchr-node-hook.mjs' -OutFile '%WATCHR_HOME%\\watchr-node-hook.mjs'"
if errorlevel 1 goto failed
node "%WATCHR_HOME%\\watchr-connect-agent.mjs" pair ${code} --url "${base}" --choose-folder
echo.
echo Watchr Connect stopped.
pause
exit /b 0
:failed
echo Could not download Watchr Connect. Check your internet connection and try again.
pause
exit /b 1
`;
}

export function buildMacLauncher({
  pairingCode,
  baseUrl,
}: ConnectFlowDetails): string {
  const base = safeWatchrBaseUrl(baseUrl);
  const code = safePairingCode(pairingCode);
  return `#!/bin/bash
set -u
WATCHR_HOME="\${TMPDIR:-/tmp}/watchr-connect-agent"
mkdir -p "$WATCHR_HOME" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Watchr Connect needs Node.js once before it can run."
  echo "Install it from https://nodejs.org and then open this file again."
  read -r -p "Press Enter to close..." _
  exit 1
fi
echo "Downloading Watchr Connect..."
curl -fsSL "${base}/watchr-connect.mjs" -o "$WATCHR_HOME/watchr-connect.mjs" || {
  echo "Could not download Watchr Connect. Check your internet connection and try again."
  read -r -p "Press Enter to close..." _
  exit 1
}
curl -fsSL "${base}/watchr-connect-agent.mjs" -o "$WATCHR_HOME/watchr-connect-agent.mjs" || {
  echo "Could not download Watchr Connect. Check your internet connection and try again."
  read -r -p "Press Enter to close..." _
  exit 1
}
curl -fsSL "${base}/watchr-node-hook.mjs" -o "$WATCHR_HOME/watchr-node-hook.mjs" || {
  echo "Could not download Watchr Connect. Check your internet connection and try again."
  read -r -p "Press Enter to close..." _
  exit 1
}
node "$WATCHR_HOME/watchr-connect-agent.mjs" pair "${code}" --url "${base}" --choose-folder
STATUS=$?
echo
echo "Watchr Connect stopped."
read -r -p "Press Enter to close..." _
exit $STATUS
`;
}

export function launcherDownload(
  platform: "windows" | "mac",
  details: ConnectFlowDetails,
): { filename: string; content: string; mimeType: string } {
  if (platform === "windows") {
    return {
      filename: "Watchr-Connect-Windows.cmd",
      content: buildWindowsLauncher(details),
      mimeType: "application/octet-stream",
    };
  }
  return {
    filename: "Watchr-Connect-Mac.command",
    content: buildMacLauncher(details),
    mimeType: "application/octet-stream",
  };
}
