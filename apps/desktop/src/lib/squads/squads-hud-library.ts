import { invoke } from "@tauri-apps/api/core";
import { isSquadsHud } from "@/lib/constants";
import logger from "@/lib/logger";
import { usePersistedStore } from "@/lib/store";
import { isGameRunning } from "@/lib/tauri-commands";
import type { SquadsHudCheck } from "@/types/generated/SquadsHudCheck";
import { type LocalMod, ModStatus } from "@/types/mods";
import type { ProfileId } from "@/types/profiles";

// Unasked work opens no dialog: the backend's game guard refuses while the
// game runs, and callers check first.

/** Takes the icon HUD out of one profile and its library. */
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

/** Turns the icon HUD off in the active profile, keeping it in the library. */
export const disableSquadsHud = async (
  mod: LocalMod,
  profileFolder: string | null,
) => {
  await invoke("uninstall_mod", {
    modId: mod.remoteId,
    vpks: mod.installedVpks ?? [],
    profileFolder,
  });
  const store = usePersistedStore.getState();
  store.setModStatus(mod.remoteId, ModStatus.Downloaded);
  store.setModEnabledInCurrentProfile(mod.remoteId, false);
};

/**
 * Takes the icon HUD out of every profile that has it, for callers that know
 * the game is closed. Writes nothing when no profile has it.
 */
export const removeSquadsHudFromProfiles = async (): Promise<void> => {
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

/**
 * Takes the icon HUD out of every profile once next-match skins are off.
 * While the game runs nothing is written; it comes out once the game closes.
 */
export const removeSquadsHud = async (): Promise<void> => {
  if (await isGameRunning().catch(() => true)) return;
  await removeSquadsHudFromProfiles();
};

/**
 * For a launch that skips launch preparation: turns the icon HUD off in the
 * active profile unless next-match skins are on and the game's HUD layout is
 * the one it was built from. Throws when it could not turn it off.
 */
export const keepStaleSquadsHudOut = async (
  profileFolder: string | null,
): Promise<void> => {
  const state = usePersistedStore.getState();
  const mod = state.localMods.find(isSquadsHud);
  if (
    mod?.status !== ModStatus.Installed ||
    !state.isModEnabledInCurrentProfile(mod.remoteId)
  ) {
    return;
  }
  const check = state.hotSwapEnabled
    ? await invoke<SquadsHudCheck>("check_squads_hud", {
        profileFolder,
        modId: mod.remoteId,
      }).catch((error) => {
        logger.withError(error).warn("Could not check the Squads icon HUD");
        return null;
      })
    : null;
  if (check?.base === "current" && check.libraryCopyCurrent) return;
  await disableSquadsHud(mod, profileFolder);
};
