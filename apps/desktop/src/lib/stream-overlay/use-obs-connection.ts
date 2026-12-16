import { useMutation } from "@tanstack/react-query";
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

/** Connects with the port and password in the session store, replacing any earlier connection. */
export const useConnectObs = () =>
  useMutation({
    mutationFn: async () => {
      const { port, password, client: previous } = useObsConnection.getState();
      useObsConnection.setState({ status: "connecting", client: null });
      previous?.close();
      const client: ObsClient = await connectObs({ port, password }, () => {
        if (useObsConnection.getState().client === client)
          useObsConnection.setState({ status: "closed", client: null });
      });
      return client;
    },
    onSuccess: (client) => {
      useObsConnection.setState({ status: "connected", client });
      const { port, password } = useObsConnection.getState();
      const { streamObsSaved, setStreamObsSaved } =
        usePersistedStore.getState();
      // A remembered connection follows the last port and password that worked.
      if (streamObsSaved) setStreamObsSaved({ port, password });
    },
    onError: (error) => {
      const status =
        error instanceof ObsConnectError ? error.reason : "unreachable";
      logger.withMetadata({ status }).warn("Could not connect to OBS");
      useObsConnection.setState({ status });
    },
    meta: { skipGlobalErrorHandler: true },
  });

/** Connects once with the remembered port and password when the Stream page opens. */
export const useRememberedObsConnect = () => {
  const { mutate } = useConnectObs();
  // The status check also stops a second run.
  useEffect(() => {
    const remembered = usePersistedStore.getState().streamObsSaved;
    if (!remembered || useObsConnection.getState().status !== "idle") return;
    useObsConnection.setState({ ...remembered, status: "connecting" });
    mutate();
  }, [mutate]);
};
