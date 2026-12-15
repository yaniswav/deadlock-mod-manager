import { toast } from "@deadlock-mods/ui/components/sonner";
import { listen } from "@tauri-apps/api/event";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { StreamOverlayVote } from "@/types/generated/StreamOverlayVote";
import { applyVoteResult } from "./apply-vote-result";
import { STREAM_OVERLAY_VOTE_EVENT } from "./constants";
import { voteClosesAt } from "./vote";
import { useStreamVote } from "./vote-store";

/**
 * Applies results the overlay page posts, and closes a vote nobody voted in:
 * the page only posts when chat voted.
 */
export const useOverlayVotes = () => {
  const { t } = useTranslation();
  const vote = useStreamVote((state) => state.vote);

  useEffect(() => {
    const unlisten = listen<StreamOverlayVote>(
      STREAM_OVERLAY_VOTE_EVENT,
      ({ payload }) => void applyVoteResult(payload, t),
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
        toast.info(t("streamOverlay.vote.noVotes"));
      },
      Math.max(0, voteClosesAt(vote) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [vote, t]);

  // Without the overlay nothing counts or closes a vote.
  useEffect(() => () => useStreamVote.setState({ vote: null }), []);
};
