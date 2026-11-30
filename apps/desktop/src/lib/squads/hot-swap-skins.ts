import type { LoadoutMod } from "@deadlock-mods/shared";
import { type LocalMod, ModStatus } from "@/types/mods";
import type { InstallAction, ReconciliationPlan } from "./reconcile.types";

export type HotSwapSkin = {
  heroKey: string;
  memberId: string;
  /** The friend's copy, whose file pick chooses the VPKs. */
  mod: LoadoutMod;
};

export type HotSwapSkins = {
  /** On this PC, one per hero: these can show from the next match. */
  ready: HotSwapSkin[];
  /** Not downloaded yet; downloads wait until the game closes. */
  notDownloaded: HotSwapSkin[];
};

const ON_DISK: ReadonlySet<ModStatus> = new Set([
  ModStatus.Downloaded,
  ModStatus.Installed,
  ModStatus.FailedToInstall,
]);

/**
 * The friend skins this session would put on if the game were closed: its
 * deferred installs and the proposals the user accepted, which wait without a
 * defer. Skins installed before launch are already loaded and are left out.
 *
 * shortcut: deferred restores are ignored, so a friend's skin removed
 * mid-session stays until the game closes; showing the user's own skin again
 * would need the vanilla files backfilled.
 */
export const hotSwapSkins = (
  plan: ReconciliationPlan,
  isAccepted: (proposeKey: string) => boolean,
  localMods: readonly Pick<
    LocalMod,
    "remoteId" | "status" | "usesCriticalPaths"
  >[],
): HotSwapSkins => {
  const byHero = new Map<string, InstallAction>();
  for (const action of plan) {
    const install =
      action.kind === "defer" && action.action.kind === "install"
        ? action.action
        : action.kind === "propose" && isAccepted(action.key)
          ? action.install
          : null;
    if (install && !byHero.has(install.record.heroKey)) {
      byHero.set(install.record.heroKey, install);
    }
  }
  const skins: HotSwapSkins = { ready: [], notDownloaded: [] };
  for (const [heroKey, { mod, record }] of byHero) {
    const local = localMods.find((entry) => entry.remoteId === mod.remoteId);
    // Such a mod never goes on unattended, so it is not shown either.
    if (local?.usesCriticalPaths) continue;
    const skin = { heroKey, memberId: record.memberId, mod };
    if (local && ON_DISK.has(local.status)) skins.ready.push(skin);
    else skins.notDownloaded.push(skin);
  }
  return skins;
};

export type HotSwapStep = "apply" | "remove" | "none";

/**
 * What a cycle does with the next match's skins while the game runs. `ready`
 * is null when the cycle could not tell, which leaves them as they are.
 */
export const hotSwapStep = (
  gameRunning: boolean,
  enabled: boolean,
  ready: readonly HotSwapSkin[] | null,
): HotSwapStep => {
  if (!gameRunning) return "none";
  if (!enabled) return "remove";
  if (ready === null) return "none";
  return ready.length === 0 ? "remove" : "apply";
};
