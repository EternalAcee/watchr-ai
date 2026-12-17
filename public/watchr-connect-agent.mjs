#!/usr/bin/env node
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { connectWatchr } from "./watchr-connect.mjs";

const EVENT_TYPES = new Set([
  "login_failed",
  "login_succeeded",
  "file_download",
  "firewall_event",
  "link_clicked",
  "log_note",
]);
const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  "dist",
  "build",
  "coverage",
  "AppData",
  ".turbo",
]);

function arg(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

export function parseEvent(line, strict = false) {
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
  if (/failed\s+(login|password)|login\s+failed|authentication\s+failed|invalid[_\s-]?credentials/i.test(trimmed)) {
    return { ...base, eventType: "login_failed", message: trimmed.slice(0, 4000) };
  }
  if (/login\s+succeeded|logged\s+in|sign[- ]?in\s+succeeded|login[_\s-]?success/i.test(trimmed)) {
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
  if (/blocked|rate[_\s-]?limit|firewall|too\s+many\s+requests|denied/i.test(trimmed)) {
    return { ...base, eventType: "firewall_event", message: trimmed.slice(0, 4000) };
  }
  if (url && /clicked|link|redirect/i.test(trimmed)) {
    return { ...base, eventType: "link_clicked", url, message: trimmed.slice(0, 4000) };
  }
  if (strict) {
    return /error|warn|fatal|fail|unauthorized|forbidden/i.test(trimmed)
      ? { ...base, eventType: "log_note", message: trimmed.slice(0, 4000) }
      : null;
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
    if (SKIP_DIRS.has(entry.name)) continue;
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

async function findPackageFiles(dir, depth = 0, found = []) {
  if (depth > 3) return found;
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return found;
  }
  for (const entry of entries) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await findPackageFiles(full, depth + 1, found);
    } else if (entry.isFile() && entry.name === "package.json") {
      found.push({ file: full, dir: path.dirname(full), depth });
    }
  }
  return found;
}

function packageManagerFor(projectDir) {
  return fs
    .access(path.join(projectDir, "pnpm-lock.yaml"))
    .then(() => "pnpm")
    .catch(() =>
      fs
        .access(path.join(projectDir, "yarn.lock"))
        .then(() => "yarn")
        .catch(() =>
          fs
            .access(path.join(projectDir, "bun.lockb"))
            .then(() => "bun")
            .catch(() => "npm"),
        ),
    );
}

function frameworkFor(pkg) {
  const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  if (deps.next) return "Next.js";
  if (deps.nuxt) return "Nuxt";
  if (deps.astro) return "Astro";
  if (deps.express) return "Express";
  if (deps.fastify) return "Fastify";
  if (deps["@nestjs/core"]) return "NestJS";
  if (deps.vite) return "Vite";
  return "Node.js";
}

export async function analyzeAppFolder(appDir) {
  const logFiles = (await findLogFiles(appDir)).sort((a, b) => b.mtime - a.mtime);
  const packages = await findPackageFiles(appDir);
  packages.sort((a, b) => a.depth - b.depth);
  for (const candidate of packages) {
    try {
      const pkg = JSON.parse(await fs.readFile(candidate.file, "utf8"));
      const scripts = pkg.scripts ?? {};
      const script = scripts.dev ? "dev" : scripts.start ? "start" : null;
      if (!script) continue;
      return {
        kind: "node",
        projectDir: candidate.dir,
        name: typeof pkg.name === "string" && pkg.name ? pkg.name : path.basename(candidate.dir),
        framework: frameworkFor(pkg),
        script,
        scriptCommand: typeof scripts[script] === "string" ? scripts[script] : "",
        packageManager: await packageManagerFor(candidate.dir),
        logFiles,
      };
    } catch {
      // Try the next package file.
    }
  }
  return { kind: logFiles.length ? "logs" : "unsupported", logFiles };
}

function chooseAppFolder() {
  try {
    if (process.platform === "win32") {
      const script = [
        "Add-Type -AssemblyName System.Windows.Forms;",
        "$dialog = New-Object System.Windows.Forms.FolderBrowserDialog;",
        "$dialog.Description = 'Choose the folder that contains your app';",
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
          'POSIX path of (choose folder with prompt "Choose the folder that contains your app")',
        ],
        { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
      ).trim();
    }
  } catch {
    return "";
  }
  return process.cwd();
}

function commandFor(project) {
  const simpleNode = project.scriptCommand.match(/^node\s+([^\s&|<>]+(?:\s+[^\s&|<>]+)*)$/);
  if (simpleNode) {
    return {
      cmd: process.execPath,
      args: simpleNode[1].split(/\s+/),
      shell: false,
    };
  }
  if (project.packageManager === "pnpm") {
    return { cmd: "pnpm", args: ["run", project.script], shell: process.platform === "win32" };
  }
  if (project.packageManager === "yarn") {
    return { cmd: "yarn", args: [project.script], shell: process.platform === "win32" };
  }
  if (project.packageManager === "bun") {
    return { cmd: "bun", args: ["run", project.script], shell: process.platform === "win32" };
  }
  return { cmd: "npm", args: ["run", project.script], shell: process.platform === "win32" };
}

function killChildTree(child, useShell) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === "win32" && useShell) {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
    });
  } else {
    child.kill("SIGTERM");
  }
}

