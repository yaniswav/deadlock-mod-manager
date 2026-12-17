import { toast } from "@deadlock-mods/ui/components/sonner";
import { listen } from "@tauri-apps/api/event";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { StreamOverlayVote } from "@/types/generated/StreamOverlayVote";
import { applyVoteResult } from "./apply-vote-result";
import { STREAM_OVERLAY_VOTE_EVENT } from "./constants";
import { voteClosesAt } from "./vote";
import i18n from "@/lib/i18n";
import { listHeroes, pendingHeroVotes } from "./vote-group";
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
          useStreamVoteTallies.setState(({ counted }) => ({
            counted: mergeTallies(counted, payload),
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
        const open = useStreamVote.getState().vote;
        if (open?.id !== vote.id) return;
        useStreamVote.setState({ vote: null });
        const { counted } = useStreamVoteTallies.getState();
        // A group's heroes nobody voted for close here; the others already have their result.
        const pending = pendingHeroVotes(open);
        const outcomes = pending.map((heroVote) => {
          const outcome = closedVoteOutcome(heroVote.id, counted);
          logStreamActivity({
            at: Date.now(),
            kind: outcome === "noVotes" ? "voteNoVotes" : "voteRejected",
            hero: heroVote.heroKey,
          });
          return outcome;
        });
        if (outcomes.includes("resultLost")) {
          toast.info(t("streamOverlay.vote.resultLost"));
        } else if (open.group) {
          toast.info(
            t("streamOverlay.vote.heroNoVotes", {
              hero: listHeroes(
                pending.map((heroVote) => heroVote.heroKey),
                i18n.language,
              ),
            }),
          );
        } else {
          toast.info(t("streamOverlay.vote.noVotes"));
        }
      },
      Math.max(0, voteClosesAt(vote) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [vote, t]);

  // Without the overlay nothing counts or closes a vote.
  useEffect(() => () => useStreamVote.setState({ vote: null }), []);
};
