import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import logger from "@/lib/logger";
import { STALE_TIME_POLL } from "@/lib/query-constants";
import { usePersistedStore } from "@/lib/store";
import { isGameRunning } from "@/lib/tauri-commands";
import { updateGameStatus } from "./squads-api";
import {
  GAME_STATUS_HEARTBEAT_MS,
  type SentGameStatus,
  shouldSendGameStatus,
} from "./should-send-game-status";
import { isSignedIn } from "./use-publish-loadout";

/** One attempt, never rejects: a failure is logged and must not block the caller. */
const sendGameStatus = async (
  origin: string,
  inGame: boolean,
): Promise<boolean> => {
  try {
    await updateGameStatus(origin, { inGame });
    return true;
  } catch (error) {
    logger
      .withMetadata({ origin, inGame })
      .withError(error)
      .warn("Could not send the game status");
    return false;
  }
};

export const clearRemoteGameStatus = async (origin: string): Promise<void> => {
  await sendGameStatus(origin, false);
};

/** Tells the sync server while the game runs, so squad members see a playing badge. */
export const usePublishGameStatus = () => {
  const gamePath = usePersistedStore((state) => state.gamePath);
  const syncServerUrl = usePersistedStore((state) => state.syncServerUrl);
  const showWhenInGame = usePersistedStore((state) => state.showWhenInGame);
  const { data: gameRunning = false } = useQuery({
    queryKey: ["is-game-running"],
    queryFn: isGameRunning,
    staleTime: STALE_TIME_POLL,
    enabled: !!gamePath,
  });
  const lastSent = useRef<SentGameStatus | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (syncServerUrl === null && lastSent.current === null) return;

    const sync = async () => {
      try {
        const signedIn =
          syncServerUrl !== null && (await isSignedIn(syncServerUrl));
        const plan = shouldSendGameStatus({
          syncServerUrl,
          showWhenInGame,
          signedIn,
          gameRunning,
          lastSent: lastSent.current,
          now: Date.now(),
        });
        if (plan.clear !== null) {
          if (await isSignedIn(plan.clear)) {
            await sendGameStatus(plan.clear, false);
          }
          lastSent.current = null;
        }
        if (
          plan.send &&
          (await sendGameStatus(plan.send.origin, plan.send.inGame))
        ) {
          lastSent.current = { ...plan.send, at: Date.now() };
        }
      } catch (error) {
        logger.withError(error).error("Publishing the game status failed");
      }
    };
    const enqueue = () => {
      queue.current = queue.current.then(sync);
    };

    enqueue();
    if (!gameRunning || !showWhenInGame) return;
    const timer = setInterval(enqueue, GAME_STATUS_HEARTBEAT_MS);
    return () => clearInterval(timer);
  }, [syncServerUrl, showWhenInGame, gameRunning]);
};
