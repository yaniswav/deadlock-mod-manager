import type { LiveBoard } from "@/lib/stats/live-view";
import type { GameActivityPhase } from "@/types/generated/GameActivityPhase";

export const COMPANION_PATH = "/companion";

/** The game's phase, with the sandbox told apart from a real match. */
export type HubPhase = GameActivityPhase | "sandbox";

type BetweenPhase = "menu" | "hideout" | "queue" | "sandbox" | "unknown";

export type HubView =
  | { kind: "ready" }
  | { kind: "between"; phase: BetweenPhase }
  | { kind: "match" };

/**
 * What the hub shows for where the player is. A running game whose phase is
 * unknown (no watcher, no `-condebug`) is still in game, never ready to launch.
 */
export const hubView = (
  gameRunning: boolean,
  phase: HubPhase | undefined,
  live: LiveBoard,
): HubView => {
  if (!gameRunning) return { kind: "ready" };
  if (
    live.phase === "pregame" ||
    live.phase === "inProgress" ||
    (phase === "match" && live.phase !== "ended")
  ) {
    return { kind: "match" };
  }
  if (
    phase === "menu" ||
    phase === "hideout" ||
    phase === "queue" ||
    phase === "sandbox"
  ) {
    return { kind: "between", phase };
  }
  return { kind: "between", phase: "unknown" };
};

/** Whether the Hub offers "Prepare my match": always, except in a match the HUD mod reports. */
export const offersManualCompanion = (view: HubView, live: LiveBoard) =>
  view.kind !== "match" || live.board === null;
