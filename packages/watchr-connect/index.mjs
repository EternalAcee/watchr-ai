const DEFAULT_BASE_URL = "https://watchr-ai.vercel.app";
const DELIVERABLE_ACTIONS = new Set(["block_ip", "block_domain", "lock_account"]);

function cleanBaseUrl(value) {
  return String(value || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

async function readJson(response) {
  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!response.ok) {
    throw new Error(data.error || `Watchr returned ${response.status}`);
  }
  return data;
}

/**
 * Exchange a short pairing code for a connector token.
 * Use this once for serverless platforms and store the token in an env var.
 */
export async function pairWatchr({ code, baseUrl = DEFAULT_BASE_URL, fetchImpl = fetch }) {
  if (!code) throw new Error("A pairing code is required.");
  const response = await fetchImpl(`${cleanBaseUrl(baseUrl)}/api/connectors/pair`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code }),
  });
  return readJson(response);
}

/**
 * Connect a backend to Watchr and optionally poll for Protect-mode actions.
 *
 * @param {object} options
 * @param {string} [options.baseUrl]
 * @param {string} [options.code] Pairing code (for long-running servers)
 * @param {string} [options.token] Existing connector token (for serverless)
 * @param {string} [options.appName]
 * @param {(action: {id:string,actionType:string,target:string,rationale?:string}) => Promise<boolean|{success?:boolean,message?:string}|void>} [options.onAction]
 * @param {boolean} [options.autoPoll]
 * @param {number} [options.pollIntervalMs]
 * @param {string} [options.blocklistFile]
 * @param {string} [options.lockedAccountsFile]
 * @param {typeof fetch} [options.fetchImpl]
 */
export async function connectWatchr(options = {}) {
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const fetchImpl = options.fetchImpl || fetch;
  const pollIntervalMs = options.pollIntervalMs ?? 3000;
  let token = options.token || "";
  let connectorId = options.connectorId || "";
  let connectorName = options.appName || "Watchr Connector";
  let mode = options.mode || "monitor";

  if (!token) {
    if (!options.code) {
      throw new Error("Provide either a pairing code or a connector token.");
    }
    const paired = await pairWatchr({
      code: options.code,
      baseUrl,
      fetchImpl,
    });
    token = paired.token;
    connectorId = paired.connectorId;
    connectorName = options.appName || paired.connectorName || connectorName;
    mode = paired.mode || mode;
  }

  async function sendEvents(events) {
    const list = Array.isArray(events) ? events : [events];
    if (list.length === 0) return { ok: true, accepted: 0, ignored: 0 };
    const results = [];
    for (let index = 0; index < list.length; index += 200) {
      const chunk = list.slice(index, index + 200).map((event) => ({
        connector: connectorName,
        source: "watchr-connect",
        ...event,
      }));
      const response = await fetchImpl(`${baseUrl}/api/events`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ events: chunk }),
      });
      results.push(await readJson(response));
    }
    return results.length === 1
      ? results[0]
      : {
          ok: true,
          accepted: results.reduce((sum, item) => sum + (item.accepted || 0), 0),
          ignored: results.reduce((sum, item) => sum + (item.ignored || 0), 0),
        };
  }

  async function sendEvent(event) {
    return sendEvents([event]);
  }

  async function executeFallbackAction(action) {
    if (!DELIVERABLE_ACTIONS.has(action.actionType)) {
      throw new Error(`No onAction handler was provided for ${action.actionType}.`);
    }
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const stamp = new Date().toISOString();
    if (action.actionType === "block_ip" || action.actionType === "block_domain") {
      const file = path.resolve(options.blocklistFile || "watchr-blocklist.txt");
      await fs.appendFile(
        file,
        `${action.target}\t${stamp}\t${action.actionType}\n`,
        "utf8",
      );
      return;
    }
    const file = path.resolve(options.lockedAccountsFile || "watchr-locked-accounts.txt");
    await fs.appendFile(file, `${action.target}\t${stamp}\tlock_account\n`, "utf8");
  }

  async function runAction(action) {
    if (typeof options.onAction === "function") {
      const result = await options.onAction(action);
      if (result === false) throw new Error("App action handler returned false.");
      if (result && typeof result === "object" && result.success === false) {
        throw new Error(result.message || "App action handler failed.");
      }
      return;
    }
    await executeFallbackAction(action);
  }

  async function acknowledge(actionId, outcome, error) {
    const response = await fetchImpl(`${baseUrl}/api/connector/commands/${actionId}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        outcome,
        ...(error ? { error: String(error).slice(0, 500) } : {}),
      }),
    });
    return readJson(response);
  }

  async function pollOnce() {
    const response = await fetchImpl(`${baseUrl}/api/connector/commands`, {
      headers: { authorization: `Bearer ${token}` },
    });
    const data = await readJson(response);
    const results = [];
    for (const action of data.actions || []) {
      try {
        await runAction(action);
        await acknowledge(action.id, "delivered");
        results.push({ id: action.id, outcome: "delivered" });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        await acknowledge(action.id, "failed", message);
        results.push({ id: action.id, outcome: "failed", error: message });
      }
    }
    return results;
  }

  let timer = null;
  let polling = false;
  const autoPoll = options.autoPoll !== false;

  async function safePoll() {
    if (polling) return;
    polling = true;
    try {
      await pollOnce();
    } catch {
      // A temporary network failure must not crash the customer's backend.
    } finally {
      polling = false;
    }
  }

  if (autoPoll && pollIntervalMs > 0) {
    timer = setInterval(() => void safePoll(), pollIntervalMs);
    if (typeof timer.unref === "function") timer.unref();
    void safePoll();
  }

  return {
    connectorId,
    connectorName,
    mode,
    token,
    baseUrl,
    sendEvent,
    sendEvents,
    pollOnce,
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
    },
  };
}
