import { onRequest } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { connectWatchr } from "watchr-connect";

initializeApp();
const db = getFirestore();
const watchrToken = defineSecret("WATCHR_CONNECTOR_TOKEN");

export const watchrEvents = onRequest(
  { secrets: [watchrToken] },
  async (req, res) => {
    const watchr = await connectWatchr({
      token: watchrToken.value(),
      baseUrl: process.env.WATCHR_URL || "https://watchr-ai.vercel.app",
      autoPoll: false,
      onAction: async (action) => {
        // Persist the real protection action in Firestore.
        await db.collection("watchr_actions").doc(action.id).set({
          actionType: action.actionType,
          target: action.target,
          handledAt: new Date().toISOString(),
        });
        // For real account locking, call Firebase Auth admin here:
        // const user = await getAuth().getUserByEmail(action.target);
        // await getAuth().updateUser(user.uid, { disabled: true });
        return true;
      },
    });
    const body = req.body || {};
    const events = Array.isArray(body.events) ? body.events : [body];
    const result = await watchr.sendEvents(events);
    await watchr.pollOnce();
    res.json({ ok: true, result });
  },
);
