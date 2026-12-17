import http from "node:http";
import { promises as fs } from "node:fs";
import { connectWatchr } from "../../packages/watchr-connect/index.mjs";

const port = Number(process.env.PORT || 4310);
const baseUrl = process.env.WATCHR_URL || "https://watchr-ai.vercel.app";
const handledActions = [];

const watchr = await connectWatchr({
  baseUrl,
  code: process.env.WATCHR_CODE,
  token: process.env.WATCHR_CONNECTOR_TOKEN,
  appName: process.env.WATCHR_APP_NAME || "Example Node backend",
  pollIntervalMs: 3000,
  onAction: async (action) => {
    // Replace these with real app logic: block in your firewall/DB, lock in your auth table, etc.
    if (action.actionType === "block_ip" || action.actionType === "block_domain") {
      console.log(`[protect] block ${action.target}`);
    } else if (action.actionType === "lock_account") {
      console.log(`[protect] lock ${action.target}`);
    } else {
      return { success: false, message: `Unsupported action: ${action.actionType}` };
    }
    handledActions.push({ ...action, handledAt: new Date().toISOString() });
    await fs.appendFile(
      "watchr-actions.log",
      `${new Date().toISOString()}\t${action.actionType}\t${action.target}\n`,
      "utf8",
    );
    return true;
  },
});

function send(res, status, body) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/actions") {
      return send(res, 200, { actions: handledActions });
    }
    if (req.method === "POST" && req.url === "/simulate-attack") {
      const ip = "198.51.100.23";
      const actor = "finance@example.test";
      const events = [
        ...Array.from({ length: 6 }, (_, index) => ({
          eventType: "login_failed",
          actor,
          ip,
          source: "auth",
          message: `Failed login ${index + 1}`,
        })),
        {
          eventType: "login_succeeded",
          actor,
          ip,
          source: "auth",
          message: "Suspicious login",
        },
        {
          eventType: "file_download",
          actor,
          ip,
          target: "customers-export.csv",
          source: "files",
          message: "Customer export downloaded",
        },
      ];
      const result = await watchr.sendEvents(events);
      return send(res, 202, { ok: true, result });
    }
    if (req.method === "POST") {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      const body = raw ? JSON.parse(raw) : {};
      if (req.url === "/login-failed") {
        const result = await watchr.sendEvent({ eventType: "login_failed", source: "auth", ...body });
        return send(res, 202, { ok: true, result });
      }
      if (req.url === "/login-succeeded") {
        const result = await watchr.sendEvent({ eventType: "login_succeeded", source: "auth", ...body });
        return send(res, 202, { ok: true, result });
      }
      if (req.url === "/download") {
        const result = await watchr.sendEvent({ eventType: "file_download", source: "files", ...body });
        return send(res, 202, { ok: true, result });
      }
    }
    send(res, 404, { error: "Not found" });
  } catch (error) {
    send(res, 500, { error: error instanceof Error ? error.message : String(error) });
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Example backend listening on http://127.0.0.1:${port}`);
  console.log("POST /simulate-attack to send a credential-attack pattern.");
});
