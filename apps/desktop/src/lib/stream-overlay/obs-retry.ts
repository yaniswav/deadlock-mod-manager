import type { ObsConnectionStatus } from "./use-obs-connection";

/** A wrong password waits for the streamer; OBS closing or restarting does not. */
export const retriesObs = (status: ObsConnectionStatus) =>
  status === "idle" || status === "closed" || status === "unreachable";
