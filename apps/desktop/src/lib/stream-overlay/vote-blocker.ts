import { VOTE_MIN_OPTIONS } from "./constants";

export type VoteBlocker = "overlay" | "game" | "nextMatch" | "pick";

type VoteBlockerInput = {
  overlayReady: boolean;
  gameRunning: boolean;
  picksApply: boolean;
  picked: number;
};

/** What still keeps a manual vote from starting, or null when it can start. */
export const voteBlocker = ({
  overlayReady,
  gameRunning,
  picksApply,
  picked,
}: VoteBlockerInput): VoteBlocker | null => {
  if (!overlayReady) return "overlay";
  if (!gameRunning) return "game";
  if (!picksApply) return "nextMatch";
  if (picked < VOTE_MIN_OPTIONS) return "pick";
  return null;
};
