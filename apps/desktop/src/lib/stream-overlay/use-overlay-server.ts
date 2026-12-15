import { toast } from "@deadlock-mods/ui/components/sonner";
import { useQueryClient } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { createLogger } from "@/lib/logger";
import type { StreamOverlayStatus } from "@/types/generated/StreamOverlayStatus";
import { STREAM_OVERLAY_STATUS_KEY } from "./constants";

const logger = createLogger("stream-overlay");

let serverCalls: Promise<void> = Promise.resolve();
/** Start and stop run in order, so a quick remount never stops a fresh start. */
const queueServerCall = (call: () => Promise<void>): Promise<void> => {
  serverCalls = serverCalls.then(call, call);
  return serverCalls;
};

/** Runs the loopback server while mounted; a new token rotates it in place. */
export const useOverlayServer = (token: string | null): boolean => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    void queueServerCall(async () => {
      try {
        const status = await invoke<StreamOverlayStatus>(
          "start_stream_overlay",
          { token },
        );
        queryClient.setQueryData(STREAM_OVERLAY_STATUS_KEY, status);
        if (active) setRunning(true);
      } catch (error) {
        logger.withError(error).error("Stream overlay server did not start");
        toast.error(t("streamOverlay.startFailed"));
      }
    });
    return () => {
      active = false;
    };
  }, [token, queryClient, t]);

  useEffect(
    () => () => {
      void queueServerCall(async () => {
        try {
          await invoke("stop_stream_overlay");
          queryClient.setQueryData(STREAM_OVERLAY_STATUS_KEY, null);
        } catch (error) {
          logger.withError(error).error("Stream overlay server did not stop");
        }
      });
    },
    [queryClient],
  );

  return running;
};
