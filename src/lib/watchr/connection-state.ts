import type { WatchrState } from "./types";

export function hasConnectedApp(state: Pick<WatchrState, "connectors">): boolean {
  return state.connectors.some(
    (connector) => connector.status === "connected" || Boolean(connector.pairedAt),
  );
}
