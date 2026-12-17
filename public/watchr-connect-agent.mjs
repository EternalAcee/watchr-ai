#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { connectWatchr } from "./watchr-connect.mjs";

const EVENT_TYPES = new Set([
  "login_failed",
  "login_succeeded",
  "file_download",
  "firewall_event",
  "link_clicked",
  "log_note",
]);

function arg(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

export function parseEvent(line) {
  const trimmed = line.trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === "object" && typeof parsed.eventType === "string") {
      return EVENT_TYPES.has(parsed.eventType) ? parsed : null;
    }
  } catch {
    // Plain-text log line below.
  }
  const ip = trimmed.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/)?.[0];
  const email = trimmed.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  const file = trimmed.match(/[\w.-]+\.(?:csv|pdf|xlsx|zip|json|sql|txt)\b/i)?.[0];
  const url = trimmed.match(/https?:\/\/[^\s"'<>]+/i)?.[0];
  const base = {
    actor: email,
    ip,
    source: "watchr-connect-agent",
    occurredAt: new Date().toISOString(),
  };
  if (/failed\s+(login|password)|login\s+failed|authentication\s+failed/i.test(trimmed)) {
    return { ...base, eventType: "login_failed", message: trimmed.slice(0, 4000) };
  }
  if (/login\s+succeeded|logged\s+in|sign[- ]?in\s+succeeded/i.test(trimmed)) {
    return { ...base, eventType: "login_succeeded", message: trimmed.slice(0, 4000) };
  }
  if (/download(ed)?\b/i.test(trimmed) && file) {
    return {
      ...base,
      eventType: "file_download",
      target: file,
      message: trimmed.slice(0, 4000),
    };
  }
  if (url) {
    return { ...base, eventType: "link_clicked", url, message: trimmed.slice(0, 4000) };
  }
  return { ...base, eventType: "log_note", message: trimmed.slice(0, 4000) };
}

export async function findLogFiles(dir, depth = 0, found = []) {
  if (depth > 3) return found;
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return found;
  }
  for (const entry of entries) {
    if (["node_modules", ".git", ".next", "AppData"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await findLogFiles(full, depth + 1, found);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".log")) {
      try {
        const stat = await fs.stat(full);
        found.push({ file: full, mtime: stat.mtimeMs, size: stat.size });
      } catch {
        // Skip unreadable files.
      }
    }
  }
  return found;
}

export async function autoDetectLogFile(startDir) {
  const explicit = arg("file");
  if (explicit) return path.resolve(startDir, explicit);
  const candidates = await findLogFiles(startDir);
  candidates.sort((a, b) => {
    const aName = /auth|app|access|error|server|watchr/i.test(path.basename(a.file)) ? 1 : 0;
    const bName = /auth|app|access|error|server|watchr/i.test(path.basename(b.file)) ? 1 : 0;
    if (aName !== bName) return bName - aName;
    return b.mtime - a.mtime;
  });
  return candidates[0]?.file ?? null;
}

function chooseAppFolder() {
  try {
    if (process.platform === "win32") {
      const script = [
        "Add-Type -AssemblyName System.Windows.Forms;",
        "$dialog = New-Object System.Windows.Forms.FolderBrowserDialog;",
        "$dialog.Description = 'Choose the folder that contains your app or server logs';",
        "$dialog.ShowNewFolderButton = $false;",
        "if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {",
        "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8;",
        "Write-Output $dialog.SelectedPath",
        "}",
      ].join(" ");
      return execFileSync("powershell.exe", ["-NoProfile", "-STA", "-Command", script], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
    }
    if (process.platform === "darwin") {
      return execFileSync(
        "osascript",
        [
          "-e",
          'POSIX path of (choose folder with prompt "Choose the folder that contains your app or server logs")',
        ],
        { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
      ).trim();
    }
  } catch {
    return "";
  }
  return process.cwd();
}

async function main() {
  const command = process.argv[2];
  if (command !== "pair" || !process.argv[3]) {
    console.log(
      "Usage: node watchr-connect-agent.mjs pair <PAIRING-CODE> [--url https://watchr-ai.vercel.app] [--dir app-folder] [--choose-folder]",
    );
    process.exit(1);
  }
  const code = process.argv[3];
  const baseUrl = (arg("url") || "https://watchr-ai.vercel.app").replace(/\/$/, "");
  const dirArg = arg("dir");
  let appDir = dirArg ? path.resolve(dirArg) : process.cwd();

  if (process.argv.includes("--choose-folder")) {
    const chosen = chooseAppFolder();
    if (!chosen) {
      console.error("No folder was selected. Open the launcher again and choose your app folder.");
      process.exit(1);
    }
    appDir = path.resolve(chosen);
  }

  const watchFile = await autoDetectLogFile(appDir);
  if (!watchFile) {
    console.error(
      `No .log file was found in ${appDir}. Choose the folder that contains your app or server logs, or use Connect with AI in Watchr.`,
    );
    process.exit(1);
  }

  process.chdir(appDir);
  console.log(`Watching log file: ${watchFile}`);
  console.log("Connecting to Watchr...");
  const watchr = await connectWatchr({
    code,
    baseUrl,
    appName: "Watchr Connect Agent",
    pollIntervalMs: 3000,
  });
  console.log("Connected. Keep this window open. New events will appear in Watchr.");
  console.log("Press Ctrl+C to stop.");

  let lastSize = (await fs.stat(watchFile)).size;
  let pending = "";
  let ticking = false;
  const timer = setInterval(async () => {
    if (ticking) return;
    ticking = true;
    try {
      const stat = await fs.stat(watchFile);
      if (stat.size < lastSize) {
        lastSize = 0;
        pending = "";
      }
      if (stat.size === lastSize) return;
      const handle = await fs.open(watchFile, "r");
      try {
        const length = stat.size - lastSize;
        const buffer = Buffer.alloc(length);
        await handle.read(buffer, 0, length, lastSize);
        lastSize = stat.size;
        pending += buffer.toString("utf8");
        const lines = pending.split(/\r?\n/);
        pending = lines.pop() ?? "";
        const events = lines.map(parseEvent).filter(Boolean);
        if (events.length) {
          const result = await watchr.sendEvents(events);
          console.log(
            `Sent ${events.length} event(s). Accepted: ${result.accepted}, ignored: ${result.ignored ?? 0}.`,
          );
        }
      } finally {
        await handle.close();
      }
    } catch (error) {
      console.error("Agent error:", error instanceof Error ? error.message : error);
    } finally {
      ticking = false;
    }
  }, 1000);

  const shutdown = () => {
    clearInterval(timer);
    watchr.stop();
    console.log("\nWatchr Connect stopped.");
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

const isEntryPoint =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntryPoint) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
