#!/usr/bin/env node
import { promises as fs, existsSync } from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const CONFIG_FILE = ".watchr-connector.json";
const DEFAULT_URL = "https://watchr-ai.vercel.app";

function arg(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

async function ask(question, fallback = "") {
  if (!input.isTTY) return fallback;
  const rl = readline.createInterface({ input, output });
  try {
    const answer = await rl.question(question);
    return answer.trim() || fallback;
  } finally {
    rl.close();
  }
}

function eventFromLine(line, connectorName) {
  const trimmed = line.trim();
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed.eventType === "string") {
      return { connector: connectorName, source: "watchr-connector", ...parsed };
    }
  } catch {
    // Plain-text log line.
  }
  return {
    connector: connectorName,
    source: "watchr-connector",
    eventType: "log_note",
    message: trimmed.slice(0, 4000),
    occurredAt: new Date().toISOString(),
    metadata: { collector: "watchr-connector" },
  };
}

async function postJson(url, body, token) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!response.ok) throw new Error(data.error || `Request failed with ${response.status}`);
  return data;
}

async function getJson(url, token) {
  const response = await fetch(url, {
    headers: { authorization: `Bearer ${token}` },
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) throw new Error(data.error || `Request failed with ${response.status}`);
  return data;
}

async function executeAction(action, config) {
  const blocked = path.resolve(config.blocklistFile || "watchr-blocklist.txt");
  const locked = path.resolve(config.lockedAccountsFile || "watchr-locked-accounts.txt");
  const stamp = new Date().toISOString();
  if (action.actionType === "block_ip" || action.actionType === "block_domain") {
    await fs.appendFile(blocked, `${action.target}\t${stamp}\t${action.actionType}\n`, "utf8");
    console.log(`Blocked ${action.target} (added to ${path.basename(blocked)}).`);
    return;
  }
  if (action.actionType === "lock_account") {
    await fs.appendFile(locked, `${action.target}\t${stamp}\tlock_account\n`, "utf8");
    console.log(`Locked ${action.target} (added to ${path.basename(locked)}).`);
    return;
  }
  throw new Error(`This connector does not execute ${action.actionType} automatically.`);
}

async function runLoop(config) {
  const baseUrl = config.baseUrl.replace(/\/$/, "");
  const filePath = path.resolve(config.watchFile);
  if (!existsSync(filePath)) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, "", "utf8");
    console.log(`Created empty log file: ${filePath}`);
  }
  let lastSize = (await fs.stat(filePath)).size;
  console.log(`Watchr Connector is running for "${config.connectorName}".`);
  console.log(`Watching ${filePath}`);
  console.log("Keep this process running. Press Ctrl+C to stop.");

  let lastCommandPoll = 0;
  setInterval(async () => {
    try {
      const stat = await fs.stat(filePath);
      if (stat.size < lastSize) lastSize = 0;
      if (stat.size > lastSize) {
        const handle = await fs.open(filePath, "r");
        try {
          const length = stat.size - lastSize;
          const buffer = Buffer.alloc(length);
          await handle.read(buffer, 0, length, lastSize);
          lastSize = stat.size;
          const events = buffer
            .toString("utf8")
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line) => eventFromLine(line, config.connectorName));
          if (events.length) {
            const result = await postJson(`${baseUrl}/api/events`, { events }, config.token);
            console.log(`Sent ${events.length} event(s). Accepted: ${result.accepted}, ignored by watch list: ${result.ignored ?? 0}.`);
          }
        } finally {
          await handle.close();
        }
      }

      if (Date.now() - lastCommandPoll > 3000) {
        lastCommandPoll = Date.now();
        const data = await getJson(`${baseUrl}/api/connector/commands`, config.token);
        for (const action of data.actions || []) {
          try {
            await executeAction(action, config);
            await postJson(
              `${baseUrl}/api/connector/commands/${action.id}`,
              { outcome: "delivered" },
              config.token,
            );
          } catch (error) {
            await postJson(
              `${baseUrl}/api/connector/commands/${action.id}`,
              { outcome: "failed", error: error instanceof Error ? error.message : String(error) },
              config.token,
            );
            console.error(`Could not apply ${action.actionType} on ${action.target}:`, error);
          }
        }
      }
    } catch (error) {
      console.error(`Connector loop error: ${error instanceof Error ? error.message : String(error)}`);
    }
  }, 1000);
}

async function pair() {
  const code = process.argv[3];
  if (!code || code.startsWith("--")) {
    console.error("Usage: node watchr-connector.mjs pair <PAIRING-CODE> [--url https://watchr-ai.vercel.app]");
    process.exit(1);
  }
  const baseUrl = (arg("url") || DEFAULT_URL).replace(/\/$/, "");
  console.log("Pairing with Watchr…");
  const result = await postJson(`${baseUrl}/api/connectors/pair`, { code });
  const watchFile =
    arg("file") ||
    (await ask("Path to your app's log file (press Enter for watchr-test.log): ", "watchr-test.log"));
  const config = {
    baseUrl: result.apiBaseUrl || baseUrl,
    connectorId: result.connectorId,
    connectorName: result.connectorName,
    orgId: result.orgId,
    token: result.token,
    mode: result.mode,
    watchFile,
    blocklistFile: arg("blocklist") || "watchr-blocklist.txt",
    lockedAccountsFile: arg("locked") || "watchr-locked-accounts.txt",
  };
  await fs.writeFile(CONFIG_FILE, JSON.stringify(config, null, 2), { encoding: "utf8", mode: 0o600 });
  console.log(`Paired successfully with workspace ${result.orgId}.`);
  console.log(`Saved private connector config to ${path.resolve(CONFIG_FILE)}. Do not share this file.`);
  await runLoop(config);
}

async function runExisting() {
  const config = JSON.parse(await fs.readFile(CONFIG_FILE, "utf8"));
  await runLoop(config);
}

const command = process.argv[2] || "run";
if (command === "pair") {
  pair().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
} else if (command === "run") {
  runExisting().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
} else {
  console.log("Usage: node watchr-connector.mjs pair <PAIRING-CODE> [--file <logfile>] [--url <watchr-url>]");
  console.log("       node watchr-connector.mjs run");
}
