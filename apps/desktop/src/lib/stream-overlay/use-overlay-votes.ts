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
  mergeTallies,
  talliesOf,
  totalVotes,
  useStreamVoteTallies,
} from "./vote-tallies";

/**
 * Applies results the overlay page posts, and closes a vote whose result never
 * came: the last running count decides, or nobody voted.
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
        const { counted } = useStreamVoteTallies.getState();
        const noVotes: string[] = [];
        for (const { id, heroKey } of pendingHeroVotes(open)) {
          const tallies = talliesOf(counted, id);
          if (totalVotes(tallies) > 0) {
            // Dated at the deadline: the timer itself can fire late.
            void applyVoteResult(
              { voteId: id, tallies },
              t,
              voteClosesAt(open),
            );
            continue;
          }
          noVotes.push(heroKey);
          logStreamActivity({
            at: Date.now(),
            kind: "voteNoVotes",
            hero: heroKey,
          });
        }
        useStreamVote.setState({ vote: null });
        if (noVotes.length === 0) return;
        toast.info(
          open.group
            ? t("streamOverlay.vote.heroNoVotes", {
                hero: listHeroes(noVotes, i18n.language),
              })
            : t("streamOverlay.vote.noVotes"),
        );
      },
      Math.max(0, voteClosesAt(vote) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [vote, t]);

  // Without the overlay nothing counts or closes a vote.
  useEffect(() => () => useStreamVote.setState({ vote: null }), []);
};
