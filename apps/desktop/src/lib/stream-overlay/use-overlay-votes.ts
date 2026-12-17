import { toast } from "@deadlock-mods/ui/components/sonner";
import { listen } from "@tauri-apps/api/event";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { StreamOverlayVote } from "@/types/generated/StreamOverlayVote";
import { applyVoteResult } from "./apply-vote-result";
import { STREAM_OVERLAY_VOTE_EVENT } from "./constants";
import { voteClosesAt } from "./vote";
import { useStreamVote } from "./vote-store";
import { logStreamActivity } from "./stream-activity";
import { isTestVote } from "./stream-test";
import {
  closedVoteOutcome,
  mergeTallies,
  useStreamVoteTallies,
} from "./vote-tallies";

/**
 * Applies results the overlay page posts, and closes a vote whose result never
 * came: the page only posts when chat voted, or the post was lost.
 */
export const useOverlayVotes = () => {
  const { t } = useTranslation();
  const vote = useStreamVote((state) => state.vote);

  useEffect(() => {
    const unlisten = listen<StreamOverlayVote>(
      STREAM_OVERLAY_VOTE_EVENT,
      ({ payload }) => {
        // The page never posts a test vote; this keeps one out if it ever does.
        if (isTestVote(payload.voteId)) return;
        if (payload.partial) {
          useStreamVoteTallies.setState(({ current }) => ({
            current: mergeTallies(current, payload),
          }));
          return;
        }
        void applyVoteResult(payload, t);
      },
    );
    return () => {
      void unlisten.then((stop) => stop());
    };
  }, [t]);

  useEffect(() => {
    if (!vote) return;
    const timer = setTimeout(
      () => {
        if (useStreamVote.getState().vote?.id !== vote.id) return;
        useStreamVote.setState({ vote: null });
        const outcome = closedVoteOutcome(
          vote.id,
          useStreamVoteTallies.getState().current,
        );
        toast.info(t(`streamOverlay.vote.${outcome}`));
        logStreamActivity({
          at: Date.now(),
          kind: outcome === "noVotes" ? "voteNoVotes" : "voteRejected",
          hero: vote.heroKey,
        });
      },
      Math.max(0, voteClosesAt(vote) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [vote, t]);

  // Without the overlay nothing counts or closes a vote.
  useEffect(() => () => useStreamVote.setState({ vote: null }), []);
};
