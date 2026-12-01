import { toast } from "@deadlock-mods/ui/components/sonner";
import { invoke } from "@tauri-apps/api/core";
import { useTranslation } from "react-i18next";
import { useInstallAction } from "@/hooks/use-install-action";
import { useModProcessor } from "@/hooks/use-mod-processor";
import { loadOrderOf } from "@/lib/bisect/load-order";
import { isSquadsHud, ModCategory, SQUADS_HUD_LINK } from "@/lib/constants";
import logger from "@/lib/logger";
import { purgeSquadsHud } from "@/lib/squads/remove-squads-hud";
import { planSquadsHud, withLast } from "@/lib/squads/squads-hud";
import { usePersistedStore } from "@/lib/store";
import { getProfileVpkSnapshot, isGameRunning } from "@/lib/tauri-commands";
import type { SquadsHudCheck } from "@/types/generated/SquadsHudCheck";
import { type LocalMod, ModStatus } from "@/types/mods";

const SQUADS_HUD_NAME = "Squads icon HUD";
const SQUADS_HUD_AUTHOR = "Deadlock Mod Manager";

const hudInLibrary = () =>
  usePersistedStore.getState().localMods.find(isSquadsHud);

const disableHud = async (mod: LocalMod, profileFolder: string | null) => {
  await invoke("uninstall_mod", {
    modId: mod.remoteId,
    vpks: mod.installedVpks ?? [],
    profileFolder,
  });
  const store = usePersistedStore.getState();
  store.setModStatus(mod.remoteId, ModStatus.Downloaded);
  store.setModEnabledInCurrentProfile(mod.remoteId, false);
};

/** Moves the HUD to the end of the load order, where every other mod wins. */
const keepLast = async (profileFolder: string | null) => {
  const mod = hudInLibrary();
  if (!mod) return;
  const { manifest } = await getProfileVpkSnapshot(profileFolder);
  const wanted = withLast(loadOrderOf(manifest), mod.remoteId);
  if (!wanted) return;
  const state = usePersistedStore.getState();
  const vpksById = new Map(
    state.localMods.map((local) => [local.remoteId, local.installedVpks ?? []]),
  );
  const mappings = await invoke<Array<[string, string[]]>>(
    "reorder_mods_by_remote_id",
    {
      modOrderData: wanted.map((id, index) => [
        id,
        vpksById.get(id) ?? [],
        index,
      ]),
      profileFolder,
    },
  );
  state.reorderMods(wanted);
  state.updateModVpksAfterReorder(mappings);
};

/**
 * Before a modded launch, puts the Squads icon HUD in the active profile, last
 * in its load order, while next-match skins are on and the game's HUD layout
 * is the one it was built from; otherwise takes it out. Throws when it could
 * not take the HUD out, so the game never starts with a HUD it should not
 * load. A failure to add it only costs the icons.
 */
export const useSquadsHudLaunch = () => {
  const { t } = useTranslation();
  const { processMod } = useModProcessor();
  const { performInstall } = useInstallAction();

  return async (profileFolder: string | null): Promise<void> => {
    if (await isGameRunning().catch(() => true)) return;
    const state = usePersistedStore.getState();
    const nextMatchSkins = state.hotSwapEnabled;
    const mod = hudInLibrary();
    const check = nextMatchSkins
      ? await invoke<SquadsHudCheck>("check_squads_hud", {
          profileFolder,
          modId: mod?.remoteId ?? null,
        }).catch((error) => {
          logger.withError(error).warn("Could not check the Squads icon HUD");
          return null;
        })
      : null;
    const plan = planSquadsHud({
      nextMatchSkins,
      check,
      inLibrary: !!mod,
      enabledInProfile:
        mod?.status === ModStatus.Installed &&
        state.isModEnabledInCurrentProfile(mod.remoteId),
    });

    if (plan.notice) toast.warning(t(`squads.advanced.iconHud.${plan.notice}`));
    for (const step of plan.steps) {
      const current = hudInLibrary();
      if (step === "remove" && current) {
        await purgeSquadsHud(current, profileFolder, state.activeProfileId);
      } else if (step === "disable" && current) {
        await disableHud(current, profileFolder);
      } else if (step === "add") {
        const added = await processMod(
          {
            name: SQUADS_HUD_NAME,
            author: SQUADS_HUD_AUTHOR,
            link: SQUADS_HUD_LINK,
            description: t("squads.advanced.iconHud.modDescription"),
          },
          ModCategory.HUD,
          { kind: "squadsHud" },
          { announce: false },
        ).catch((error) => {
          logger.withError(error).warn("Could not add the Squads icon HUD");
          return null;
        });
        if (!added) return;
      } else if (step === "enable" && current) {
        await performInstall(current, "library", undefined, true);
      }
    }
    if (check?.base !== "current") return;

    await keepLast(profileFolder).catch((error) =>
      logger.withError(error).warn("Could not load the Squads icon HUD last"),
    );
    if (check.hudMods.length > 0) {
      const names = check.hudMods.map(
        (id) =>
          usePersistedStore
            .getState()
            .localMods.find((local) => local.remoteId === id)?.name ?? id,
      );
      toast.info(
        t("squads.advanced.iconHud.overridden", { mods: names.join(", ") }),
      );
    }
  };
};
