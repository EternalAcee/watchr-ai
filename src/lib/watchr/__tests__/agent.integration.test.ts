import { spawn, type ChildProcess } from "node:child_process";
import { createServer, type ServerResponse } from "node:http";
import { appendFile, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

function sendJson(response: ServerResponse, body: unknown, status = 200) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

async function waitFor(check: () => boolean, timeoutMs = 6000) {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > timeoutMs) throw new Error("Timed out waiting for agent");
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

function stopChild(child: ChildProcess) {
  if (child.exitCode !== null) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      child.kill();
      resolve();
    }, 2000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
    child.kill();
  });
}

describe("Watchr Connect Agent", () => {
  it("pairs with a code, tails a local log, and sends only new real events", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "watchr-agent-"));
    const logFile = path.join(directory, "app.log");
    await writeFile(logFile, "2026-12-17 old line before connection\n", "utf8");

    const received: Array<Record<string, unknown>> = [];
    const server = createServer(async (request, response) => {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(Buffer.from(chunk));
      const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {};
      if (request.url === "/api/connectors/pair") {
        sendJson(response, {
          token: "wtc_agent_test",
          connectorId: "agent-connector",
          connectorName: "My app/server",
          mode: "monitor",
        });
        return;
      }
      if (request.url === "/api/events") {
        const events = Array.isArray(body.events) ? body.events : [];
        received.push(...events);
        sendJson(response, { ok: true, accepted: events.length, ignored: 0 }, 202);
        return;
      }
      if (request.url === "/api/connector/commands") {
        sendJson(response, { ok: true, actions: [] });
        return;
      }
      sendJson(response, { ok: true });
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("No test port");
    const child = spawn(
      process.execPath,
      [
        "public/watchr-connect-agent.mjs",
        "pair",
        "TEST-CODE",
        "--url",
        `http://127.0.0.1:${address.port}`,
        "--dir",
        directory,
      ],
      { cwd: process.cwd(), stdio: ["ignore", "pipe", "pipe"] },
    );
    let output = "";
    let errorOutput = "";
    child.stdout.on("data", (chunk) => {
      output += String(chunk);
    });
    child.stderr.on("data", (chunk) => {
      errorOutput += String(chunk);
    });

    try {
      await waitFor(() => output.includes("Connected."));
      expect(received).toHaveLength(0);
      await appendFile(
        logFile,
        "2026-12-17 failed login user=alice@example.com ip=198.51.100.20\n",
        "utf8",
      );
      await waitFor(() => received.length > 0);
      expect(received[0]).toMatchObject({
        eventType: "login_failed",
        actor: "alice@example.com",
        ip: "198.51.100.20",
      });
      expect(output).toContain("Sent 1 event(s)");
    } catch (error) {
      throw new Error(
        `${error instanceof Error ? error.message : String(error)}\nAgent output:\n${output}\n${errorOutput}`,
      );
    } finally {
      await stopChild(child);
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await rm(directory, { recursive: true, force: true });
    }
  });
});
