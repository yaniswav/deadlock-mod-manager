import { groupModsByHero, type HeroSelectableMod } from "@/lib/mods/hero-mods";
import { storedSilentTree } from "@/lib/mods/silent-file-tree";
import type { LocalMod, ModFileTree } from "@/types/mods";
import { VOTE_MIN_OPTIONS } from "./constants";

type VoteSkin = HeroSelectableMod &
  Pick<
    LocalMod,
    | "isNSFW"
    | "usesCriticalPaths"
    | "installedFileTree"
    | "installedVpks"
    | "downloads"
    | "selectedDownloads"
    | "activeVariantArchive"
  >;

/**
 * Several VPKs and no earlier pick: the next-match apply would not guess which
 * to load, so chat's win would change nothing. `chosen` holds the mods the
 * streamer picked files for.
 */
export const needsFileChoice = (
  mod: VoteSkin,
  chosen: Readonly<Record<string, ModFileTree>>,
) =>
  !(mod.remoteId in chosen) &&
  !!mod.installedFileTree &&
  storedSilentTree(mod, mod.installedFileTree) === null;

/**
 * Per hero, the skins chat may vote on: never NSFW, never one the next-match
 * swap cannot carry or pick files for. Heroes with too few to vote on are left out.
 */
export const voteCandidates = <T extends VoteSkin>(
  mods: T[],
  chosen: Readonly<Record<string, ModFileTree>>,
): Map<string, T[]> => {
  const groups = groupModsByHero(mods, {
    includeExtras: false,
    hidden: new Set(),
  });
  return new Map(
    [...groups].flatMap<[string, T[]]>(([hero, group]) => {
      const skins = group.skins.filter(
        (mod) =>
          !mod.isNSFW &&
          !mod.usesCriticalPaths &&
          !needsFileChoice(mod, chosen),
      );
      return skins.length >= VOTE_MIN_OPTIONS ? [[hero, skins]] : [];
    }),
  );
};
