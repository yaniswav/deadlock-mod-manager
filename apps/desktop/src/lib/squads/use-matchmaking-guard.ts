import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { usePersistedStore } from "@/lib/store";
import { pauseNextMatch } from "./hot-swap";
import {
  type MatchmakingPause,
  matchmakingPause,
  pauseTransition,
} from "./matchmaking-guard";
import { getMatchmakingGuard } from "./next-match-commands";
import { requestReception } from "./reception";

/** A match can be found within seconds of queueing; the skins must be out before it loads. */
const GUARD_INTERVAL_MS = 2_000;

/**
 * Takes next-match skins out as soon as matchmaking starts, or as soon as the
 * console log cannot tell, and brings them back once the pause ends.
 */
export const useMatchmakingGuard = (gameRunning: boolean) => {
  const watching = usePersistedStore(
    (state) =>
      gameRunning && state.hotSwapEnabled && state.hotSwapMatchmakingGuard,
  );
  const {
    data: guard,
    isError,
    dataUpdatedAt,
    errorUpdatedAt,
  } = useQuery({
    queryKey: ["matchmaking-guard"],
    queryFn: getMatchmakingGuard,
    enabled: watching,
    refetchInterval: watching ? GUARD_INTERVAL_MS : false,
    // The app is usually minimized or in the tray while the player queues.
    refetchIntervalInBackground: true,
    meta: { skipGlobalErrorHandler: true },
  });
  // Undefined until the first read, so app start does not count as a pause.
  const pause: MatchmakingPause | null | undefined = !watching
    ? null
    : isError
      ? matchmakingPause(null)
      : guard && matchmakingPause(guard);
  const previous = useRef<MatchmakingPause | null>(null);
  const removed = useRef(false);
  const removing = useRef(false);

  // Runs on every read, so a removal the game made wait is retried while the pause lasts.
  useEffect(() => {
    if (pause === undefined) return;
    const transition = pauseTransition(previous.current, pause);
    previous.current = pause;
    if (transition === "resume") void requestReception("change");
    if (!pause) return;
    if (transition !== "pause" && (removing.current || removed.current)) {
      return;
    }
    removing.current = true;
    void pauseNextMatch(pause).then((done) => {
      removed.current = done;
      removing.current = false;
    });
  }, [pause, dataUpdatedAt, errorUpdatedAt]);
};
