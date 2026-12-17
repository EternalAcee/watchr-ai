import { describe, expect, it } from "vitest";
import {
  buildAiConnectPrompt,
  buildMacLauncher,
  buildWindowsLauncher,
  launcherDownload,
  safeWatchrBaseUrl,
} from "../connect-flow";
import { parseEvent } from "../../../../public/watchr-connect-agent.mjs";

const details = {
  connectorName: "Customer app",
  pairingCode: "ABC-DEF",
  baseUrl: "https://watchr-ai.vercel.app/",
};

describe("Watchr connect flow", () => {
  it("builds one copyable AI prompt with the pairing code and Protect handler", () => {
    const prompt = buildAiConnectPrompt(details);
    expect(prompt).toContain("Pairing code: ABC-DEF");
    expect(prompt).toContain("https://watchr-ai.vercel.app");
    expect(prompt).toContain("onAction");
    expect(prompt).toContain("block_ip");
    expect(prompt).toContain("lock_account");
    expect(prompt).toContain("Do not send fake test events");
    expect(prompt).toContain("mobile app");
  });

  it("builds downloadable Windows and Mac launchers with no typed terminal command", () => {
    const windows = buildWindowsLauncher(details);
    const mac = buildMacLauncher(details);
    expect(windows).toContain("pair ABC-DEF --url \"https://watchr-ai.vercel.app\"");
    expect(windows).toContain("where node");
    expect(windows).toContain("--choose-folder");
    expect(mac).toContain("pair \"ABC-DEF\" --url \"https://watchr-ai.vercel.app\"");
    expect(mac).toContain("command -v node");
    expect(mac).toContain("--choose-folder");
    expect(launcherDownload("windows", details).filename).toBe(
      "Watchr-Connect-Windows.cmd",
    );
    expect(launcherDownload("mac", details).filename).toBe(
      "Watchr-Connect-Mac.command",
    );
  });

  it("only accepts safe web base URLs", () => {
    expect(safeWatchrBaseUrl("http://127.0.0.1:3000/")).toBe(
      "http://127.0.0.1:3000",
    );
    expect(safeWatchrBaseUrl("javascript:alert(1)")).toBe(
      "https://watchr-ai.vercel.app",
    );
    expect(safeWatchrBaseUrl("https://evil.test/\" & calc")).toBe(
      "https://watchr-ai.vercel.app",
    );
  });
});

describe("Watchr Connect Agent log parser", () => {
  it("turns common log lines into real Watchr event types", () => {
    expect(
      parseEvent(
        "2026-12-17 failed login user=alice@example.com ip=198.51.100.20",
      ),
    ).toMatchObject({
      eventType: "login_failed",
      actor: "alice@example.com",
      ip: "198.51.100.20",
    });
    expect(
      parseEvent("2026-12-17 login succeeded user=bob@example.com"),
    ).toMatchObject({ eventType: "login_succeeded", actor: "bob@example.com" });
    expect(
      parseEvent("2026-12-17 user downloaded invoice.pdf"),
    ).toMatchObject({ eventType: "file_download", target: "invoice.pdf" });
    expect(
      parseEvent("2026-12-17 clicked https://example.test/reset"),
    ).toMatchObject({
      eventType: "link_clicked",
      url: "https://example.test/reset",
    });
  });

  it("accepts JSON events and ignores unsupported event types", () => {
    expect(
      parseEvent(
        JSON.stringify({
          eventType: "firewall_event",
          ip: "203.0.113.8",
          message: "blocked",
        }),
      ),
    ).toMatchObject({ eventType: "firewall_event", ip: "203.0.113.8" });
    expect(parseEvent(JSON.stringify({ eventType: "not_real" }))).toBeNull();
  });
});
