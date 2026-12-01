import { invoke } from "@tauri-apps/api/core";
import { isSquadsHud } from "@/lib/constants";
import logger from "@/lib/logger";
import { usePersistedStore } from "@/lib/store";
import { isGameRunning } from "@/lib/tauri-commands";
import { type LocalMod, ModStatus } from "@/types/mods";
import type { ProfileId } from "@/types/profiles";

/**
 * Takes the icon HUD out of one profile and its library. Unasked work opens no
 * dialog: the backend's game guard refuses while the game runs.
 */
export const purgeSquadsHud = async (
  mod: LocalMod,
  profileFolder: string | null,
  profileId: ProfileId,
) => {
  await invoke("purge_mod", {
    modId: mod.remoteId,
    vpks: mod.status === ModStatus.Installed ? (mod.installedVpks ?? []) : [],
    profileFolder,
  });
  usePersistedStore.getState().removeMod(mod.remoteId, profileId);
};

/**
 * Takes the icon HUD out of every profile once next-match skins are off.
 * While the game runs nothing is written; the next launch takes it out of the
 * profile it launches.
 */
export const removeSquadsHud = async (): Promise<void> => {
  if (await isGameRunning().catch(() => true)) return;
  for (const profile of Object.values(usePersistedStore.getState().profiles)) {
    const mod = profile.mods.find(isSquadsHud);
    if (!mod) continue;
    await purgeSquadsHud(mod, profile.folderName, profile.id).catch((error) =>
      logger
        .withMetadata({ profileId: profile.id })
        .withError(error)
        .warn("Could not remove the Squads icon HUD"),
    );
  }
};