async function startLocalEventServer(watchr) {
  const secret = randomBytes(18).toString("hex");
  const server = createServer(async (request, response) => {
    if (
      request.method !== "POST" ||
      request.url !== "/event" ||
      request.headers["x-watchr-local-secret"] !== secret
    ) {
      response.writeHead(404);
      response.end();
      return;
    }
    const chunks = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    try {
      const event = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (!event || typeof event.eventType !== "string") throw new Error("Bad event");
      await watchr.sendEvent(event);
      response.writeHead(202, { "content-type": "application/json" });
      response.end('{"ok":true}');
    } catch (error) {
      response.writeHead(400, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: error instanceof Error ? error.message : "Bad event" }));
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Could not start local hook.");
  return {
    url: `http://127.0.0.1:${address.port}/event`,
    secret,
    close: () => server.close(),
  };
}

function attachStream(stream, target, onLine, strict) {
  let pending = "";
  stream.on("data", (chunk) => {
    const text = String(chunk);
    target.write(text);
    pending += text;
    const lines = pending.split(/\r?\n/);
    pending = lines.pop() ?? "";
    for (const line of lines) {
      const event = parseEvent(line, strict);
      if (event) onLine(event);
    }
  });
}

async function startLogTailing(files, watchr) {
  const trackers = new Map();
  for (const file of files) {
    try {
      const stat = await fs.stat(file);
      trackers.set(file, { size: stat.size, pending: "" });
    } catch {
      // Skip unreadable log files.
    }
  }
  const timer = setInterval(async () => {
    for (const file of files) {
      try {
        const tracker = trackers.get(file);
        if (!tracker) continue;
        const stat = await fs.stat(file);
        if (stat.size < tracker.size) {
          tracker.size = 0;
          tracker.pending = "";
        }
        if (stat.size === tracker.size) continue;
        const handle = await fs.open(file, "r");
        try {
          const length = stat.size - tracker.size;
          const buffer = Buffer.alloc(length);
          await handle.read(buffer, 0, length, tracker.size);
          tracker.size = stat.size;
          tracker.pending += buffer.toString("utf8");
          const lines = tracker.pending.split(/\r?\n/);
          tracker.pending = lines.pop() ?? "";
          const events = lines.map((line) => parseEvent(line)).filter(Boolean);
          if (events.length) {
            const result = await watchr.sendEvents(events);
            console.log(`Sent ${events.length} event(s) from ${path.basename(file)}. Accepted: ${result.accepted}.`);
          }
        } finally {
          await handle.close();
        }
      } catch (error) {
        // A missing log file must not stop the agent.
        if (!/ENOENT/.test(error instanceof Error ? error.message : String(error))) {
          console.error("Log watch error:", error instanceof Error ? error.message : error);
        }
      }
    }
  }, 1000);
  return () => clearInterval(timer);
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
      console.error("No folder was selected. Open Watchr Connect again and choose your app folder.");
      process.exit(1);
    }
    appDir = path.resolve(chosen);
  }
  try {
    appDir = await fs.realpath(appDir);
  } catch {
    // Keep the resolved path if realpath is unavailable.
  }

  console.log(`Reading app folder: ${appDir}`);
  const analysis = await analyzeAppFolder(appDir);
  if (analysis.kind === "unsupported") {
    console.error(
      `I scanned ${appDir}, but could not find a Node.js app to start or a log file to watch. Use Connect with AI for this app, or choose its backend folder.`,
    );
    process.exit(1);
  }
  if (analysis.kind === "node") {
    console.log(
      `Found ${analysis.framework} app "${analysis.name}". Watchr will start it and attach automatically.`,
    );
  } else {
    console.log("No Node.js app found. Watching the log files in this folder.");
  }

  process.chdir(analysis.kind === "node" ? analysis.projectDir : appDir);
  console.log("Connecting to Watchr...");
  const watchr = await connectWatchr({
    code,
    baseUrl,
    appName: analysis.kind === "node" ? analysis.name : "Watchr Connect Agent",
    pollIntervalMs: 3000,
  });

  const logPaths = (analysis.logFiles ?? []).map((item) =>
    typeof item === "string" ? item : item.file,
  );
  const stopTailing = await startLogTailing(logPaths, watchr);
  console.log("Connected. Keep this window open. Watchr is now listening to your app.");
  let child = null;
  let hookServer = null;
  let useShell = false;
  let stopping = false;

  async function shutdown(exitCode = 0) {
    if (stopping) return;
    stopping = true;
    stopTailing();
    killChildTree(child, useShell);
    hookServer?.close();
    watchr.stop();
    console.log("\nWatchr Connect stopped.");
    process.exit(exitCode);
  }
  process.on("SIGINT", () => void shutdown(0));
  process.on("SIGTERM", () => void shutdown(0));

  if (analysis.kind === "node") {
    hookServer = await startLocalEventServer(watchr);
    const hookPath = fileURLToPath(new URL("./watchr-node-hook.mjs", import.meta.url));
    const hookImport = pathToFileURL(hookPath).href;
    const command = commandFor(analysis);
    useShell = command.shell;
    const existingOptions = process.env.NODE_OPTIONS?.trim() ?? "";
    const nodeOptions = `${existingOptions} --import=${hookImport}`.trim();
    child = spawn(command.cmd, command.args, {
      cwd: analysis.projectDir,
      env: {
        ...process.env,
        NODE_OPTIONS: nodeOptions,
        WATCHR_LOCAL_HOOK_URL: hookServer.url,
        WATCHR_LOCAL_HOOK_SECRET: hookServer.secret,
      },
      stdio: ["inherit", "pipe", "pipe"],
      shell: command.shell,
    });
    let queue = Promise.resolve();
    const queueEvent = (event) => {
      queue = queue
        .then(() => watchr.sendEvent(event))
        .catch((error) => console.error("Watchr send error:", error instanceof Error ? error.message : error));
    };
    attachStream(child.stdout, process.stdout, queueEvent, true);
    attachStream(child.stderr, process.stderr, queueEvent, true);
    child.on("error", (error) => {
      console.error(`Could not start the app: ${error.message}`);
      void shutdown(1);
    });
    child.on("exit", (exitCode) => {
      if (!stopping) {
        console.log(`The app stopped${exitCode === null ? "" : ` with code ${exitCode}`}.`);
        void shutdown(exitCode ?? 0);
      }
    });
  }
}

const isEntryPoint =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntryPoint) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
