import { invoke } from "@tauri-apps/api/core";
import { useEffect, useRef } from "react";
import { createLogger } from "@/lib/logger";
import { PUBLISH_THROTTLE_MS } from "./constants";

const logger = createLogger("stream-overlay");

/** Pushes the snapshot to the server when it changes, at most every throttle window. */
export const usePublishOverlay = (state: string, running: boolean) => {
  const lastSent = useRef<string | null>(null);
  const lastAt = useRef(0);

  useEffect(() => {
    if (!running || state === lastSent.current) return;
    const timer = setTimeout(
      () => {
        lastSent.current = state;
        lastAt.current = Date.now();
        invoke("publish_stream_overlay_state", { state }).catch((error) => {
          lastSent.current = null;
          logger
            .withError(error)
            .warn("Stream overlay state was not published");
        });
      },
      Math.max(0, lastAt.current + PUBLISH_THROTTLE_MS - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [state, running]);
};
