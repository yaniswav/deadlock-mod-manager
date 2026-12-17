import { toast } from "@deadlock-mods/ui/components/sonner";
import type { TFunction } from "i18next";
import { createLogger } from "@/lib/logger";
import type { OverlayPhase } from "./types";
import { openQueuedVote } from "./vote-queue-actions";
import { advanceStreamVoteQueue, useStreamVoteQueue } from "./vote-queue-store";
import { useStreamVote } from "./vote-store";

const logger = createLogger("stream-overlay");

export const matchUnderway = (phase: OverlayPhase) =>
  phase === "loading" || phase === "match";

type VoteQueueContext = {
  phase: OverlayPhase;
  ready: boolean;
  /** Overlay pages open; undefined until the first count. */
  listeners: number | undefined;
  t: TFunction;
};

const announceStopped = (reason: string, t: TFunction) => {
  logger.withMetadata({ reason }).info("Heroes in turn stopped");
  toast.info(t("streamOverlay.vote.queueStopped"));
};

const openNextOrStop = ({ phase, ready, t }: VoteQueueContext) => {
  const reason = matchUnderway(phase)
    ? "leftHideout"
    : !ready
      ? "notReady"
      : useStreamVote.getState().vote
        ? "voteOpen"
        : null;
  if (!reason) {
    openQueuedVote(t);
    return;
  }
  announceStopped(reason, t);
  useStreamVoteQueue.setState({ queue: null });
};

/**
 * Each close of the queue's vote opens the next hero's after a pause.
 * `read` gives the context at the moment it is needed; returns the stop.
 */
export const runVoteQueue = (read: () => VoteQueueContext) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = (nextAt: number | null) => {
    clearTimeout(timer);
    if (nextAt === null) return;
    timer = setTimeout(
      () => openNextOrStop(read()),
      Math.max(0, nextAt - Date.now()),
    );
  };

  // Result, timeout and cancel all just empty the vote slot; cancel drops the queue first.
  const stopCloses = useStreamVote.subscribe(({ vote }, previous) => {
    const closed = previous.vote;
    if (!closed || closed.id === vote?.id) return;
    const queue = useStreamVoteQueue.getState().queue;
    if (queue?.voteId !== closed.id) return;
    const { listeners, t } = read();
    const heroesLeft = queue.index + 1 < queue.votes.length;
    // Read at the close, not the start: the count may be cached from before.
    if (listeners === 0 && heroesLeft) {
      announceStopped("nobodyListening", t);
      advanceStreamVoteQueue({ kind: "nobodyListening" });
    }
    advanceStreamVoteQueue({
      kind: "voteClosed",
      voteId: closed.id,
      at: Date.now(),
    });
  });
  const stopPauses = useStreamVoteQueue.subscribe(({ queue }, previous) => {
    const nextAt = queue?.nextAt ?? null;
    if (nextAt !== (previous.queue?.nextAt ?? null)) schedule(nextAt);
  });
  schedule(useStreamVoteQueue.getState().queue?.nextAt ?? null);

  return () => {
    stopCloses();
    stopPauses();
    clearTimeout(timer);
  };
};
