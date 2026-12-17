"use client";

import { useState } from "react";
import {
  Bot,
  Check,
  Copy,
  Download,
  KeyRound,
  Laptop,
  Terminal,
} from "lucide-react";
import {
  buildAiConnectPrompt,
  launcherDownload,
  safeWatchrBaseUrl,
  type ConnectMethod,
} from "@/lib/watchr/connect-flow";
import { WatchrConnectInstructions } from "./watchr-connect-instructions";

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function CopyButton({
  value,
  label,
  prominent = false,
}: {
  value: string;
  label: string;
  prominent?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }}
      className={
        prominent
          ? "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#9ff06b] px-5 text-sm font-semibold text-[#07100d] transition hover:bg-[#b8ff88] sm:w-auto"
          : "inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-white/65 transition hover:text-white"
      }
    >
      {copied ? (
        <Check className="size-4 text-current" aria-hidden />
      ) : (
        <Copy className="size-4" aria-hidden />
      )}
      {copied ? "Copied" : label}
    </button>
  );
}

export function WatchrConnectMethod({
  method,
  connectorId,
  connectorName,
  pairingCode,
  pairingExpiresAt,
  baseUrl,
}: {
  method: ConnectMethod;
  connectorId: string;
  connectorName: string;
  pairingCode: string;
  pairingExpiresAt: string;
  baseUrl: string;
}) {
  const [downloaded, setDownloaded] = useState(false);
  const base = safeWatchrBaseUrl(baseUrl);
  const expires = new Date(pairingExpiresAt);
  const expiresLabel = Number.isNaN(expires.getTime())
    ? ""
    : `Expires ${expires.toISOString().slice(11, 19)} UTC · one-time code`;

  if (method === "developer") {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <Terminal className="size-4 text-[#9ff06b]" aria-hidden />
            Developer setup
          </h2>
          <p className="mt-1 text-sm leading-6 text-white/45">
            Use the SDK directly, or pick a platform snippet below. Real events
            appear automatically once your backend starts sending them.
          </p>
        </div>
        <WatchrConnectInstructions
          connectorId={connectorId}
          connectorName={connectorName}
          pairingCode={pairingCode}
          pairingExpiresAt={pairingExpiresAt}
          baseUrl={base}
        />
      </div>
    );
  }

  if (method === "ai") {
    const prompt = buildAiConnectPrompt({
      connectorName,
      pairingCode,
      baseUrl: base,
    });
    return (
      <div className="space-y-5">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <Bot className="size-4 text-[#9ff06b]" aria-hidden />
            Connect with AI
          </h2>
          <p className="mt-1 text-sm leading-6 text-white/45">
            Copy this prompt into your AI coding assistant. It adds Watchr to your
            app&apos;s backend, sends real security events, and wires your Protect
            actions.
          </p>
        </div>

        <div className="rounded-2xl border border-[#9ff06b]/25 bg-[#9ff06b]/[0.055] p-5 text-center">
          <p className="flex items-center justify-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#b8ff88]">
            <KeyRound className="size-3.5" aria-hidden />
            One-time pairing code
          </p>
          <p className="mt-2 font-mono text-4xl font-semibold tracking-[0.12em] text-white sm:text-5xl">
            {pairingCode}
          </p>
          <p className="mt-2 text-xs text-white/40">{expiresLabel}</p>
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-medium text-white/65">
              Paste this whole prompt into your AI assistant
            </p>
            <CopyButton value={prompt} label="Copy prompt" />
          </div>
          <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-2xl border border-white/8 bg-black/30 p-4 font-sans text-xs leading-6 text-[#c6d4cc]">
            {prompt}
          </pre>
        </div>

        <p className="text-xs leading-5 text-white/35">
          Works for web apps, mobile apps through their backend, and managed
          backends such as Supabase or Firebase. The pairing code is one-time.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
          <Laptop className="size-4 text-[#9ff06b]" aria-hidden />
          Connect automatically
        </h2>
        <p className="mt-1 text-sm leading-6 text-white/45">
          Download the launcher, open it, and choose your app folder. Watchr finds
          the log file and starts sending new events. No terminal typing.
        </p>
      </div>

      <div className="rounded-2xl border border-[#9ff06b]/25 bg-[#9ff06b]/[0.055] p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              const file = launcherDownload("windows", {
                connectorName,
                pairingCode,
                baseUrl: base,
              });
              downloadFile(file.filename, file.content, file.mimeType);
              setDownloaded(true);
            }}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#9ff06b] px-4 text-sm font-semibold text-[#07100d] transition hover:bg-[#b8ff88]"
          >
            <Download className="size-4" aria-hidden />
            Download for Windows
          </button>
          <button
            type="button"
            onClick={() => {
              const file = launcherDownload("mac", {
                connectorName,
                pairingCode,
                baseUrl: base,
              });
              downloadFile(file.filename, file.content, file.mimeType);
              setDownloaded(true);
            }}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-[#9ff06b]/30 bg-[#9ff06b]/10 px-4 text-sm font-semibold text-[#d6ffb7] transition hover:bg-[#9ff06b]/15"
          >
            <Download className="size-4" aria-hidden />
            Download for Mac / Linux
          </button>
        </div>
        <p className="mt-3 text-xs leading-5 text-white/40">
          For apps on a computer or server that write a <code>.log</code> file.
          Node.js is needed once; the launcher tells you if it is missing.
        </p>
      </div>

      {downloaded ? (
        <ol className="grid gap-2 rounded-2xl border border-white/8 bg-black/15 p-4 text-xs leading-5 text-white/55 sm:grid-cols-3">
          <li>
            <span className="font-mono text-[#b8ff88]">1.</span> Open the downloaded
            launcher.
          </li>
          <li>
            <span className="font-mono text-[#b8ff88]">2.</span> Choose the folder
            with your app logs.
          </li>
          <li>
            <span className="font-mono text-[#b8ff88]">3.</span> Leave its window
            open while your app runs.
          </li>
        </ol>
      ) : null}

      <p className="text-xs leading-5 text-white/35">
        On Mac, if the downloaded file is blocked, right-click it and choose{" "}
        <span className="text-white/60">Open</span>. For mobile apps or apps
        without a local log file, use Connect with AI.
      </p>
    </div>
  );
}
