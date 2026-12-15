import type { LiveMatchStatus } from "@/types/generated/LiveMatchStatus";
import type { OverlayPhase } from "./types";

/**
 * Where the streamer is, for scene switching. Reads the lobby itself, not
 * `liveBoard`: the lobby closes when the player leaves the end screen, while
 * `lastMatch` lingers until the next queue.
 */
export const overlayPhase = (
  status: Pick<LiveMatchStatus, "current" | "queuedSince"> | undefined,
  gameRunning: boolean,
): OverlayPhase => {
  if (!gameRunning) return "offline";
  const phase = status?.current?.phase ?? null;
  switch (phase) {
    case "pregame":
      return "loading";
    case "inProgress":
      return "match";
    case "ended":
      return "postgame";
    case null:
      return status?.queuedSince != null ? "queue" : "menu";
  }
};
