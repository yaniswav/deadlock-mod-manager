import { useMutation } from "@tanstack/react-query";
import { usePersistedStore } from "@/lib/store";
import { leaveSyncServer } from "./leave-sync-server";
import { clearRemoteGameStatus } from "./use-publish-game-status";
import { clearRemoteLoadout } from "./use-publish-loadout";
import { useSquadsSignOut } from "./use-squads";

/** Leaves the saved server (skins cleared there, then signed out) before saving `next`. */
export const useChangeSyncServer = () => {
  const signOut = useSquadsSignOut();
  return useMutation({
    mutationFn: async (next: string | null) => {
      const current = usePersistedStore.getState().syncServerUrl;
      if (current !== null && next !== current) {
        await leaveSyncServer(current, {
          clearLoadout: clearRemoteLoadout,
          clearStatus: clearRemoteGameStatus,
          signOut,
        });
      }
      usePersistedStore.getState().setSyncServerUrl(next);
    },
  });
};
