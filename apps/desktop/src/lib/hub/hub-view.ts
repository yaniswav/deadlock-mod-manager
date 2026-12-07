import type { LiveBoard } from "@/lib/stats/live-view";
import type { GameActivityPhase } from "@/types/generated/GameActivityPhase";
import type { LiveScoreboard } from "@/types/generated/LiveScoreboard";

export const HUB_PATH = "/hub";

type BetweenPhase = "menu" | "hideout" | "queue" | "unknown";

export type HubView =
  | { kind: "ready" }
  | { kind: "between"; phase: BetweenPhase }
  | { kind: "match"; board: LiveScoreboard | null };

/**
 * What the hub shows for where the player is. A running game whose phase is
 * unknown (no watcher, no `-condebug`) is still in game, never ready to launch.
 */
export const hubView = (
  gameRunning: boolean,
  phase: GameActivityPhase | undefined,
  live: LiveBoard,
  /** The bridge's latest board while it still reports; bot matches log no lobby. */
  bridgeBoard: LiveScoreboard | null = null,
): HubView => {
  if (!gameRunning) return { kind: "ready" };
  if (live.phase === "pregame" || live.phase === "inProgress") {
    return { kind: "match", board: live.board };
  }
  if (phase === "match" && live.phase !== "ended") {
    return { kind: "match", board: bridgeBoard };
  }
  if (phase === "menu" || phase === "hideout" || phase === "queue") {
    return { kind: "between", phase };
  }
  return { kind: "between", phase: "unknown" };
};
