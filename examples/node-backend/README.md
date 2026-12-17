# Node backend example

This small backend uses `watchr-connect` and implements a real Protect-mode `onAction` handler.

```bash
WATCHR_CODE=ABC-123 node examples/node-backend/server.mjs
```

Then trigger the attack pattern:

```bash
curl -X POST http://127.0.0.1:4310/simulate-attack
```

When the connector is in Protect mode, Watchr queues `block_ip` and `lock_account`. The example backend receives them through `onAction`, writes them to `watchr-actions.log`, and acknowledges delivery to Watchr.

For a serverless backend, pair once and pass `WATCHR_CONNECTOR_TOKEN` instead of `WATCHR_CODE`.
