import { matchOutcome } from "@/lib/stats/derive";
import type { MatchHistoryEntry } from "@/lib/validation/stats-api";
import type { OverlaySession } from "./types";

type SessionMatch = Pick<
  MatchHistoryEntry,
  | "start_time"
  | "player_match_outcome"
  | "match_result"
  | "player_team"
  | "ranked_delta"
>;

/** Wins, losses and rank movement of the matches started since `since` (Unix ms). */
export const sessionSummary = (
  matches: readonly SessionMatch[],
  since: number,
): OverlaySession => {
  const played = matches.filter((match) => match.start_time * 1000 >= since);
  const deltas = played.flatMap((match) =>
    match.ranked_delta === null ? [] : [match.ranked_delta],
  );
  return {
    wins: played.filter((match) => matchOutcome(match) === "win").length,
    losses: played.filter((match) => matchOutcome(match) === "loss").length,
    rankDelta: deltas.length
      ? deltas.reduce((sum, delta) => sum + delta, 0)
      : null,
    since,
  };
};
