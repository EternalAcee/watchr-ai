"use client";

import { useMemo, useState } from "react";
import { Check, Copy, KeyRound, Loader2, Terminal } from "lucide-react";

type Platform = "supabase" | "firebase" | "node" | "advanced";

const platforms: Array<{ id: Platform; label: string }> = [
  { id: "supabase", label: "Supabase" },
  { id: "firebase", label: "Firebase" },
  { id: "node", label: "Node / Next.js" },
  { id: "advanced", label: "Advanced" },
];

function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-white/65 transition hover:text-white"
    >
      {copied ? (
        <Check className="size-3.5 text-[#9ff06b]" aria-hidden />
      ) : (
        <Copy className="size-3.5" aria-hidden />
      )}
      {copied ? "Copied" : label}
    </button>
  );
}

export function WatchrConnectInstructions({
  connectorId,
  connectorName,
  pairingCode,
  pairingExpiresAt,
  baseUrl = "https://watchr-ai.vercel.app",
}: {
  connectorId: string;
  connectorName: string;
  pairingCode: string;
  pairingExpiresAt: string;
  baseUrl?: string;
}) {
  const [platform, setPlatform] = useState<Platform>("supabase");
  const [serverToken, setServerToken] = useState<string | null>(null);
  const [tokenLoading, setTokenLoading] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);

  async function loadServerToken() {
    if (serverToken || tokenLoading) return;
    setTokenLoading(true);
    setTokenError(null);
    try {
      const response = await fetch(`/api/connectors/${connectorId}/token`, { method: "POST" });
      const data = (await response.json()) as { token?: string; error?: string };
      if (!response.ok || !data.token) {
        throw new Error(data.error ?? "Could not create server token");
      }
      setServerToken(data.token);
    } catch (caught) {
      setTokenError(caught instanceof Error ? caught.message : "Could not create server token");
    } finally {
      setTokenLoading(false);
    }
  }

  const snippets = useMemo(() => {
    const nodeInstall = `npm install ${baseUrl}/watchr-connect.tgz`;
    const nodeCode = `import { connectWatchr } from "watchr-connect";

const watchr = await connectWatchr({
  code: "${pairingCode}",
  appName: "${connectorName}",
  baseUrl: "${baseUrl}",
  onAction: async (action) => {
    if (action.actionType === "block_ip") {
      // block action.target in your app
    }
    if (action.actionType === "block_domain") {
      // block action.target in your app
    }
    if (action.actionType === "lock_account") {
      // lock action.target in your app
    }
    return true;
  },
});

// Call inside your login/download handlers:
await watchr.sendEvent({
  eventType: "login_failed",
  actor: "user@example.com",
  ip: "198.51.100.20",
  source: "auth",
});`;

    const supabaseCode = `// supabase/functions/watchr/index.ts
import { connectWatchr } from "${baseUrl}/watchr-connect.mjs";

Deno.serve(async (req) => {
  const watchr = await connectWatchr({
    token: Deno.env.get("WATCHR_CONNECTOR_TOKEN")!,
    baseUrl: "${baseUrl}",
    autoPoll: false,
    onAction: async (action) => {
      // Do the real block/lock in Supabase here.
      // Example: await supabase.from("blocked_ips").upsert({ ip: action.target });
      return true;
    },
  });

  const body = await req.json();
  const events = Array.isArray(body) ? body : [body];
  await watchr.sendEvents(events);
  await watchr.pollOnce();
  return new Response("ok");
});`;

    const firebaseCode = `// functions/index.js
import { onRequest } from "firebase-functions/v2/https";
import { connectWatchr } from "watchr-connect";

export const watchrEvents = onRequest(async (req, res) => {
  const watchr = await connectWatchr({
    token: process.env.WATCHR_CONNECTOR_TOKEN,
    baseUrl: "${baseUrl}",
    autoPoll: false,
    onAction: async (action) => {
      // Update Firestore/Auth here.
      // Example: await db.collection("blocked_ips").doc(action.target).set({ at: Date.now() });
      return true;
    },
  });

  const events = Array.isArray(req.body) ? req.body : [req.body];
  await watchr.sendEvents(events);
  await watchr.pollOnce();
  res.json({ ok: true });
});`;

    const advancedCommand = `curl -fsSL ${baseUrl}/watchr-connector.mjs -o watchr-connector.mjs && node watchr-connector.mjs pair ${pairingCode}`;
    return { nodeInstall, nodeCode, supabaseCode, firebaseCode, advancedCommand };
  }, [baseUrl, connectorName, pairingCode]);

  const expires = new Date(pairingExpiresAt);
  const expiresLabel = Number.isNaN(expires.getTime())
    ? ""
    : `Expires ${expires.toISOString().slice(11, 19)} UTC · one-time`;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#9ff06b]/25 bg-[#9ff06b]/[0.055] p-5 text-center">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#b8ff88]">
          Your pairing code
        </p>
        <p className="mt-2 font-mono text-4xl font-semibold tracking-[0.12em] text-white sm:text-5xl">
          {pairingCode}
        </p>
        <p className="mt-2 text-xs text-white/40">{expiresLabel}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {platforms.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setPlatform(item.id)}
            className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
              platform === item.id
                ? "border-[#9ff06b]/35 bg-[#9ff06b]/10 text-[#b8ff88]"
                : "border-white/8 bg-black/15 text-white/45 hover:text-white/75"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {platform === "node" ? (
        <div className="space-y-3">
          <p className="text-xs leading-5 text-white/45">
            Add Watchr Connect to your backend. It pairs once on startup and keeps
            sending real events. No test event is required.
          </p>
          <div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-medium text-white/65">1. Install the connector</p>
              <CopyButton value={snippets.nodeInstall} />
            </div>
            <pre className="mt-2 overflow-x-auto rounded-xl border border-white/8 bg-black/30 p-3 font-mono text-[11px] leading-6 text-[#c6d4cc]">
              {snippets.nodeInstall}
            </pre>
          </div>
          <div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-medium text-white/65">2. Add to your backend</p>
              <CopyButton value={snippets.nodeCode} />
            </div>
            <pre className="mt-2 max-h-80 overflow-auto rounded-xl border border-white/8 bg-black/30 p-3 font-mono text-[11px] leading-6 text-[#c6d4cc]">
              {snippets.nodeCode}
            </pre>
          </div>
        </div>
      ) : null}

      {platform === "supabase" || platform === "firebase" ? (
        <div className="space-y-3">
          <p className="text-xs leading-5 text-white/45">
            Serverless apps start and stop, so add the server secret below to your
            platform environment, then deploy the function. Keep this secret out of
            mobile apps and public code.
          </p>
          {tokenError ? (
            <p className="rounded-xl border border-red-300/20 bg-red-300/[0.06] px-3 py-2.5 text-xs text-red-100">
              {tokenError}
            </p>
          ) : (
            <div>
              <div className="flex items-center justify-between gap-3">
                <p className="flex items-center gap-1.5 text-xs font-medium text-white/65">
                  <KeyRound className="size-3.5 text-[#9ff06b]" aria-hidden />
                  1. Add this server secret to {platform === "supabase" ? "Supabase" : "Firebase"} environment variables
                </p>
                {serverToken ? (
                  <CopyButton value={`WATCHR_CONNECTOR_TOKEN=${serverToken}`} label="Copy secret" />
                ) : (
                  <button
                    type="button"
                    onClick={() => void loadServerToken()}
                    disabled={tokenLoading}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#9ff06b]/25 bg-[#9ff06b]/10 px-2.5 py-1.5 text-xs text-[#b8ff88] disabled:opacity-50"
                  >
                    {tokenLoading ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
                    Generate server secret
                  </button>
                )}
              </div>
              <pre className="mt-2 overflow-x-auto rounded-xl border border-white/8 bg-black/30 p-3 font-mono text-[11px] leading-6 text-[#c6d4cc]">
                {tokenLoading ? "Generating server token…" : serverToken ? `WATCHR_CONNECTOR_TOKEN=${serverToken}` : "—"}
              </pre>
            </div>
          )}
          <div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-medium text-white/65">
                2. Deploy this {platform === "supabase" ? "Supabase Edge Function" : "Firebase Cloud Function"}
              </p>
              <CopyButton value={platform === "supabase" ? snippets.supabaseCode : snippets.firebaseCode} />
            </div>
            <pre className="mt-2 max-h-80 overflow-auto rounded-xl border border-white/8 bg-black/30 p-3 font-mono text-[11px] leading-6 text-[#c6d4cc]">
              {platform === "supabase" ? snippets.supabaseCode : snippets.firebaseCode}
            </pre>
          </div>
        </div>
      ) : null}

      {platform === "advanced" ? (
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-xs leading-5 text-white/45">
            <Terminal className="size-3.5 text-white/40" aria-hidden />
            Advanced: run Watchr Connect on a server and watch a log file.
          </p>
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-medium text-white/65">Run on the server where the log file lives</p>
            <CopyButton value={snippets.advancedCommand} label="Copy command" />
          </div>
          <pre className="overflow-x-auto rounded-xl border border-white/8 bg-black/30 p-3 font-mono text-[11px] leading-6 text-[#c6d4cc]">
            {snippets.advancedCommand}
          </pre>
          <p className="text-xs leading-5 text-white/35">
            The connector asks for this code, then asks which log file to watch.
          </p>
        </div>
      ) : null}
    </div>
  );
}
