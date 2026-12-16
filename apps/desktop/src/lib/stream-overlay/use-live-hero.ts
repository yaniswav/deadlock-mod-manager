import { normalizeHero } from "@deadlock-mods/shared";
import { useQuery } from "@tanstack/react-query";
import { liveMatchOptions } from "@/hooks/use-live-match";
import { useGameRunning } from "@/hooks/use-mod-health";
import { STALE_TIME_POLL } from "@/lib/query-constants";
import { liveBoard } from "@/lib/stats/live-view";
import { getGameActivity } from "@/lib/tauri-commands";

/** The live match as the Stats page reads it, and the hero the local player is on. */
export const useLiveHero = () => {
  const gameRunning = useGameRunning();
  const { data: status } = useQuery(liveMatchOptions(gameRunning));
  // Hero selection in the game log; a skin can rename the hero on the top bar.
  const { data: activity } = useQuery({
    queryKey: ["game-activity"],
    queryFn: getGameActivity,
    refetchInterval: STALE_TIME_POLL,
    refetchIntervalInBackground: true,
    enabled: gameRunning,
  });
  const { board } = liveBoard(status, gameRunning, Date.now());
  // Between matches the last board still names the hero the player is on.
  const lastBoard = gameRunning ? status?.scoreboard : null;
  const me = (board ?? lastBoard)?.friendly.find((player) => player.isLocal);
  return {
    gameRunning,
    status,
    board,
    heroKey:
      (gameRunning ? normalizeHero(activity?.heroKey) : null) ??
      normalizeHero(me?.heroName),
  };
};
