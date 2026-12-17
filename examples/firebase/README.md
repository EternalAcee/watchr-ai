# Firebase adapter (start here)

Use a Firebase Cloud Function (Node.js) with `watchr-connect`.

1. Install the connector in your `functions` folder:

```bash
cd functions
npm install https://watchr-ai.vercel.app/watchr-connect.tgz
```

2. Pair once and add the secret:

```bash
watchr-connect pair ABC-123
firebase functions:secrets:set WATCHR_CONNECTOR_TOKEN
```

3. Copy `examples/firebase/functions/index.js` into your functions folder and deploy:

```bash
firebase deploy --only functions
```

4. Send real events to the function URL, or call the same `sendEvents` logic from your existing login/download functions:

```json
{"eventType":"login_failed","actor":"user@example.com","ip":"198.51.100.20"}
```

When Protect mode is on, the function's `onAction` handler writes each approved block/lock into the `watchr_actions` Firestore collection and acknowledges delivery back to Watchr.
