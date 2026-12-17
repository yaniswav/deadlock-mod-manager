import { toast } from "@deadlock-mods/ui/components/sonner";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { createLogger } from "@/lib/logger";
import { usePersistedStore } from "@/lib/store";
import type { OverlayPhase } from "./types";
import { useOverlayListeners } from "./use-overlay-listeners";
import { openQueuedVote } from "./vote-queue-actions";
import { advanceStreamVoteQueue, useStreamVoteQueue } from "./vote-queue-store";
import { useStreamVote } from "./vote-store";

const logger = createLogger("stream-overlay");

const matchUnderway = (phase: OverlayPhase) =>
  phase === "loading" || phase === "match";

/**
 * Runs "Heroes in turn" app-wide: each close of the queue's vote opens the
 * next hero's after a pause, while the streamer stays out of a match.
 */
export const useVoteQueue = (phase: OverlayPhase, ready: boolean) => {
  const { t } = useTranslation();
  const queued = useStreamVoteQueue((state) => state.queue !== null);
  const nextAt = useStreamVoteQueue((state) => state.queue?.nextAt ?? null);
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

  // Result, timeout and cancel all just empty the vote slot; cancel drops the queue first.
  useEffect(
    () =>
      useStreamVote.subscribe(({ vote }, previous) => {
        const closed = previous.vote;
        if (!closed || closed.id === vote?.id) return;
        if (useStreamVoteQueue.getState().queue?.voteId !== closed.id) return;
        // Read at the close, not the start: the count may be cached from before.
        if (latest.current.listeners === 0) {
          logger
            .withMetadata({ reason: "nobodyListening" })
            .info("Heroes in turn stopped");
          toast.info(latest.current.t("streamOverlay.vote.queueStopped"));
          advanceStreamVoteQueue({ kind: "nobodyListening" });
        }
        advanceStreamVoteQueue({
          kind: "voteClosed",
          voteId: closed.id,
          at: Date.now(),
        });
      }),
    [],
  );

  useEffect(() => {
    if (nextAt === null) return;
    const timer = setTimeout(
      () => {
        const { phase: now, ready: canVote, t: translate } = latest.current;
        const reason = matchUnderway(now)
          ? "leftHideout"
          : !canVote
            ? "notReady"
            : useStreamVote.getState().vote
              ? "voteOpen"
              : null;
        if (reason) {
          logger.withMetadata({ reason }).info("Heroes in turn stopped");
          toast.info(translate("streamOverlay.vote.queueStopped"));
          useStreamVoteQueue.setState({ queue: null });
          return;
        }
        openQueuedVote(translate);
      },
      Math.max(0, nextAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [nextAt]);

  // Nothing would run the rest once the overlay runtime stops.
  useEffect(() => () => useStreamVoteQueue.setState({ queue: null }), []);
};
