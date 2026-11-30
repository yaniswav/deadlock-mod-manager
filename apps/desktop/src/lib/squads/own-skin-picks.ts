import {
  dependentsOf,
  type SwapAnalytics,
  type SwapProfile,
  silentFileTree,
  type useUnattendedModSwap,
} from "@/hooks/use-unattended-mod-swap";
import { createLogger } from "@/lib/logger";
import { applyHeroSelection } from "@/lib/mods/hero-selection";
import { usePersistedStore } from "@/lib/store";
import { getProfileVpkSnapshot } from "@/lib/tauri-commands";
import type { ProfileId } from "@/types/profiles";
import { changingFiles, settleProposal, useSquadProposals } from "./reception";
import { activeSkinsByHero } from "./reception-input";
import { dismissedKey } from "./reconcile";

const logger = createLogger("own-skin-picks");

const ANALYTICS: SwapAnalytics = {
  analyticsEntryPoint: "other",
  analyticsOperationKind: "enable",
};

type Swap = Pick<
  ReturnType<typeof useUnattendedModSwap>,
  "installMod" | "uninstallMod"
>;

const findMod = (remoteId: string) =>
  usePersistedStore
    .getState()
    .localMods.find((mod) => mod.remoteId === remoteId);

/**
 * The user chose their own look for the hero, so no friend's skin takes it
 * back. A friend's skin the user picked keeps its record, so it still comes
 * off when the friend withdraws it.
 */
const releaseFriendSkins = (
  profileId: ProfileId,
  heroKey: string,
  picked: string | null,
) => {
  const state = usePersistedStore.getState();
  for (const record of state.friendSkinRecords) {
    if (
      record.profileId !== profileId ||
      record.heroKey !== heroKey ||
      record.placedRemoteId === picked
    ) {
      continue;
    }
    state.dropFriendSkinRecord(record);
    state.dismissFriendSkin(
      dismissedKey(record.memberId, heroKey, record.placedRemoteId),
    );
    settleProposal({ ...record, remoteId: record.placedRemoteId });
  }
  for (const proposal of useSquadProposals.getState().proposals) {
    if (proposal.profileId !== profileId || proposal.heroKey !== heroKey) {
      continue;
    }
    state.dismissFriendSkin(
      dismissedKey(proposal.memberId, heroKey, proposal.remoteId),
    );
    settleProposal(proposal);
  }
};

/**
 * Once the game has closed, puts on the skins picked while it ran, as the
 * user would in My Mods: the pick goes on and the hero's other skins come
 * off; a null pick takes them all off. Every profile's picks are cleared
 * first, so a failing pick is tried once and never lands days later.
 * `mayChangeFiles` says whether the active profile may still change.
 */
export const applyOwnSkinPicks = async (
  swap: Swap,
  mayChangeFiles: () => boolean,
): Promise<void> => {
  const state = usePersistedStore.getState();
  if (state.ownSkinPicks.length === 0 || !mayChangeFiles()) return;
  const profile: SwapProfile = {
    id: state.activeProfileId,
    folder: state.getActiveProfile()?.folderName ?? null,
  };
  const picks = state.ownSkinPicks.filter(
    (pick) => pick.profileId === profile.id,
  );
  state.clearOwnSkinPicks();
  // An install goes into whichever profile is active.
  const onProfile = () =>
    mayChangeFiles() &&
    usePersistedStore.getState().activeProfileId === profile.id;
  const manifest = getProfileVpkSnapshot(profile.folder)
    .then((snapshot) => snapshot.manifest)
    .catch(() => undefined);

  for (const { heroKey, remoteId } of picks) {
    const target = remoteId === null ? null : findMod(remoteId);
    // Such a mod never goes on unattended.
    if (target === undefined || target?.usesCriticalPaths) continue;
    const tree =
      target &&
      (await silentFileTree(target, await manifest).catch(() => null));
    const { localMods } = usePersistedStore.getState();
    const active = (activeSkinsByHero(localMods).get(heroKey) ?? []).flatMap(
      (id) => findMod(id) ?? [],
    );
    const leaving = active.filter((mod) => mod.remoteId !== remoteId);
    if ((target && !tree) || dependentsOf(leaving, localMods).length > 0) {
      logger
        .withMetadata({ heroKey, remoteId })
        .warn("A skin picked in game cannot go on without asking");
      continue;
    }
    await changingFiles(async () => {
      const result = await applyHeroSelection(active, target ? [target] : [], {
        uninstall: async (mod) =>
          onProfile() && swap.uninstallMod(mod, profile),
        install: async (mod) =>
          onProfile() &&
          !!tree &&
          swap.installMod(mod, tree, ANALYTICS, profile),
      });
      if (result === "aborted") {
        logger
          .withMetadata({ heroKey, remoteId })
          .warn("Could not put on a skin picked in game");
        return;
      }
      releaseFriendSkins(profile.id, heroKey, remoteId);
    });
  }
};
