import { spawn, spawnSync, type ChildProcess } from "node:child_process";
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
    if (process.platform === "win32" && child.pid) {
      spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    } else {
      child.kill();
    }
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
      await waitFor(() => received.length > 0 && output.includes("Sent 1 event(s)"));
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
      for (let attempt = 0; attempt < 20; attempt += 1) {
        try {
          await rm(directory, { recursive: true, force: true });
          break;
        } catch {
          await new Promise((resolve) => setTimeout(resolve, 300));
        }
      }
    }
  }, 15000);

  it("reads an app folder, starts a Node app, and captures real HTTP events without a .log file", async () => {
    const directory = await mkdtemp(path.join(process.cwd(), ".watchr-node-app-"));
    await writeFile(
      path.join(directory, "package.json"),
      JSON.stringify({ name: "watchr-test-app", scripts: { start: "node app.mjs" } }),
      "utf8",
    );
    await writeFile(
      path.join(directory, "app.mjs"),
      `import http from "node:http";
const server = http.createServer((req, res) => {
  if (req.url === "/login" && req.method === "POST") {
    res.writeHead(401, { "content-type": "text/plain" });
    res.end("no");
    return;
  }
  if (req.url === "/download/report.csv") {
    res.writeHead(200, { "content-type": "text/csv" });
    res.end("a,b");
    return;
  }
  res.writeHead(200, { "content-type": "text/plain" });
  res.end("ok");
});
server.listen(0, "127.0.0.1", () => {
  console.log("APP_READY " + server.address().port);
});`,
      "utf8",
    );

    const received: Array<Record<string, unknown>> = [];
    const server = createServer(async (request, response) => {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(Buffer.from(chunk));
      const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {};
      if (request.url === "/api/connectors/pair") {
        sendJson(response, {
          token: "wtc_node_test",
          connectorId: "node-connector",
          connectorName: "watchr-test-app",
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
        "NODE-CODE",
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
      await waitFor(() => output.includes("Connected.") && /APP_READY \d+/.test(output), 12000);
      const appPort = Number(output.match(/APP_READY (\d+)/)?.[1]);
      expect(appPort).toBeGreaterThan(0);
      const login = await fetch(`http://127.0.0.1:${appPort}/login`, { method: "POST" });
      expect(login.status).toBe(401);
      await waitFor(
        () => received.some((event) => event.eventType === "login_failed"),
        8000,
      );
      const failed = received.find((event) => event.eventType === "login_failed");
      expect(failed).toMatchObject({
        eventType: "login_failed",
        target: "/login",
        metadata: { statusCode: 401 },
      });

      const download = await fetch(`http://127.0.0.1:${appPort}/download/report.csv`);
      expect(download.status).toBe(200);
      await waitFor(
        () => received.some((event) => event.eventType === "file_download"),
        8000,
      );
      expect(received.find((event) => event.eventType === "file_download")).toMatchObject({
        eventType: "file_download",
        target: "report.csv",
      });
    } catch (error) {
      throw new Error(
        `${error instanceof Error ? error.message : String(error)}\nAgent output:\n${output}\n${errorOutput}`,
      );
    } finally {
      await stopChild(child);
      await new Promise<void>((resolve) => server.close(() => resolve()));
      for (let attempt = 0; attempt < 20; attempt += 1) {
        try {
          await rm(directory, { recursive: true, force: true });
          break;
        } catch {
          await new Promise((resolve) => setTimeout(resolve, 300));
        }
      }
    }
  }, 25000);
});
