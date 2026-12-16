import { getScenarioEvents, scenarioNames, type ScenarioName } from "../src/lib/watchr/scenarios";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

async function main() {
  const baseUrl = (arg("url") ?? process.env.WATCHR_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const token = arg("token") ?? process.env.WATCHR_CONNECTOR_TOKEN ?? "";
  const requested = arg("scenario") ?? "attack";

  if (!scenarioNames.includes(requested as ScenarioName)) {
    throw new Error(`Unknown scenario "${requested}". Use: ${scenarioNames.join(", ")}`);
  }

  const scenario = requested as ScenarioName;
  const events = getScenarioEvents(scenario);
  const response = await fetch(`${baseUrl}/api/events`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ events }),
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Watchr returned ${response.status}: ${text}`);
  }

  console.log(`Replayed "${scenario}" (${events.length} events) to ${baseUrl}.`);
  console.log(text);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
