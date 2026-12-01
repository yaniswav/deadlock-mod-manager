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
  const { data: guard, isError } = useQuery({
    queryKey: ["matchmaking-guard"],
    queryFn: getMatchmakingGuard,
    enabled: watching,
    refetchInterval: watching ? GUARD_INTERVAL_MS : false,
    meta: { skipGlobalErrorHandler: true },
  });
  // Undefined until the first read, so app start does not count as a pause.
  const pause: MatchmakingPause | null | undefined = !watching
    ? null
    : isError
      ? matchmakingPause(null)
      : guard && matchmakingPause(guard);
  const previous = useRef<MatchmakingPause | null>(null);

  useEffect(() => {
    if (pause === undefined) return;
    const transition = pauseTransition(previous.current, pause);
    previous.current = pause;
    if (pause && transition === "pause") void pauseNextMatch(pause);
    if (transition === "resume") void requestReception("change");
  }, [pause]);
};
