import { toast } from "@deadlock-mods/ui/components/sonner";
import { listen } from "@tauri-apps/api/event";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { createLogger } from "@/lib/logger";
import { usePersistedStore } from "@/lib/store";
import { STREAM_OVERLAY_START_VOTE_EVENT } from "./constants";
import { planRemoteVote } from "./remote-vote";
import { usePredictedHero } from "./use-hero-tally";
import { useLiveHero } from "./use-live-hero";
import { useVoteReady } from "./use-vote-ready";
import { startStreamGroupVote } from "./vote-group-actions";
import {
  startStreamVoteQueue,
  storeVoteSkinContext,
} from "./vote-queue-actions";
import { useStreamVoteQueue } from "./vote-queue-store";
import { useStreamVote } from "./vote-store";

const logger = createLogger("stream-overlay");

const BLOCKED_TOAST_ID = "stream-remote-vote-blocked";

/** Starts a vote when the Stream Deck link is opened, app-wide. */
export const useRemoteVote = () => {
  const { t } = useTranslation();
  const { ready } = useVoteReady();
  const { heroKey: liveHero } = useLiveHero();
  const predicted = usePredictedHero();
  const latest = useRef({ ready, liveHero, predicted, t });
  useEffect(() => {
    latest.current = { ready, liveHero, predicted, t };
  });

  useEffect(() => {
    const unlisten = listen(STREAM_OVERLAY_START_VOTE_EVENT, () => {
      const { ready, liveHero, predicted, t } = latest.current;
      const store = usePersistedStore.getState();
      const { format, heroMode, heroes } = store.streamAutoVote;
      const plan = planRemoteVote({
        ready,
        busy:
          useStreamVote.getState().vote !== null ||
          useStreamVoteQueue.getState().queue !== null,
        format,
        heroMode,
        list: heroes,
        liveHero,
        predicted,
        lastVoted: store.streamLastVotedHero,
        skins: storeVoteSkinContext(store),
      });
      if (plan.kind === "busy") return;
      if (plan.kind === "blocked") {
        logger
          .withMetadata({ reason: plan.reason })
          .info("No vote for the Stream Deck link");
        toast.warning(t(`streamOverlay.streamDeck.blocked.${plan.reason}`), {
          id: BLOCKED_TOAST_ID,
        });
        return;
      }
      // Kept on screen while DMM is hidden, so it could outlive its reason.
      toast.dismiss(BLOCKED_TOAST_ID);
      if (format === "queue") startStreamVoteQueue(plan.votes, false, t);
      else startStreamGroupVote(plan.votes, false, t);
    });
    return () => {
      void unlisten.then((stop) => stop());
    };
  }, []);
};
