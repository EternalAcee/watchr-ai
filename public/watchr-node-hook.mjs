import http from "node:http";

const hookUrl = process.env.WATCHR_LOCAL_HOOK_URL;
const hookSecret = process.env.WATCHR_LOCAL_HOOK_SECRET;

function sendEvent(event) {
  if (!hookUrl || !hookSecret) return;
  void fetch(hookUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-watchr-local-secret": hookSecret,
    },
    body: JSON.stringify(event),
  }).catch(() => undefined);
}

function clientIp(request) {
  const forwarded = request.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return request.socket?.remoteAddress?.replace(/^::ffff:/, "") || undefined;
}

function inferEvent(request, response) {
  const method = (request.method || "GET").toUpperCase();
  let pathname = "/";
  try {
    pathname = new URL(request.url || "/", "http://watchr.local").pathname;
  } catch {
    return null;
  }
  const status = response.statusCode || 0;
  const ip = clientIp(request);
  const base = {
    source: "watchr-node-hook",
    ip,
    occurredAt: new Date().toISOString(),
    metadata: { method, path: pathname, statusCode: status },
  };
  const message = `${method} ${pathname} → ${status}`;
  const authPath =
    /(?:^|\/)(?:auth|login|signin|sign-in|session|token|password|register|signup)(?:\/|$)/i.test(
      pathname,
    );

  if (authPath) {
    if ([401, 403, 422].includes(status)) {
      return { ...base, eventType: "login_failed", target: pathname, message };
    }
    if (method !== "GET" && status >= 200 && status < 400) {
      return { ...base, eventType: "login_succeeded", target: pathname, message };
    }
  }
  if (
    method === "GET" &&
    status >= 200 &&
    status < 400 &&
    /(?:^|\/)(?:download|export)(?:\/|$)|\.(?:pdf|csv|xlsx|zip|sql)(?:$|\?)/i.test(pathname)
  ) {
    return {
      ...base,
      eventType: "file_download",
      target: pathname.split("/").filter(Boolean).pop() || pathname,
      message,
    };
  }
  if (status === 429 || (status === 403 && pathname.startsWith("/api"))) {
    return { ...base, eventType: "firewall_event", target: pathname, message };
  }
  return null;
}

if (hookUrl && hookSecret) {
  const originalEmit = http.Server.prototype.emit;
  http.Server.prototype.emit = function patchedEmit(event, ...args) {
    if (event === "request") {
      const [request, response] = args;
      try {
        response.once("finish", () => {
          try {
            const inferred = inferEvent(request, response);
            if (inferred) sendEvent(inferred);
          } catch {
            // Never affect the customer's app.
          }
        });
      } catch {
        // Never affect the customer's app.
      }
    }
    return originalEmit.call(this, event, ...args);
  };
}
