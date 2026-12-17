import { Button } from "@deadlock-mods/ui/components/button";
import { toast } from "@deadlock-mods/ui/components/sonner";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { walksHeroList } from "@/lib/stream-overlay/auto-vote";
import {
  buildVoteQueue,
  voteQueueHeroes,
} from "@/lib/stream-overlay/vote-queue";
import {
  startStreamVoteQueue,
  storeVoteSkinContext,
} from "@/lib/stream-overlay/vote-queue-actions";
import { startStreamGroupVote } from "@/lib/stream-overlay/vote-group-actions";
import { useStreamVoteQueue } from "@/lib/stream-overlay/vote-queue-store";

type StreamVoteQueueStartProps = {
  /** The gate the single-hero Start vote goes through. */
  ready: boolean;
  predicted: string | null;
};

/** Starts "Heroes in turn" or "All at once" now, without waiting for a match to end. */
export const StreamVoteQueueStart = ({
  ready,
  predicted,
}: StreamVoteQueueStartProps) => {
  const { t } = useTranslation();
  const format = usePersistedStore((state) => state.streamAutoVote.format);
  const running = useStreamVoteQueue((state) => state.queue !== null);
  if (!walksHeroList(format)) return null;

  const start = () => {
    const store = usePersistedStore.getState();
    const votes = buildVoteQueue(
      voteQueueHeroes({ list: store.streamAutoVote.heroes, predicted }),
      storeVoteSkinContext(store),
    );
    const tooFew = () => toast.warning(t("streamOverlay.vote.queueTooFew"));
    if (format === "all") {
      if (!startStreamGroupVote(votes, false, t)) tooFew();
      return;
    }
    if (votes.length === 0) {
      tooFew();
      return;
    }
    startStreamVoteQueue(votes, false, t);
  };

  return (
    <Button disabled={!ready || running} onClick={start} variant='outline'>
      {t(
        format === "all"
          ? "streamOverlay.vote.allStart"
          : "streamOverlay.vote.queueStart",
      )}
    </Button>
  );
};
