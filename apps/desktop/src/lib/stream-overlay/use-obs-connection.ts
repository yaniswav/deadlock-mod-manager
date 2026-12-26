import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";
import { create } from "zustand";
import { createLogger } from "@/lib/logger";
import {
  connectObs,
  OBS_DEFAULT_PORT,
  type ObsClient,
  ObsConnectError,
} from "@/lib/obs/obs-client";
import { usePersistedStore } from "@/lib/store";
import { retriesObs } from "./obs-retry";

const logger = createLogger("stream-overlay");

/** "idle" until the streamer tries to connect; "closed" once a connected OBS went away. */
export type ObsConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "auth"
  | "unreachable"
  | "closed";

type ObsConnection = {
  port: number;
  /** Typed by the streamer; never logged, and saved only when they tick Remember. */
  password: string;
  status: ObsConnectionStatus;
  client: ObsClient | null;
};

/** Not persisted: the OBS session ends with the app; Remember lives in the persisted store. */
export const useObsConnection = create<ObsConnection>()(() => ({
  port: OBS_DEFAULT_PORT,
  password: "",
  status: "idle",
  client: null,
}));

const RECONNECT_MS = 10_000;

// Module-level so the auto-connect and the Connect button, each with its own mutation, share it.
let latestAttempt = 0;

/** Drops the connection, one still being made too, and the typed password. */
export const disconnectObs = () => {
  latestAttempt += 1;
  const { client } = useObsConnection.getState();
  useObsConnection.setState({ status: "idle", client: null, password: "" });
  client?.close();
};

/** Shared by every mutation that changes OBS scenes or sources; a reconnect would drop the client under them. */
export const OBS_SCENE_KEY = ["stream-overlay", "obs-scene"] as const;

export const useObsSceneBusy = () =>
  useIsMutating({ mutationKey: OBS_SCENE_KEY }) > 0;

/**
 * Connects with the port and password in the session store, replacing any
 * earlier connection; does nothing while a scene operation runs.
 */
export const useConnectObs = () => {
  const queryClient = useQueryClient();
  return useMutation({
    onMutate: () => useObsConnection.getState().status,
    mutationFn: async () => {
      if (queryClient.isMutating({ mutationKey: OBS_SCENE_KEY }) > 0)
        return null;
      const attempt = ++latestAttempt;
      const { port, password, client: previous } = useObsConnection.getState();
      useObsConnection.setState({ status: "connecting", client: null });
      previous?.close();
      try {
        const client: ObsClient = await connectObs({ port, password }, () => {
          if (useObsConnection.getState().client === client)
            useObsConnection.setState({ status: "closed", client: null });
        });
        return { attempt, client, port, password };
      } catch (error) {
        // A newer attempt owns the status now.
        if (attempt !== latestAttempt) return null;
        throw error;
      }
    },
    onSuccess: (result) => {
      if (!result) return;
      const { attempt, client, port, password } = result;
      if (attempt !== latestAttempt) {
        client.close();
        return;
      }
      useObsConnection.setState({ status: "connected", client });
      const { streamObsSaved, setStreamObsSaved } =
        usePersistedStore.getState();
      // A remembered connection follows the last port and password that worked.
      if (streamObsSaved) setStreamObsSaved({ port, password });
    },
    onError: (error, _, before) => {
      const status =
        error instanceof ObsConnectError ? error.reason : "unreachable";
      // Retries repeat the same failure every few seconds; log it once.
      if (before !== status)
        logger.withMetadata({ status }).warn("Could not connect to OBS");
      useObsConnection.setState({ status });
    },
    meta: { skipGlobalErrorHandler: true },
  });
};

/**
 * While the overlay is on, connects with the remembered port and password,
 * and again whenever OBS closes or restarts.
 */
export const useRememberedObsConnect = () => {
  const { mutate } = useConnectObs();
  useEffect(() => {
    const connect = () => {
      const remembered = usePersistedStore.getState().streamObsSaved;
      const { status } = useObsConnection.getState();
      if (!remembered || !retriesObs(status)) return;
      if (status === "idle") useObsConnection.setState(remembered);
      mutate();
    };
    connect();
    const timer = window.setInterval(connect, RECONNECT_MS);
    return () => {
      window.clearInterval(timer);
      // With the whole feature off, no page is left to disconnect from.
      if (!usePersistedStore.getState().experimentalFeatures["stream-overlay"])
        disconnectObs();
    };
  }, [mutate]);
};
