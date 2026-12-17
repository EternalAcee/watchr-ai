# watchr-connect

Server-side connector for Watchr AI. Works in any Node.js backend (custom server, Next.js, Express, Firebase Cloud Functions) and can be imported from Supabase Edge Functions via the hosted `.mjs` file.

## Install (Node / Next / Firebase Functions)

```bash
npm install https://watchr-ai.vercel.app/watchr-connect.tgz
```

## Long-running backend (pair once at startup)

```js
import { connectWatchr } from "watchr-connect";

const watchr = await connectWatchr({
  code: "ABC-123",
  appName: "My app backend",
  baseUrl: "https://watchr-ai.vercel.app",
  onAction: async (action) => {
    if (action.actionType === "block_ip") await blockIp(action.target);
    if (action.actionType === "block_domain") await blockDomain(action.target);
    if (action.actionType === "lock_account") await lockAccount(action.target);
    return true;
  },
});

await watchr.sendEvent({
  eventType: "login_failed",
  actor: "user@example.com",
  ip: "198.51.100.20",
  source: "auth",
});
```

## Serverless (Supabase Edge Functions, Firebase Cloud Functions)

Serverless instances start and stop, so pair once and store the token in an environment variable:

```bash
watchr-connect pair ABC-123
# copy WATCHR_CONNECTOR_TOKEN into your platform's secret/env settings
```

```js
const watchr = await connectWatchr({
  token: process.env.WATCHR_CONNECTOR_TOKEN,
  baseUrl: "https://watchr-ai.vercel.app",
  onAction: async (action) => {
    // update your database / identity provider here
    return true;
  },
});
```

## Protect mode

When a connector is in Protect mode, Watchr queues approved or auto-allowed `block_ip`, `block_domain`, and `lock_account` actions. `watchr-connect` polls for them, calls your `onAction(action)` handler, and acknowledges success or failure back to Watchr.

If no `onAction` handler is supplied, it falls back to appending targets to `watchr-blocklist.txt` and `watchr-locked-accounts.txt` in the working directory.

Never put the connector token inside a mobile app. Send events from the app's backend.
