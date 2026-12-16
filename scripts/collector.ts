import { promises as fs } from "node:fs";
import type { SecurityEventInput } from "../src/lib/watchr/types";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

const filePath = arg("file");
const baseUrl = (arg("url") ?? process.env.WATCHR_URL ?? "http://localhost:3000").replace(/\/$/, "");
const token = arg("token") ?? process.env.WATCHR_CONNECTOR_TOKEN ?? "";
const defaultType = arg("type") ?? "log_note";
const source = arg("source") ?? "local-log-file";
const connector = arg("connector") ?? "local-collector";
const once = process.argv.includes("--once");
const intervalMs = Number(arg("interval") ?? "1000");

if (!filePath) {
  console.error(
    "Usage: npm run collector -- --file <path> [--url http://localhost:3000] [--token ...] [--type log_note] [--source auth-log] [--once]",
  );
  process.exit(1);
}

function lineToEvent(line: string): SecurityEventInput {
  const trimmed = line.trim();
  if (!trimmed) throw new Error("Empty line");

  try {
    const parsed = JSON.parse(trimmed) as Partial<SecurityEventInput>;
    if (parsed && typeof parsed.eventType === "string") {
      return {
        connector,
        source,
        ...parsed,
      } as SecurityEventInput;
    }
  } catch {
    // Plain-text log line: wrap it as a log note.
  }

  return {
    connector,
    source,
    eventType: defaultType as SecurityEventInput["eventType"],
    message: trimmed.slice(0, 4000),
    occurredAt: new Date().toISOString(),
    metadata: { collector: "file-tail" },
  };
}

async function sendEvents(events: SecurityEventInput[]) {
  if (events.length === 0) return;
  const response = await fetch(`${baseUrl}/api/events`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ events }),
  });

  if (!response.ok) {
    const body = await response.text();
    console.error(`Watchr returned ${response.status}: ${body}`);
    return;
  }

  console.log(`Sent ${events.length} event(s) to ${baseUrl}/api/events`);
}

async function main() {
  if (!filePath) return;

  if (once) {
    const content = await fs.readFile(filePath, "utf8");
    const events = content
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map(lineToEvent);
    await sendEvents(events);
    return;
  }

  let lastSize = 0;
  try {
    lastSize = (await fs.stat(filePath)).size;
  } catch {
    lastSize = 0;
  }

  console.log(`Watching ${filePath} for new lines. Press Ctrl+C to stop.`);

  setInterval(async () => {
    try {
      const stat = await fs.stat(filePath);
      if (stat.size < lastSize) lastSize = 0;
      if (stat.size === lastSize) return;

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
          .map(lineToEvent);
        await sendEvents(events);
      } finally {
        await handle.close();
      }
    } catch (error) {
      console.error(
        `Collector read failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }, Number.isFinite(intervalMs) && intervalMs >= 250 ? intervalMs : 1000);
}

void main();
