import type { State } from "@/lib/store";
import { type LocalMod, ModStatus } from "@/types/mods";
import type { ProfileId } from "@/types/profiles";
import { dismissedKey } from "./reconcile";
import type { SquadMemberState } from "./reconcile.types";

/** Skins a friend still lists that the user neither ignores nor dismissed; an offline friend's count. */
export const offeredSkins = (
  members: readonly SquadMemberState[],
  dismissed: ReadonlySet<string>,
): Set<string> => {
  const offered = new Set<string>();
  for (const member of members) {
    if (member.mode === "ignore") continue;
    for (const hero of member.published?.loadout.heroes ?? []) {
      for (const { remoteId } of hero.mods) {
        if (
          !dismissed.has(dismissedKey(member.memberId, hero.heroKey, remoteId))
        ) {
          offered.add(remoteId);
        }
      }
    }
  }
  return offered;
};

/**
 * Squad downloads nobody accepted or installed that no friend offers any more:
 * dismissed, ignored, withdrawn or replaced by another pick. `kept` holds what
 * must stay anyway, such as placed or accepted skins.
 */
export const unusedSquadDownloads = (
  library: readonly Pick<
    LocalMod,
    "remoteId" | "status" | "downloadedForSquad"
  >[],
  offered: ReadonlySet<string>,
  kept: ReadonlySet<string>,
): string[] =>
  library
    .filter(
      (mod) =>
        mod.downloadedForSquad === true &&
        mod.status === ModStatus.Downloaded &&
        !offered.has(mod.remoteId) &&
        !kept.has(mod.remoteId),
    )
    .map((mod) => mod.remoteId);

/** A download or removal goes to the profile it was planned for, and never while a launch waits. */
export const mayQueueSquadDownload = (
  state: Pick<State, "activeProfileId" | "isSwitching" | "bisectSession">,
  profileId: ProfileId,
  launchHolds: boolean,
): boolean =>
  !launchHolds &&
  state.activeProfileId === profileId &&
  !state.isSwitching &&
  state.bisectSession === null;
