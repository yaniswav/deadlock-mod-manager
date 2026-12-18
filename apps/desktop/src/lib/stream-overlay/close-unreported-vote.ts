import { toast } from "@deadlock-mods/ui/components/sonner";
import type { TFunction } from "i18next";
import i18n from "@/lib/i18n";
import { applyVoteResult } from "./apply-vote-result";
import { logStreamActivity } from "./stream-activity";
import type { OpenVote } from "./types";
import { voteClosesAt } from "./vote";
import { listHeroes, pendingHeroVotes } from "./vote-group";
import { useStreamVote } from "./vote-store";
import { talliesOf, totalVotes, useStreamVoteTallies } from "./vote-tallies";

/** Closes a vote at its deadline: the last running count decides, or nobody voted. */
export const closeUnreportedVote = (open: OpenVote, t: TFunction) => {
  const { counted } = useStreamVoteTallies.getState();
  const noVotes: string[] = [];
  for (const { id, heroKey } of pendingHeroVotes(open)) {
    const tallies = talliesOf(counted, id);
    if (totalVotes(tallies) > 0) {
      // Dated at the deadline: the timer itself can fire late.
      void applyVoteResult({ voteId: id, tallies }, t, voteClosesAt(open));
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
};
