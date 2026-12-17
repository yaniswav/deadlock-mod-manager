import { Button } from "@deadlock-mods/ui/components/button";
import { toast } from "@deadlock-mods/ui/components/sonner";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import {
  buildVoteQueue,
  voteQueueHeroes,
} from "@/lib/stream-overlay/vote-queue";
import {
  startStreamVoteQueue,
  storeVoteSkinContext,
} from "@/lib/stream-overlay/vote-queue-actions";
import { useStreamVoteQueue } from "@/lib/stream-overlay/vote-queue-store";

type StreamVoteQueueStartProps = {
  /** The gate the single-hero Start vote goes through. */
  ready: boolean;
  predicted: string | null;
};

/** Starts "Heroes in turn" now, without waiting for a match to end. */
export const StreamVoteQueueStart = ({
  ready,
  predicted,
}: StreamVoteQueueStartProps) => {
  const { t } = useTranslation();
  const inTurn = usePersistedStore(
    (state) => state.streamAutoVote.format === "queue",
  );
  const running = useStreamVoteQueue((state) => state.queue !== null);
  if (!inTurn) return null;

  const start = () => {
    const store = usePersistedStore.getState();
    const votes = buildVoteQueue(
      voteQueueHeroes({
        mode: store.streamAutoVote.heroMode,
        list: store.streamAutoVote.heroes,
        predicted,
        lastVoted: store.streamLastVotedHero,
      }),
      storeVoteSkinContext(store),
    );
    if (votes.length === 0) {
      toast.warning(t("streamOverlay.vote.queueTooFew"));
      return;
    }
    startStreamVoteQueue(votes, false, t);
  };

  return (
    <Button disabled={!ready || running} onClick={start} variant='outline'>
      {t("streamOverlay.vote.queueStart")}
    </Button>
  );
};
