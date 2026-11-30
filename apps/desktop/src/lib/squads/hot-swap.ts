import { create } from "zustand";
import { silentFileTree } from "@/hooks/use-unattended-mod-swap";
import { createLogger } from "@/lib/logger";
import { usePersistedStore } from "@/lib/store";
import { getProfileVpkSnapshot } from "@/lib/tauri-commands";
import type { SquadsOverlayOutcome } from "@/types/generated/SquadsOverlayOutcome";
import type { SquadsOverlayRefusal } from "@/types/generated/SquadsOverlayRefusal";
import type { SquadsOverlaySkin } from "@/types/generated/SquadsOverlaySkin";
import { ModStatus } from "@/types/mods";
import {
  type HotSwapSkin,
  type HotSwapSkins,
  hotSwapStep,
} from "./hot-swap-skins";
import {
  applySquadsOverlay,
  removeSquadsOverlays,
} from "./next-match-commands";
import { receptionSession } from "./reception";
import { useSquadActivity } from "./squad-activity";

const logger = createLogger("squad-hot-swap");

export type HotSwapStatus =
  | { kind: "applied"; heroes: string[]; at: number }
  | { kind: "inUse" }
  | { kind: "refused"; reason: SquadsOverlayRefusal["kind"] }
  | { kind: "nothing" }
  | { kind: "failed" };

/** What the latest attempt left for the next match; null before any this session. */
export const useHotSwapStatus = create<{ status: HotSwapStatus | null }>()(
  () => ({ status: null }),
);

const setStatus = (status: HotSwapStatus | null) =>
  useHotSwapStatus.setState({ status });

export type NextMatchSkins = {
  skins: HotSwapSkins;
  memberNames: ReadonlyMap<string, string>;
  profileFolder: string | null;
};

const readManifest = (folder: string | null) =>
  getProfileVpkSnapshot(folder)
    .then((snapshot) => snapshot.manifest)
    .catch(() => undefined);

/** The VPKs an install would pick; null when they cannot be picked without asking. */
const overlaySkin = async (
  { mod }: HotSwapSkin,
  manifest: Promise<Awaited<ReturnType<typeof readManifest>>>,
): Promise<SquadsOverlaySkin | null> => {
  const local = usePersistedStore
    .getState()
    .localMods.find((entry) => entry.remoteId === mod.remoteId);
  if (!local) return null;
  if (local.status === ModStatus.Installed) {
    return { modId: local.remoteId, vpkNames: [] };
  }
  const tree = await silentFileTree(local, await manifest, {
    selectedFiles: mod.selectedFiles,
    selectedVpks: mod.selectedVpks,
    chosen: receptionSession.chosen.get(mod.remoteId),
  }).catch(() => null);
  const vpkNames =
    tree?.files.filter((file) => file.is_selected).map((file) => file.name) ??
    [];
  // No names means every VPK, which is not what the install would put on.
  return vpkNames.length > 0 ? { modId: local.remoteId, vpkNames } : null;
};

const recordOutcome = (
  outcome: SquadsOverlayOutcome,
  shown: readonly HotSwapSkin[],
  memberName: (memberId: string) => string,
) => {
  const recordActivity = useSquadActivity.getState().record;
  const heroes = shown.map((skin) => skin.heroKey);
  switch (outcome.status) {
    case "applied":
      setStatus({ kind: "applied", heroes, at: Date.now() });
      for (const skin of shown) {
        recordActivity({
          kind: "hotSwapApplied",
          heroKey: skin.heroKey,
          memberName: memberName(skin.memberId),
        });
      }
      return;
    case "unchanged": {
      const { status } = useHotSwapStatus.getState();
      if (status?.kind !== "applied") {
        setStatus({ kind: "applied", heroes, at: Date.now() });
      }
      return;
    }
    case "deferred":
      setStatus({ kind: "inUse" });
      return;
    case "removed":
      setStatus({ kind: "nothing" });
      return;
    case "refused": {
      const { reason } = outcome;
      if (reason.kind === "gameNotRunning") {
        setStatus(null);
        return;
      }
      setStatus({ kind: "refused", reason: reason.kind });
      const skin =
        reason.kind === "missingSkin"
          ? shown.find((entry) => entry.mod.remoteId === reason.modId)
          : undefined;
      recordActivity({
        kind: "hotSwapRefused",
        heroKey: skin?.heroKey ?? "",
        reason: reason.kind,
        key: `hotSwapRefused:${reason.kind}:${shown
          .map((entry) => entry.mod.remoteId)
          .sort()
          .join(",")}`,
      });
      logger
        .withMetadata({ reason })
        .info("Friends' skins cannot show from the next match");
    }
  }
};

/** False while the game holds the file; a later cycle retries. A failure is logged and counts as done. */
export const removeNextMatchSkins = async (): Promise<boolean> => {
  if (!usePersistedStore.getState().gamePath) return true;
  const outcome = await removeSquadsOverlays();
  if (outcome?.status === "deferred") {
    setStatus({ kind: "inUse" });
    return false;
  }
  if (outcome) setStatus(null);
  return true;
};

/**
 * Puts the friend skins this session waits for into the next match while the
 * game runs, or takes them out. A file the game holds is retried next cycle.
 */
export const updateNextMatch = async (
  gameRunning: boolean,
  enabled: boolean,
  next: NextMatchSkins | null,
): Promise<void> => {
  const step = hotSwapStep(gameRunning, enabled, next?.skins.ready ?? null);
  if (step === "remove") await removeNextMatchSkins();
  if (step !== "apply" || !next) return;
  const memberName = (memberId: string) =>
    next.memberNames.get(memberId) ?? memberId;
  const recordActivity = useSquadActivity.getState().record;
  for (const skin of next.skins.notDownloaded) {
    recordActivity({
      kind: "hotSwapNeedsDownload",
      heroKey: skin.heroKey,
      memberName: memberName(skin.memberId),
      key: `hotSwapNeedsDownload:${skin.memberId}:${skin.heroKey}:${skin.mod.remoteId}`,
    });
  }
  const manifest = readManifest(next.profileFolder);
  const shown: HotSwapSkin[] = [];
  const skins: SquadsOverlaySkin[] = [];
  for (const skin of next.skins.ready) {
    const overlay = await overlaySkin(skin, manifest);
    if (!overlay) continue;
    shown.push(skin);
    skins.push(overlay);
  }
  try {
    recordOutcome(await applySquadsOverlay(skins), shown, memberName);
  } catch (error) {
    setStatus({ kind: "failed" });
    logger
      .withError(error)
      .warn("Could not prepare friends' skins for the next match");
  }
};
