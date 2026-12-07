import type { DeadlockHero } from "@/lib/deadlock-api";
import type { RankAsset } from "@/lib/stats/api";
import type { LocalMod } from "@/types/mods";
import type { RitualArsenal, RitualMatches, RitualMoments } from "./ritual";

interface ShowcaseLook {
  hero: string;
  worn: LocalMod | null;
}

/** Everything the story's pages show. */
export interface RitualStory {
  ritual: RitualMatches;
  moments: RitualMoments;
  rankAssets: RankAsset[];
  arsenal: RitualArsenal<LocalMod>;
  period: string;
  heroesById: Map<number, DeadlockHero>;
  showcase: ShowcaseLook[];
}

/** How long a page stays before the story turns it on its own. */
export const PAGE_MS = 6500;

/** The hero's portrait, behind the pages about them. */
export const heroBackdrop = (hero: DeadlockHero | undefined) =>
  hero?.images.icon_hero_card_webp ?? hero?.images.icon_hero_card;

/** The page a step lands on; the story never wraps around. */
export const turnPage = (index: number, count: number, step: number): number =>
  Math.min(count - 1, Math.max(0, index + step));
