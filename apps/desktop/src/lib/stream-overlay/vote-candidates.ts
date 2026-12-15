import { groupModsByHero, type HeroSelectableMod } from "@/lib/mods/hero-mods";
import type { LocalMod } from "@/types/mods";
import { VOTE_MIN_OPTIONS } from "./constants";

type VoteSkin = HeroSelectableMod &
  Pick<LocalMod, "isNSFW" | "usesCriticalPaths">;

/**
 * Per hero, the skins chat may vote on: never NSFW, never one the next-match
 * swap cannot carry. Heroes with too few to vote on are left out.
 */
export const voteCandidates = <T extends VoteSkin>(
  mods: T[],
): Map<string, T[]> => {
  const groups = groupModsByHero(mods, {
    includeExtras: false,
    hidden: new Set(),
  });
  return new Map(
    [...groups].flatMap<[string, T[]]>(([hero, group]) => {
      const skins = group.skins.filter(
        (mod) => !mod.isNSFW && !mod.usesCriticalPaths,
      );
      return skins.length >= VOTE_MIN_OPTIONS ? [[hero, skins]] : [];
    }),
  );
};
