import { useQuery } from "@tanstack/react-query";
import { liveMatchOptions } from "@/hooks/use-live-match";
import { useGameRunning } from "@/hooks/use-mod-health";
import { liveBoard } from "@/lib/stats/live-view";
import { gameActivityOptions } from "@/lib/tauri-commands";
import { boardHeroKey, liveHeroKey } from "./live-hero";

/** The live match as the Stats page reads it, and the hero the local player is on. */
export const useLiveHero = () => {
  const gameRunning = useGameRunning();
  const { data: status } = useQuery({
    ...liveMatchOptions(gameRunning),
    // DMM is usually minimized or behind the game on stream.
    refetchIntervalInBackground: true,
  });
  const { data: activity } = useQuery(gameActivityOptions(gameRunning));
  const { board } = liveBoard(status, gameRunning, Date.now());
  // Between matches the last board still names the hero the player is on.
  const lastBoard = gameRunning ? status?.scoreboard : null;
  const me = (board ?? lastBoard)?.friendly.find((player) => player.isLocal);
  const input = {
    activity: gameRunning ? activity : undefined,
    inMatch: !!status?.current,
    boardName: me?.heroName,
  };
  return {
    gameRunning,
    status,
    board,
    heroKey: liveHeroKey(input),
    /** The hero on `board`, which outlives its match. */
    boardHeroKey: boardHeroKey(input),
    matchMode: gameRunning ? (activity?.matchMode ?? null) : null,
  };
};
