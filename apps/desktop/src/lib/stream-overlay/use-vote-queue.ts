import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import type { OverlayPhase } from "./types";
import { useOverlayListeners } from "./use-overlay-listeners";
import { matchUnderway, runVoteQueue } from "./vote-queue-runtime";
import { advanceStreamVoteQueue, useStreamVoteQueue } from "./vote-queue-store";

/** Runs "Heroes in turn" app-wide, while the streamer stays out of a match. */
export const useVoteQueue = (phase: OverlayPhase, ready: boolean) => {
  const { t } = useTranslation();
  const queued = useStreamVoteQueue((state) => state.queue !== null);
  const overlayOn = usePersistedStore((state) => state.streamOverlayEnabled);
  const listeners = useOverlayListeners(queued && overlayOn);
  const latest = useRef({ phase, ready, listeners, t });
  useEffect(() => {
    latest.current = { phase, ready, listeners, t };
  });

  // Also on start: a queue started in a match runs its first vote only.
  useEffect(() => {
    if (queued && matchUnderway(phase)) {
      advanceStreamVoteQueue({ kind: "leftHideout" });
    }
  }, [phase, queued]);

  useEffect(() => {
    const stop = runVoteQueue(() => latest.current);
    // Nothing would run the rest once the overlay runtime stops.
    return () => {
      stop();
      useStreamVoteQueue.setState({ queue: null });
    };
  }, []);
};
