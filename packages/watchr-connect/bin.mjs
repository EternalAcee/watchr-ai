#!/usr/bin/env node
import { pairWatchr } from "./index.mjs";

const command = process.argv[2];
if (command !== "pair" || !process.argv[3]) {
  console.log("Usage: watchr-connect pair <PAIRING-CODE> [--url https://watchr-ai.vercel.app]");
  process.exit(1);
}
const urlIndex = process.argv.indexOf("--url");
const baseUrl = urlIndex !== -1 ? process.argv[urlIndex + 1] : undefined;
try {
  const paired = await pairWatchr({ code: process.argv[3], baseUrl });
  console.log(`Connector: ${paired.connectorName}`);
  console.log(`Mode: ${paired.mode}`);
  console.log("Add this to your server environment variables (keep it secret):");
  console.log(`WATCHR_CONNECTOR_TOKEN=${paired.token}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
