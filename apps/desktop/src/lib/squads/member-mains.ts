import { normalizeHero } from "@deadlock-mods/shared";
import {
  heroTier,
  type MainHeroTier,
  type MainPriorities,
  TIER_RANK,
} from "./main-priorities";

export type MemberMain = { hero: string; tier: MainHeroTier };

/**
 * A member's mains as hero names, each once, top priority first; empty when
 * they picked none or the server does not say. Older servers send no tiers.
 */
export const memberMains = (
  mains: readonly string[] | null | undefined,
  priorities?: MainPriorities | null,
): MemberMain[] => {
  const tiers = new Map<string, MainHeroTier>();
  for (const hero of mains ?? []) {
    const name = normalizeHero(hero) ?? hero;
    if (!tiers.has(name)) {
      tiers.set(name, heroTier(priorities ?? undefined, hero));
    }
  }
  return [...tiers]
    .map(([hero, tier]) => ({ hero, tier }))
    .sort((a, b) => TIER_RANK[b.tier] - TIER_RANK[a.tier]);
};
