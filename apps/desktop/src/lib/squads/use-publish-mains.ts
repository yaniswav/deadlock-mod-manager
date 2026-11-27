import { useEffect } from "react";
import { createLogger } from "@/lib/logger";
import { usePersistedStore } from "@/lib/store";
import { subscribeSyncLoginResults } from "@/lib/sync/use-sync-auth";
import { shouldSendMains } from "./should-send-mains";
import { updateProfile } from "./squads-api";
import { isSignedIn } from "./use-publish-loadout";

const logger = createLogger("squads");

const DEBOUNCE_MS = 2000;

/** One attempt, never rejects: older servers refuse mains, and squads work without them. */
const sendMains = async (origin: string, mains: string[]): Promise<boolean> => {
  try {
    await updateProfile(origin, { mains });
    return true;
  } catch (error) {
    logger
      .withMetadata({ origin, count: mains.length })
      .withError(error)
      .warn("Could not send the main heroes");
    return false;
  }
};

export const clearRemoteMains = async (origin: string): Promise<void> => {
  await sendMains(origin, []);
};

/** Keeps the main heroes the saved server shows to squads in step with the user's pick. */
export const usePublishMains = () => {
  useEffect(() => {
    const lastSent = new Map<string, string[]>();
    let clearedThisSession = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let queue = Promise.resolve();

    const sync = async () => {
      const { syncServerUrl, mainHeroes } = usePersistedStore.getState();
      if (
        syncServerUrl === null ||
        !shouldSendMains(
          mainHeroes,
          lastSent.get(syncServerUrl),
          clearedThisSession,
        ) ||
        !(await isSignedIn(syncServerUrl))
      ) {
        return;
      }
      if (await sendMains(syncServerUrl, mainHeroes)) {
        lastSent.set(syncServerUrl, mainHeroes);
        clearedThisSession = false;
      }
    };

    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        queue = queue.then(sync);
      }, DEBOUNCE_MS);
    };

    const unsubscribeStore = usePersistedStore.subscribe((state, previous) => {
      if (state.mainHeroes.length === 0 && previous.mainHeroes.length > 0) {
        clearedThisSession = true;
      }
      if (
        state.mainHeroes !== previous.mainHeroes ||
        state.syncServerUrl !== previous.syncServerUrl
      ) {
        schedule();
      }
    });
    const unsubscribeLogin = subscribeSyncLoginResults((result) => {
      lastSent.delete(result.server);
      schedule();
    });
    schedule();

    return () => {
      clearTimeout(timer);
      unsubscribeStore();
      unsubscribeLogin();
    };
  }, []);
};
